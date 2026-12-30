import json
from datetime import date, datetime, timezone, timedelta
from zoneinfo import ZoneInfo
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload, selectinload
from app.core.config import settings
from app.core.database import get_db
from app.api.deps import require_roles
from app.models.user import User, UserRole
from app.models.doctor import Doctor, Specialty
from app.models.shift import DoctorShift, VacationRequest, VacationStatus, DayOfWeek
from app.models.appointment import Appointment, AppointmentStatus
from app.models.rating import Rating
from app.services.reminder_service import generate_appointment_ics, send_appointment_reminder_email
from app.schemas.admin import SpecialtyResponse
from app.schemas.patient import (
    PublicDoctorInfo,
    AppointmentCreate,
    PatientAppointmentResponse,
    RatingCreate,
    RatingResponse
)

router = APIRouter(dependencies=[Depends(require_roles([UserRole.PATIENT]))])

APPOINTMENT_DURATION_MINUTES = 30

WEEKDAY_MAP = {
    0: DayOfWeek.MONDAY,
    1: DayOfWeek.TUESDAY,
    2: DayOfWeek.WEDNESDAY,
    3: DayOfWeek.THURSDAY,
    4: DayOfWeek.FRIDAY,
    5: DayOfWeek.SATURDAY,
    6: DayOfWeek.SUNDAY
}


def _get_clinic_timezone() -> ZoneInfo:
    """
    Resolve the configured clinic IANA timezone used for shifts and vacations.

    @return: ZoneInfo instance for clinic local time calculations.
    """
    return ZoneInfo(settings.CLINIC_TIMEZONE)


@router.get("/specialties", response_model=list[SpecialtyResponse])
def get_patient_specialties(db: Session = Depends(get_db)) -> list[Specialty]:
    """
    Retrieve medical specialties available for appointment booking.

    @param db: Database session dependency.
    @return: List of medical specialties.
    """
    return db.query(Specialty).all()


@router.get("/doctors", response_model=list[PublicDoctorInfo])
def get_available_doctors(
    specialty_id: int | None = None,
    db: Session = Depends(get_db)
) -> list[dict]:
    """
    Retrieve active clinic doctors, including their weekly shifts and approved vacation dates.

    @param specialty_id: Optional specialty filter.
    @param db: Database session dependency.
    @return: List of doctors with scheduling availability.
    """
    query = (
        db.query(Doctor)
        .join(User)
        .options(
            joinedload(Doctor.user),
            joinedload(Doctor.specialty),
            selectinload(Doctor.shifts),
            selectinload(Doctor.vacations)
        )
        .filter(User.is_active == True)
    )
    if specialty_id:
        query = query.filter(Doctor.specialty_id == specialty_id)

    doctors = query.all()
    results = []

    for doc in doctors:
        approved_vacations = [
            {"start_date": v.start_date, "end_date": v.end_date}
            for v in doc.vacations
            if v.status == VacationStatus.APPROVED
        ]

        results.append({
            "id": doc.id,
            "full_name": doc.user.full_name,
            "email": doc.user.email,
            "phone_number": doc.user.phone_number,
            "license_number": doc.license_number,
            "bio": doc.bio,
            "specialty_id": doc.specialty_id,
            "specialty_name": doc.specialty.name if doc.specialty else "General",
            "shifts": doc.shifts,
            "vacations": approved_vacations
        })

    return results


@router.get("/doctors/{doctor_id}/booked-slots", response_model=list[str])
def get_booked_slots(
    doctor_id: int,
    appointment_date: date,
    tz_offset_minutes: int | None = Query(default=None, ge=-840, le=840),
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> list[str]:
    """
    Retrieve unavailable 30 minute time slots for a doctor and the active patient on a given date.

    @param doctor_id: Target doctor identifier.
    @param appointment_date: Target calendar date in YYYY-MM-DD format.
    @param tz_offset_minutes: Optional client timezone offset from Date.getTimezoneOffset() in minutes.
    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: Sorted list of occupied 30 minute slot start times in HH:MM format.
    """
    target_tz = (
        timezone(timedelta(minutes=-tz_offset_minutes))
        if tz_offset_minutes is not None
        else _get_clinic_timezone()
    )
    day_start = datetime(
        appointment_date.year,
        appointment_date.month,
        appointment_date.day,
        tzinfo=target_tz
    )
    day_end = day_start + timedelta(days=1)

    existing = db.query(Appointment).filter(
        Appointment.status == AppointmentStatus.SCHEDULED,
        or_(
            Appointment.doctor_id == doctor_id,
            Appointment.patient_id == current_user.id
        ),
        Appointment.appointment_date >= day_start - timedelta(minutes=APPOINTMENT_DURATION_MINUTES),
        Appointment.appointment_date < day_end
    ).all()

    blocked_slots: set[str] = set()
    for appt in existing:
        appt_dt = appt.appointment_date
        if appt_dt.tzinfo is None:
            appt_dt = appt_dt.replace(tzinfo=timezone.utc)
        appt_dt = appt_dt.astimezone(target_tz)

        appt_end = appt_dt + timedelta(minutes=APPOINTMENT_DURATION_MINUTES)
        for slot_minute in range(0, 24 * 60, APPOINTMENT_DURATION_MINUTES):
            slot_dt = day_start + timedelta(minutes=slot_minute)
            slot_end = slot_dt + timedelta(minutes=APPOINTMENT_DURATION_MINUTES)
            if slot_dt < appt_end and appt_dt < slot_end:
                blocked_slots.add(f"{slot_minute // 60:02d}:{slot_minute % 60:02d}")

    return sorted(blocked_slots)


@router.get("/appointments", response_model=list[PatientAppointmentResponse])
def get_my_appointments(
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> list[dict]:
    """
    Retrieve all appointments booked by the active patient.

    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: List of patient appointment records with cancellation eligibility.
    """
    appts = (
        db.query(Appointment)
        .options(
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialty),
            joinedload(Appointment.prescription),
            joinedload(Appointment.rating)
        )
        .filter(Appointment.patient_id == current_user.id)
        .order_by(Appointment.appointment_date.desc())
        .all()
    )

    now = datetime.now(timezone.utc)
    results = []

    for a in appts:
        appt_time = a.appointment_date
        if appt_time.tzinfo is None:
            appt_time = appt_time.replace(tzinfo=timezone.utc)

        can_cancel = (
            a.status == AppointmentStatus.SCHEDULED
            and now <= appt_time - timedelta(hours=24)
        )

        has_prescription = a.prescription is not None
        diagnosis = a.prescription.diagnosis if has_prescription else None
        medication_instructions = a.prescription.medication_instructions if has_prescription else None
        ocr_engine_used = a.prescription.ocr_engine_used if has_prescription else None
        has_watermarked_image = bool(a.prescription.watermarked_image_path) if has_prescription else False
        medication_schedule: list[dict] = []
        if has_prescription and a.prescription.medication_schedule:
            try:
                parsed_sched = json.loads(a.prescription.medication_schedule)
                if isinstance(parsed_sched, list):
                    medication_schedule = parsed_sched
            except json.JSONDecodeError:
                medication_schedule = []

        has_rating = a.rating is not None
        rating_score = a.rating.score if has_rating else None
        rating_comment = a.rating.comment if has_rating else None

        results.append({
            "id": a.id,
            "doctor_id": a.doctor_id,
            "doctor_name": a.doctor.user.full_name,
            "specialty_name": a.doctor.specialty.name if a.doctor.specialty else "General",
            "appointment_date": a.appointment_date,
            "status": a.status,
            "symptoms": a.symptoms,
            "triage_urgency": a.triage_urgency,
            "created_at": a.created_at,
            "can_cancel": can_cancel,
            "has_prescription": has_prescription,
            "diagnosis": diagnosis,
            "medication_instructions": medication_instructions,
            "ocr_engine_used": ocr_engine_used,
            "has_watermarked_image": has_watermarked_image,
            "medication_schedule": medication_schedule,
            "has_rating": has_rating,
            "rating_score": rating_score,
            "rating_comment": rating_comment
        })

    return results


@router.post("/appointments", response_model=PatientAppointmentResponse, status_code=status.HTTP_201_CREATED)
def book_appointment(
    appt_in: AppointmentCreate,
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> dict:
    """
    Book a new medical appointment verifying doctor shifts, approved vacations, and 24h cancellation rule.

    @param appt_in: Appointment payload.
    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: Created appointment representation.
    """
    doctor = db.query(Doctor).filter(Doctor.id == appt_in.doctor_id).first()
    if not doctor or not doctor.user.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not available for appointments"
        )

    clinic_tz = _get_clinic_timezone()
    appt_time = appt_in.appointment_date
    if appt_time.tzinfo is None:
        appt_time = appt_time.replace(tzinfo=clinic_tz)
    appt_clinic_time = appt_time.astimezone(clinic_tz)

    now = datetime.now(timezone.utc)
    if appt_clinic_time <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointment date must be scheduled in the future"
        )

    if (
        appt_clinic_time.minute not in (0, 30)
        or appt_clinic_time.second != 0
        or appt_clinic_time.microsecond != 0
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointments must be scheduled on 30 minute intervals (:00 or :30)"
        )

    appt_date_only = appt_clinic_time.date()
    vacation = db.query(VacationRequest).filter(
        VacationRequest.doctor_id == doctor.id,
        VacationRequest.status == VacationStatus.APPROVED,
        VacationRequest.start_date <= appt_date_only,
        VacationRequest.end_date >= appt_date_only
    ).first()

    if vacation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Doctor is on approved vacation during the selected date"
        )

    weekday_enum = WEEKDAY_MAP[appt_clinic_time.weekday()]
    appt_start_min = appt_clinic_time.hour * 60 + appt_clinic_time.minute
    appt_end_min = appt_start_min + APPOINTMENT_DURATION_MINUTES

    day_shifts = db.query(DoctorShift).filter(
        DoctorShift.doctor_id == doctor.id,
        DoctorShift.day_of_week == weekday_enum
    ).all()

    matching_shift = next(
        (
            s for s in day_shifts
            if (s.start_time.hour * 60 + s.start_time.minute) <= appt_start_min
            and appt_end_min <= (s.end_time.hour * 60 + s.end_time.minute)
        ),
        None
    )

    if not matching_shift:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Doctor does not have active medical shift hours at the selected time on {weekday_enum.value.capitalize()}"
        )

    window_start = appt_clinic_time - timedelta(minutes=APPOINTMENT_DURATION_MINUTES)
    window_end = appt_clinic_time + timedelta(minutes=APPOINTMENT_DURATION_MINUTES)

    doctor_conflict = db.query(Appointment).filter(
        Appointment.doctor_id == doctor.id,
        Appointment.status == AppointmentStatus.SCHEDULED,
        Appointment.appointment_date > window_start,
        Appointment.appointment_date < window_end
    ).first()

    if doctor_conflict:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This 30 minute time slot is already booked for the selected doctor"
        )

    patient_conflict = db.query(Appointment).filter(
        Appointment.patient_id == current_user.id,
        Appointment.status == AppointmentStatus.SCHEDULED,
        Appointment.appointment_date > window_start,
        Appointment.appointment_date < window_end
    ).first()

    if patient_conflict:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have another appointment scheduled during this 30 minute time slot"
        )

    appointment = Appointment(
        patient_id=current_user.id,
        doctor_id=doctor.id,
        appointment_date=appt_clinic_time,
        status=AppointmentStatus.SCHEDULED,
        symptoms=appt_in.symptoms,
        triage_urgency=appt_in.triage_urgency
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)

    send_appointment_reminder_email(
        recipient_email=current_user.email,
        recipient_name=current_user.full_name,
        doctor_name=doctor.user.full_name,
        specialty_name=doctor.specialty.name if doctor.specialty else "General",
        appointment_date=appointment.appointment_date,
        event_label="Scheduled"
    )

    return {
        "id": appointment.id,
        "doctor_id": doctor.id,
        "doctor_name": doctor.user.full_name,
        "specialty_name": doctor.specialty.name if doctor.specialty else "General",
        "appointment_date": appointment.appointment_date,
        "status": appointment.status,
        "symptoms": appointment.symptoms,
        "triage_urgency": appointment.triage_urgency,
        "created_at": appointment.created_at,
        "can_cancel": now <= appt_clinic_time - timedelta(hours=24),
        "has_prescription": False,
        "diagnosis": None,
        "medication_instructions": None,
        "has_rating": False,
        "rating_score": None,
        "rating_comment": None
    }


@router.patch("/appointments/{appointment_id}/cancel", response_model=dict)
def cancel_appointment(
    appointment_id: int,
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> dict:
    """
    Cancel an appointment up to 24 hours in advance. Cancellation is strictly prohibited under 24 hours.

    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: Confirmation message.
    """
    appt = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_user.id
    ).first()

    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    if appt.status != AppointmentStatus.SCHEDULED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel appointment with status '{appt.status.value}'"
        )

    now = datetime.now(timezone.utc)
    appt_time = appt.appointment_date
    if appt_time.tzinfo is None:
        appt_time = appt_time.replace(tzinfo=timezone.utc)

    if now > appt_time - timedelta(hours=24):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Appointments can only be cancelled up to 24 hours in advance"
        )

    appt.status = AppointmentStatus.CANCELLED
    db.commit()

    return {"id": appt.id, "status": appt.status.value, "message": "Appointment cancelled successfully"}


@router.get("/appointments/{appointment_id}/ics")
def download_patient_appointment_ics(
    appointment_id: int,
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> Response:
    """
    Download an iCalendar (.ics) appointment reminder for an active patient appointment.

    @param appointment_id: Target appointment identifier.
    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: iCalendar file download response.
    """
    appt = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_user.id
    ).first()

    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    if appt.status != AppointmentStatus.SCHEDULED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Calendar reminders are only available for scheduled appointments"
        )

    ics_content = generate_appointment_ics(
        appointment_id=appt.id,
        doctor_name=appt.doctor.user.full_name,
        specialty_name=appt.doctor.specialty.name if appt.doctor.specialty else "General",
        patient_name=current_user.full_name,
        appointment_date=appt.appointment_date,
        symptoms=appt.symptoms
    )
    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="vitalismed-appointment-{appt.id}.ics"'}
    )


@router.post("/appointments/{appointment_id}/ratings", response_model=RatingResponse, status_code=status.HTTP_201_CREATED)
def rate_appointment(
    appointment_id: int,
    rating_in: RatingCreate,
    current_user: User = Depends(require_roles([UserRole.PATIENT])),
    db: Session = Depends(get_db)
) -> Rating:
    """
    Submit evaluation rating and feedback for a completed appointment.

    @param appointment_id: Target completed appointment identifier.
    @param rating_in: Rating score and feedback comment payload.
    @param current_user: Authenticated patient submitting review.
    @param db: Database session dependency.
    @return: Newly created rating entry.
    """
    appt = db.query(Appointment).filter(
        Appointment.id == appointment_id,
        Appointment.patient_id == current_user.id
    ).first()

    if not appt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )

    if appt.status != AppointmentStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ratings can only be submitted for completed appointments"
        )

    existing_rating = db.query(Rating).filter(Rating.appointment_id == appointment_id).first()
    if existing_rating:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This appointment has already been reviewed"
        )

    rating = Rating(
        appointment_id=appt.id,
        doctor_id=appt.doctor_id,
        patient_id=current_user.id,
        score=rating_in.score,
        comment=rating_in.comment.strip() if rating_in.comment else None
    )
    db.add(rating)
    db.commit()
    db.refresh(rating)
    return rating
