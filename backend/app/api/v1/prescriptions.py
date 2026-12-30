from datetime import datetime, timezone
import base64
import json
import logging
import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse, Response
from pydantic import ValidationError
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import get_current_user, require_roles
from app.models.user import User, UserRole
from app.models.doctor import Doctor
from app.models.appointment import Appointment, AppointmentStatus
from app.models.prescription import Prescription
from app.schemas.prescription import MedicationItem, OcrScanResponse, PrescriptionResponse
from app.ai.ocr import (
    SUPPORTED_ENGINES,
    apply_reference_watermark,
    compare_ocr_engines,
    run_ocr_engine
)
from app.services.reminder_service import generate_medication_ics, send_medication_reminder_email

logger = logging.getLogger(__name__)

router = APIRouter()

UPLOAD_DIR = Path(__file__).resolve().parents[3] / "uploads" / "prescriptions"
ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp"}
MAX_IMAGE_BYTES = 10 * 1024 * 1024


def _get_doctor_for_user(db: Session, user: User) -> Doctor:
    """
    Retrieve the Doctor entity associated with the authenticated doctor user.

    @param db: Database session dependency.
    @param user: Authenticated User ORM instance.
    @return: Associated Doctor ORM instance.
    """
    doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor profile not found"
        )
    return doctor


def _get_authorized_appointment(
    db: Session,
    appointment_id: int,
    current_user: User
) -> Appointment:
    """
    Fetch an appointment and verify that the current user is either its assigned doctor or patient.

    @param db: Database session dependency.
    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated user.
    @return: Authorized Appointment ORM instance.
    """
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    if current_user.role == UserRole.PATIENT and appt.patient_id == current_user.id:
        return appt

    if current_user.role == UserRole.DOCTOR:
        doctor = _get_doctor_for_user(db, current_user)
        if appt.doctor_id == doctor.id:
            return appt

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access forbidden for this appointment prescription"
    )


def _read_validated_image(file: UploadFile) -> bytes:
    """
    Read and validate an uploaded prescription image file in memory with a bounded size read.

    @param file: Uploaded image multipart file.
    @return: Raw image bytes.
    """
    if file.content_type and file.content_type.lower() not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a PNG, JPG, or WEBP image."
        )

    image_bytes = file.file.read(MAX_IMAGE_BYTES + 1)
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty"
        )
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image exceeds the 10 MB size limit"
        )
    return image_bytes


def _parse_schedule_json(raw_schedule: str | None) -> list[dict]:
    """
    Deserialize a stored JSON medication schedule safely into a list of dictionaries.

    @param raw_schedule: Stored JSON string or None.
    @return: List of medication schedule item dictionaries.
    """
    if not raw_schedule:
        return []
    try:
        parsed = json.loads(raw_schedule)
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _serialize_prescription(prescription: Prescription) -> dict:
    """
    Convert a Prescription ORM entity into the PrescriptionResponse payload shape.

    @param prescription: Prescription ORM record.
    @return: Dictionary matching PrescriptionResponse.
    """
    return {
        "id": prescription.id,
        "appointment_id": prescription.appointment_id,
        "diagnosis": prescription.diagnosis,
        "medication_instructions": prescription.medication_instructions,
        "ocr_engine_used": prescription.ocr_engine_used,
        "ocr_raw_text": prescription.ocr_raw_text,
        "medication_schedule": _parse_schedule_json(prescription.medication_schedule),
        "has_watermarked_image": bool(prescription.watermarked_image_path),
        "created_at": prescription.created_at
    }


@router.post("/appointments/{appointment_id}/ocr", response_model=OcrScanResponse)
def scan_prescription_ocr(
    appointment_id: int,
    file: UploadFile = File(...),
    engine: str = Query(default="easyocr", description="OCR engine: easyocr, tesseract, paddleocr, or all"),
    use_preprocessing: bool = Query(default=True),
    current_user: User = Depends(require_roles([UserRole.DOCTOR])),
    db: Session = Depends(get_db)
) -> dict:
    """
    Run single-engine or comparative 3-engine OCR in memory and return a watermarked preview without saving the raw scan.

    @param appointment_id: Target appointment identifier.
    @param file: Uploaded handwritten prescription image.
    @param engine: Selected OCR engine ('easyocr', 'tesseract', 'paddleocr', or 'all').
    @param use_preprocessing: Whether to apply OpenCV image preprocessing.
    @param current_user: Authenticated doctor user.
    @param db: Database session dependency.
    @return: OCR engine results, parsed schedules, and base64 watermarked preview.
    """
    doctor = _get_doctor_for_user(db, current_user)
    appt = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == doctor.id
    ).first()
    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    normalized_engine = engine.strip().lower()
    if normalized_engine != "all" and normalized_engine not in SUPPORTED_ENGINES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid OCR engine '{engine}'. Choose from {list(SUPPORTED_ENGINES)} or 'all'."
        )

    image_bytes = _read_validated_image(file)

    try:
        watermarked_bytes = apply_reference_watermark(image_bytes)
    except Exception as exc:
        logger.warning("Failed to watermark prescription preview for appointment %s: %s", appointment_id, exc)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to process uploaded prescription image. Please verify it is a valid PNG, JPG, or WEBP file."
        ) from exc

    if normalized_engine == "all":
        results = compare_ocr_engines(image_bytes, use_preprocessing=use_preprocessing)
    else:
        results = [run_ocr_engine(image_bytes, normalized_engine, use_preprocessing=use_preprocessing)]

    preview_b64 = "data:image/png;base64," + base64.b64encode(watermarked_bytes).decode("ascii")
    return {
        "selected_engine": normalized_engine,
        "results": results,
        "watermarked_preview_base64": preview_b64
    }


@router.post("/appointments/{appointment_id}", response_model=PrescriptionResponse, status_code=status.HTTP_201_CREATED)
def save_appointment_prescription(
    appointment_id: int,
    diagnosis: str | None = Form(default=None),
    medication_instructions: str | None = Form(default=None),
    ocr_engine_used: str | None = Form(default=None),
    ocr_raw_text: str | None = Form(default=None),
    medication_schedule_json: str = Form(default="[]"),
    complete_appointment: bool = Form(default=False),
    file: UploadFile | None = File(default=None),
    current_user: User = Depends(require_roles([UserRole.DOCTOR])),
    db: Session = Depends(get_db)
) -> dict:
    """
    Save a verified prescription, store only the diagonally watermarked scan on disk, and trigger medication reminders.

    @param appointment_id: Target appointment identifier.
    @param diagnosis: Verified diagnosis text.
    @param medication_instructions: Verified medication instructions text.
    @param ocr_engine_used: Selected OCR engine name used during digitization.
    @param ocr_raw_text: Raw OCR text captured during scan.
    @param medication_schedule_json: JSON array of verified MedicationItem objects.
    @param complete_appointment: Whether to mark the appointment as completed upon saving.
    @param file: Optional prescription image file to watermark and store.
    @param current_user: Authenticated doctor user.
    @param db: Database session dependency.
    @return: Saved PrescriptionResponse payload.
    """
    doctor = _get_doctor_for_user(db, current_user)
    appt = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.doctor_id == doctor.id
    ).first()
    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    if appt.status == AppointmentStatus.CANCELLED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot attach a prescription to a cancelled appointment"
        )

    if complete_appointment and appt.status == AppointmentStatus.SCHEDULED:
        now = datetime.now(timezone.utc)
        appt_time = appt.appointment_date
        if appt_time.tzinfo is None:
            appt_time = appt_time.replace(tzinfo=timezone.utc)
        if now < appt_time:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An appointment can only be marked as completed once its scheduled start time has been reached"
            )

    try:
        raw_items = json.loads(medication_schedule_json or "[]")
        if not isinstance(raw_items, list):
            raise ValueError("Medication schedule must be a JSON list.")
        validated_schedule = [MedicationItem(**item).model_dump() for item in raw_items]
    except ValidationError as exc:
        first_error = exc.errors()[0].get("msg", "Invalid medication schedule entry.")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=first_error.removeprefix("Value error, ")
        ) from exc
    except (json.JSONDecodeError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid medication schedule payload. Please check medication entries and HH:MM times."
        ) from exc

    watermarked_path_str: str | None = None
    new_target_path: Path | None = None
    if file is not None and file.filename:
        image_bytes = _read_validated_image(file)
        try:
            watermarked_bytes = apply_reference_watermark(image_bytes)
        except Exception as exc:
            logger.warning("Failed to watermark uploaded prescription for appointment %s: %s", appointment_id, exc)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to process uploaded prescription image. Please verify it is a valid PNG, JPG, or WEBP file."
            ) from exc

        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        filename = f"prescription_{appointment_id}_{uuid.uuid4().hex[:10]}.png"
        new_target_path = UPLOAD_DIR / filename
        new_target_path.write_bytes(watermarked_bytes)
        watermarked_path_str = filename

    prescription = db.query(Prescription).filter(
        Prescription.appointment_id == appointment_id
    ).first()
    old_watermarked_filename = (
        prescription.watermarked_image_path
        if prescription and watermarked_path_str
        else None
    )

    serialized_schedule = json.dumps(validated_schedule)
    clean_engine_used = ocr_engine_used.strip() if ocr_engine_used and ocr_engine_used.strip() else None
    clean_raw_text = ocr_raw_text if (ocr_raw_text is not None and ocr_raw_text.strip()) else None

    if prescription:
        setattr(prescription, "diagnosis", diagnosis.strip() if diagnosis else None)
        setattr(
            prescription,
            "medication_instructions",
            medication_instructions.strip() if medication_instructions else None
        )
        setattr(prescription, "ocr_engine_used", clean_engine_used or prescription.ocr_engine_used)
        setattr(prescription, "ocr_raw_text", clean_raw_text if clean_raw_text is not None else prescription.ocr_raw_text)
        setattr(prescription, "medication_schedule", serialized_schedule)
        setattr(prescription, "raw_image_path", None)
        if watermarked_path_str:
            setattr(prescription, "watermarked_image_path", watermarked_path_str)
    else:
        prescription = Prescription(
            appointment_id=appointment_id,
            diagnosis=diagnosis.strip() if diagnosis else None,
            medication_instructions=medication_instructions.strip() if medication_instructions else None,
            raw_image_path=None,
            watermarked_image_path=watermarked_path_str,
            ocr_engine_used=clean_engine_used,
            ocr_raw_text=clean_raw_text,
            medication_schedule=serialized_schedule
        )
        db.add(prescription)

    if complete_appointment and appt.status == AppointmentStatus.SCHEDULED:
        setattr(appt, "status", AppointmentStatus.COMPLETED)

    try:
        db.commit()
    except Exception:
        db.rollback()
        if new_target_path is not None:
            new_target_path.unlink(missing_ok=True)
        raise

    if old_watermarked_filename:
        old_path = UPLOAD_DIR / Path(old_watermarked_filename).name
        if old_path.exists():
            old_path.unlink(missing_ok=True)

    db.refresh(prescription)

    if validated_schedule:
        send_medication_reminder_email(
            recipient_email=appt.patient.email,
            recipient_name=appt.patient.full_name,
            doctor_name=current_user.full_name,
            diagnosis=prescription.diagnosis,
            medications=validated_schedule
        )

    return _serialize_prescription(prescription)


@router.get("/appointments/{appointment_id}", response_model=PrescriptionResponse)
def get_appointment_prescription(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> dict:
    """
    Retrieve the saved prescription record for an authorized doctor or patient.

    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated doctor or patient user.
    @param db: Database session dependency.
    @return: PrescriptionResponse payload.
    """
    appt = _get_authorized_appointment(db, appointment_id, current_user)
    if not appt.prescription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No prescription recorded for this appointment"
        )
    return _serialize_prescription(appt.prescription)


@router.get("/appointments/{appointment_id}/image")
def get_watermarked_prescription_image(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> FileResponse:
    """
    Stream the stored watermarked prescription image strictly to the authorized doctor or patient.

    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated doctor or patient user.
    @param db: Database session dependency.
    @return: Authenticated PNG file response.
    """
    appt = _get_authorized_appointment(db, appointment_id, current_user)
    if not appt.prescription or not appt.prescription.watermarked_image_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No watermarked prescription scan available for this appointment"
        )

    image_path = UPLOAD_DIR / Path(appt.prescription.watermarked_image_path).name
    if not image_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored prescription image file not found"
        )

    return FileResponse(path=str(image_path), media_type="image/png")


@router.get("/appointments/{appointment_id}/medication-ics")
def download_medication_schedule_ics(
    appointment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Response:
    """
    Download an iCalendar (.ics) file with recurring daily medication reminders for a saved prescription.

    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated doctor or patient user.
    @param db: Database session dependency.
    @return: iCalendar file download response.
    """
    appt = _get_authorized_appointment(db, appointment_id, current_user)
    if not appt.prescription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No prescription recorded for this appointment"
        )

    medications = _parse_schedule_json(appt.prescription.medication_schedule)
    if not medications:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No medication schedule items are available for calendar export"
        )

    ics_content = generate_medication_ics(
        prescription_id=appt.prescription.id,
        doctor_name=appt.doctor.user.full_name,
        patient_name=appt.patient.full_name,
        medications=medications,
        start_date=appt.prescription.created_at
    )
    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="vitalismed-medication-{appt.id}.ics"'}
    )
