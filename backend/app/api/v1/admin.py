from datetime import datetime, time, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import hash_password
from app.api.deps import require_roles
from app.models.user import User, UserRole
from app.models.doctor import Doctor, Specialty
from app.models.shift import DoctorShift, VacationRequest, VacationStatus, DayOfWeek
from app.models.appointment import Appointment, AppointmentStatus
from app.models.prescription import Prescription
from app.models.rating import Rating
from app.schemas.admin import (
    AdminAnalyticsResponse,
    DoctorCreate,
    DoctorUpdate,
    DoctorResponse,
    PatientAdminResponse,
    PatientAdminUpdate,
    SpecialtyCreate,
    SpecialtyResponse,
    ShiftCreate,
    ShiftResponse
)
from app.schemas.doctor import VacationResponse, VacationStatusUpdate

router = APIRouter(dependencies=[Depends(require_roles([UserRole.ADMIN]))])

DAY_ORDER = {
    DayOfWeek.MONDAY: 0,
    DayOfWeek.TUESDAY: 1,
    DayOfWeek.WEDNESDAY: 2,
    DayOfWeek.THURSDAY: 3,
    DayOfWeek.FRIDAY: 4,
    DayOfWeek.SATURDAY: 5,
    DayOfWeek.SUNDAY: 6
}


@router.get("/specialties", response_model=list[SpecialtyResponse])
def get_specialties(db: Session = Depends(get_db)) -> list[Specialty]:
    """
    Retrieve all medical specialties available in the clinic.

    @param db: Database session dependency.
    @return: List of Specialty ORM instances.
    """
    return db.query(Specialty).order_by(Specialty.name).all()


@router.post("/specialties", response_model=SpecialtyResponse, status_code=status.HTTP_201_CREATED)
def create_specialty(specialty_in: SpecialtyCreate, db: Session = Depends(get_db)) -> Specialty:
    """
    Register a new medical specialty.

    @param specialty_in: Specialty payload containing name and description.
    @param db: Database session dependency.
    @return: Newly created Specialty record.
    """
    existing = db.query(Specialty).filter(Specialty.name == specialty_in.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Specialty with this name already exists"
        )

    specialty = Specialty(
        name=specialty_in.name,
        description=specialty_in.description
    )
    db.add(specialty)
    db.commit()
    db.refresh(specialty)
    return specialty


@router.delete("/specialties/{specialty_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_specialty(specialty_id: int, db: Session = Depends(get_db)) -> None:
    """
    Delete a medical specialty if no doctors are currently assigned to it.

    @param specialty_id: Target Specialty identifier.
    @param db: Database session dependency.
    @return: None
    """
    specialty = db.query(Specialty).filter(Specialty.id == specialty_id).first()
    if not specialty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Specialty not found"
        )

    assigned_doctor = db.query(Doctor).filter(Doctor.specialty_id == specialty_id).first()
    if assigned_doctor:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a specialty that has assigned doctors"
        )

    db.delete(specialty)
    db.commit()


@router.get("/doctors", response_model=list[DoctorResponse])
def get_doctors(db: Session = Depends(get_db)) -> list[dict]:
    """
    Retrieve all doctors with their user profiles and specialty assignments.

    @param db: Database session dependency.
    @return: List of doctor dictionaries mapped to DoctorResponse schema.
    """
    doctors = db.query(Doctor).join(User).all()
    results = []
    for doc in doctors:
        results.append({
            "id": doc.id,
            "user_id": doc.user_id,
            "email": doc.user.email,
            "full_name": doc.user.full_name,
            "phone_number": doc.user.phone_number,
            "license_number": doc.license_number,
            "bio": doc.bio,
            "specialty_id": doc.specialty_id,
            "specialty_name": doc.specialty.name if doc.specialty else None,
            "is_active": doc.user.is_active
        })
    return results


@router.post("/doctors", response_model=DoctorResponse, status_code=status.HTTP_201_CREATED)
def create_doctor(doctor_in: DoctorCreate, db: Session = Depends(get_db)) -> dict:
    """
    Register a new doctor account, profile, and medical specialty assignment.

    @param doctor_in: Doctor creation payload.
    @param db: Database session dependency.
    @return: Created doctor dictionary representation.
    """
    existing_user = db.query(User).filter(User.email == doctor_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email address already registered"
        )

    existing_license = db.query(Doctor).filter(Doctor.license_number == doctor_in.license_number).first()
    if existing_license:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Medical license number already registered"
        )

    specialty = db.query(Specialty).filter(Specialty.id == doctor_in.specialty_id).first()
    if not specialty:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected specialty not found"
        )

    user = User(
        email=doctor_in.email,
        hashed_password=hash_password(doctor_in.password),
        full_name=doctor_in.full_name,
        phone_number=doctor_in.phone_number,
        role=UserRole.DOCTOR,
        is_active=True
    )
    db.add(user)
    db.flush()

    doctor = Doctor(
        user_id=user.id,
        specialty_id=specialty.id,
        license_number=doctor_in.license_number,
        bio=doctor_in.bio
    )
    db.add(doctor)
    db.commit()
    db.refresh(doctor)

    return {
        "id": doctor.id,
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone_number": user.phone_number,
        "license_number": doctor.license_number,
        "bio": doctor.bio,
        "specialty_id": specialty.id,
        "specialty_name": specialty.name,
        "is_active": user.is_active
    }


@router.put("/doctors/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    doctor_id: int,
    doctor_update: DoctorUpdate,
    db: Session = Depends(get_db)
) -> dict:
    """
    Update doctor credentials, specialty, or profile details.

    @param doctor_id: Target Doctor identifier.
    @param doctor_update: Fields to update.
    @param db: Database session dependency.
    @return: Updated doctor representation.
    """
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found"
        )

    if doctor_update.license_number and doctor_update.license_number != doctor.license_number:
        duplicate = db.query(Doctor).filter(
            Doctor.license_number == doctor_update.license_number,
            Doctor.id != doctor_id
        ).first()
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Medical license number already registered to another doctor"
            )
        doctor.license_number = doctor_update.license_number

    if doctor_update.specialty_id is not None:
        specialty = db.query(Specialty).filter(Specialty.id == doctor_update.specialty_id).first()
        if not specialty:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected specialty not found"
            )
        doctor.specialty_id = specialty.id

    if doctor_update.bio is not None or "bio" in doctor_update.model_fields_set:
        doctor.bio = doctor_update.bio.strip() if doctor_update.bio else None

    if doctor_update.full_name is not None:
        doctor.user.full_name = doctor_update.full_name

    if doctor_update.phone_number is not None or "phone_number" in doctor_update.model_fields_set:
        doctor.user.phone_number = doctor_update.phone_number

    db.commit()
    db.refresh(doctor)
    db.refresh(doctor.user)

    return {
        "id": doctor.id,
        "user_id": doctor.user_id,
        "email": doctor.user.email,
        "full_name": doctor.user.full_name,
        "phone_number": doctor.user.phone_number,
        "license_number": doctor.license_number,
        "bio": doctor.bio,
        "specialty_id": doctor.specialty_id,
        "specialty_name": doctor.specialty.name if doctor.specialty else None,
        "is_active": doctor.user.is_active
    }


@router.patch("/doctors/{doctor_id}/status", response_model=DoctorResponse)
def toggle_doctor_status(doctor_id: int, db: Session = Depends(get_db)) -> dict:
    """
    Toggle doctor active status (soft delete / reactivate).

    @param doctor_id: Target Doctor identifier.
    @param db: Database session dependency.
    @return: Updated doctor representation.
    """
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found"
        )

    doctor.user.is_active = not doctor.user.is_active
    db.commit()
    db.refresh(doctor.user)

    return {
        "id": doctor.id,
        "user_id": doctor.user_id,
        "email": doctor.user.email,
        "full_name": doctor.user.full_name,
        "phone_number": doctor.user.phone_number,
        "license_number": doctor.license_number,
        "bio": doctor.bio,
        "specialty_id": doctor.specialty_id,
        "specialty_name": doctor.specialty.name if doctor.specialty else None,
        "is_active": doctor.user.is_active
    }


@router.get("/doctors/{doctor_id}/shifts", response_model=list[ShiftResponse])
def get_doctor_shifts(doctor_id: int, db: Session = Depends(get_db)) -> list[DoctorShift]:
    """
    Retrieve all assigned weekly shifts for a specific doctor.

    @param doctor_id: Target doctor identifier.
    @param db: Database session dependency.
    @return: List of DoctorShift ORM instances.
    """
    doctor = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found"
        )
    return db.query(DoctorShift).filter(DoctorShift.doctor_id == doctor_id).all()


def _time_to_minutes(t: time) -> int:
    return t.hour * 60 + t.minute


@router.post("/shifts", response_model=ShiftResponse, status_code=status.HTTP_201_CREATED)
def create_shift(shift_in: ShiftCreate, db: Session = Depends(get_db)) -> DoctorShift:
    """
    Assign a weekly shift interval to a doctor enforcing daily rest periods and scheduling constraints.

    @param shift_in: Shift payload containing doctor_id, day, and time interval.
    @param db: Database session dependency.
    @return: Newly created DoctorShift record.
    """
    doctor = db.query(Doctor).filter(Doctor.id == shift_in.doctor_id).first()
    if not doctor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor not found"
        )

    new_start_min = _time_to_minutes(shift_in.start_time)
    new_end_min = _time_to_minutes(shift_in.end_time)

    if new_start_min >= new_end_min:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Shift start time must precede end time"
        )

    shift_duration_hours = (new_end_min - new_start_min) / 60.0

    existing_shifts = db.query(DoctorShift).filter(
        DoctorShift.doctor_id == shift_in.doctor_id
    ).all()

    new_day_idx = DAY_ORDER[shift_in.day_of_week]

    for s in existing_shifts:
        s_day_idx = DAY_ORDER[s.day_of_week]
        s_start_min = _time_to_minutes(s.start_time)
        s_end_min = _time_to_minutes(s.end_time)
        s_duration_hours = (s_end_min - s_start_min) / 60.0

        if s_day_idx == new_day_idx:
            if not (new_end_min <= s_start_min or new_start_min >= s_end_min):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Shift overlaps with an existing shift on {shift_in.day_of_week.value.capitalize()}"
                )

        if (s_day_idx + 1) % 7 == new_day_idx:
            if s_duration_hours >= 12.0:
                rest_minutes = (1440 - s_end_min) + new_start_min
                if rest_minutes < 1440:
                    rest_hours = round(rest_minutes / 60.0, 1)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient rest period ({rest_hours}h). Medical labor norms require at least 24 consecutive hours of rest following a shift of 12 hours or more."
                    )
            else:
                rest_minutes = (1440 - s_end_min) + new_start_min
                if rest_minutes < 720:
                    rest_hours = round(rest_minutes / 60.0, 1)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient daily rest period ({rest_hours}h). Medical labor norms require at least 12 consecutive hours of rest between shifts."
                    )

        if (new_day_idx + 1) % 7 == s_day_idx:
            if shift_duration_hours >= 12.0:
                rest_minutes = (1440 - new_end_min) + s_start_min
                if rest_minutes < 1440:
                    rest_hours = round(rest_minutes / 60.0, 1)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient rest period ({rest_hours}h). Medical labor norms require at least 24 consecutive hours of rest following a shift of 12 hours or more."
                    )
            else:
                rest_minutes = (1440 - new_end_min) + s_start_min
                if rest_minutes < 720:
                    rest_hours = round(rest_minutes / 60.0, 1)
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Insufficient daily rest period ({rest_hours}h). Medical labor norms require at least 12 consecutive hours of rest between shifts."
                    )

    shift = DoctorShift(
        doctor_id=shift_in.doctor_id,
        day_of_week=shift_in.day_of_week,
        start_time=shift_in.start_time,
        end_time=shift_in.end_time
    )
    db.add(shift)
    db.commit()
    db.refresh(shift)
    return shift


@router.delete("/shifts/{shift_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shift(shift_id: int, db: Session = Depends(get_db)) -> None:
    """
    Remove an assigned shift schedule.

    @param shift_id: Target DoctorShift identifier.
    @param db: Database session dependency.
    @return: None
    """
    shift = db.query(DoctorShift).filter(DoctorShift.id == shift_id).first()
    if not shift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shift not found"
        )
    db.delete(shift)
    db.commit()


@router.get("/vacations", response_model=list[VacationResponse])
def get_all_vacations(db: Session = Depends(get_db)) -> list[VacationRequest]:
    """
    Retrieve all vacation requests across all clinic doctors for administrative review.

    @param db: Database session dependency.
    @return: List of all submitted vacation requests.
    """
    return db.query(VacationRequest).order_by(VacationRequest.created_at.desc()).all()


@router.patch("/vacations/{vacation_id}/status", response_model=VacationResponse)
def update_vacation_status(
    vacation_id: int,
    status_in: VacationStatusUpdate,
    db: Session = Depends(get_db)
) -> VacationRequest:
    """
    Approve or reject a submitted doctor vacation request.

    @param vacation_id: Target VacationRequest identifier.
    @param status_in: Status update payload (APPROVED or REJECTED).
    @param db: Database session dependency.
    @return: Updated VacationRequest record.
    """
    vacation = db.query(VacationRequest).filter(VacationRequest.id == vacation_id).first()
    if not vacation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vacation request not found"
        )

    vacation.status = status_in.status
    db.commit()
    db.refresh(vacation)
    return vacation


@router.get("/patients", response_model=list[PatientAdminResponse])
def get_patients(db: Session = Depends(get_db)) -> list[dict]:
    """
    Retrieve all registered patients along with appointment counts and account status.

    @param db: Database session dependency.
    @return: List of patient summaries for administration.
    """
    patients = db.query(User).filter(
        User.role == UserRole.PATIENT
    ).order_by(User.created_at.desc()).all()

    total_map = dict(
        db.query(Appointment.patient_id, func.count(Appointment.id))
        .group_by(Appointment.patient_id)
        .all()
    )
    completed_map = dict(
        db.query(Appointment.patient_id, func.count(Appointment.id))
        .filter(Appointment.status == AppointmentStatus.COMPLETED)
        .group_by(Appointment.patient_id)
        .all()
    )

    results = []
    for p in patients:
        results.append({
            "id": p.id,
            "email": p.email,
            "full_name": p.full_name,
            "phone_number": p.phone_number,
            "is_active": p.is_active,
            "is_anonymized": p.email.endswith("@anonymized.local"),
            "created_at": p.created_at,
            "total_appointments": int(total_map.get(p.id, 0)),
            "completed_appointments": int(completed_map.get(p.id, 0))
        })
    return results


@router.put("/patients/{patient_id}", response_model=PatientAdminResponse)
def update_patient(
    patient_id: int,
    patient_update: PatientAdminUpdate,
    db: Session = Depends(get_db)
) -> dict:
    """
    Update a patient's name or phone number from the administrator portal.

    @param patient_id: Target patient user identifier.
    @param patient_update: Fields to update.
    @param db: Database session dependency.
    @return: Updated patient representation.
    """
    patient = db.query(User).filter(
        User.id == patient_id,
        User.role == UserRole.PATIENT
    ).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found"
        )

    if patient.email.endswith("@anonymized.local"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot edit an anonymized patient account"
        )

    if patient_update.full_name is not None:
        trimmed = patient_update.full_name.strip()
        if trimmed:
            setattr(patient, "full_name", trimmed)

    if patient_update.phone_number is not None or "phone_number" in patient_update.model_fields_set:
        setattr(patient, "phone_number", patient_update.phone_number)

    db.commit()
    db.refresh(patient)

    total_appts = db.query(Appointment).filter(Appointment.patient_id == patient.id).count()
    completed_appts = db.query(Appointment).filter(
        Appointment.patient_id == patient.id,
        Appointment.status == AppointmentStatus.COMPLETED
    ).count()

    return {
        "id": patient.id,
        "email": patient.email,
        "full_name": patient.full_name,
        "phone_number": patient.phone_number,
        "is_active": patient.is_active,
        "is_anonymized": False,
        "created_at": patient.created_at,
        "total_appointments": total_appts,
        "completed_appointments": completed_appts
    }


@router.patch("/patients/{patient_id}/status", response_model=PatientAdminResponse)
def toggle_patient_status(patient_id: int, db: Session = Depends(get_db)) -> dict:
    """
    Activate or deactivate a patient account.

    @param patient_id: Target patient user identifier.
    @param db: Database session dependency.
    @return: Updated patient representation.
    """
    patient = db.query(User).filter(
        User.id == patient_id,
        User.role == UserRole.PATIENT
    ).first()
    if not patient:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found"
        )

    if patient.email.endswith("@anonymized.local"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot reactivate a deleted and anonymized patient account"
        )

    setattr(patient, "is_active", not patient.is_active)
    db.commit()
    db.refresh(patient)

    total_appts = db.query(Appointment).filter(Appointment.patient_id == patient.id).count()
    completed_appts = db.query(Appointment).filter(
        Appointment.patient_id == patient.id,
        Appointment.status == AppointmentStatus.COMPLETED
    ).count()

    return {
        "id": patient.id,
        "email": patient.email,
        "full_name": patient.full_name,
        "phone_number": patient.phone_number,
        "is_active": patient.is_active,
        "is_anonymized": False,
        "created_at": patient.created_at,
        "total_appointments": total_appts,
        "completed_appointments": completed_appts
    }


@router.get("/analytics", response_model=AdminAnalyticsResponse)
def get_admin_analytics(db: Session = Depends(get_db)) -> dict:
    """
    Compute clinic-wide analytics covering appointments by specialty, shift utilization, and doctor ratings.

    @param db: Database session dependency.
    @return: Aggregated AdminAnalyticsResponse payload including full patient-identified reviews for admins.
    """
    specialties = db.query(Specialty).order_by(Specialty.name).all()
    doctors = db.query(Doctor).join(User).all()
    patients = db.query(User).filter(User.role == UserRole.PATIENT).all()
    appointments = db.query(Appointment).all()
    shifts = db.query(DoctorShift).all()
    ratings = db.query(Rating).order_by(Rating.created_at.desc()).all()
    total_prescriptions = db.query(Prescription).count()

    scheduled_count = sum(1 for a in appointments if a.status == AppointmentStatus.SCHEDULED)
    completed_count = sum(1 for a in appointments if a.status == AppointmentStatus.COMPLETED)
    cancelled_count = sum(1 for a in appointments if a.status == AppointmentStatus.CANCELLED)

    avg_rating = (
        round(sum(r.score for r in ratings) / len(ratings), 2)
        if ratings
        else 0.0
    )

    totals = {
        "total_appointments": len(appointments),
        "scheduled_appointments": scheduled_count,
        "completed_appointments": completed_count,
        "cancelled_appointments": cancelled_count,
        "total_patients": len(patients),
        "active_patients": sum(1 for p in patients if p.is_active),
        "total_doctors": len(doctors),
        "active_doctors": sum(1 for d in doctors if d.user.is_active),
        "total_ratings": len(ratings),
        "overall_average_rating": avg_rating,
        "total_prescriptions": total_prescriptions
    }

    doctor_by_id = {d.id: d for d in doctors}

    spec_appts: dict[int, dict] = {
        s.id: {
            "specialty_id": s.id,
            "specialty_name": s.name,
            "total": 0,
            "scheduled": 0,
            "completed": 0,
            "cancelled": 0
        }
        for s in specialties
    }

    for appt in appointments:
        doc = doctor_by_id.get(appt.doctor_id)
        if not doc or doc.specialty_id not in spec_appts:
            continue
        bucket = spec_appts[doc.specialty_id]
        bucket["total"] += 1
        if appt.status == AppointmentStatus.SCHEDULED:
            bucket["scheduled"] += 1
        elif appt.status == AppointmentStatus.COMPLETED:
            bucket["completed"] += 1
        elif appt.status == AppointmentStatus.CANCELLED:
            bucket["cancelled"] += 1

    appointments_by_specialty = sorted(
        spec_appts.values(),
        key=lambda item: (-item["total"], item["specialty_name"])
    )

    spec_shift_minutes: dict[int, int] = {s.id: 0 for s in specialties}
    for shift in shifts:
        doc = doctor_by_id.get(shift.doctor_id)
        if not doc or not doc.user.is_active or doc.specialty_id not in spec_shift_minutes:
            continue
        duration_min = max(0, _time_to_minutes(shift.end_time) - _time_to_minutes(shift.start_time))
        spec_shift_minutes[doc.specialty_id] += duration_min

    now = datetime.now(timezone.utc)
    week_start = now - timedelta(days=7)
    week_end = now + timedelta(days=7)
    spec_booked_slots: dict[int, int] = {s.id: 0 for s in specialties}
    for appt in appointments:
        if appt.status == AppointmentStatus.CANCELLED:
            continue
        appt_dt = appt.appointment_date
        if appt_dt.tzinfo is None:
            appt_dt = appt_dt.replace(tzinfo=timezone.utc)
        if week_start <= appt_dt <= week_end:
            doc = doctor_by_id.get(appt.doctor_id)
            if doc and doc.specialty_id in spec_booked_slots:
                spec_booked_slots[doc.specialty_id] += 1

    shift_utilization = []
    for s in specialties:
        weekly_minutes = spec_shift_minutes[s.id]
        weekly_hours = round(weekly_minutes / 60.0, 1)
        weekly_capacity = weekly_minutes // 30
        booked = spec_booked_slots[s.id]
        utilization_pct = (
            min(100.0, round((booked / weekly_capacity) * 100.0, 1))
            if weekly_capacity > 0
            else 0.0
        )
        shift_utilization.append({
            "specialty_id": s.id,
            "specialty_name": s.name,
            "weekly_shift_hours": weekly_hours,
            "weekly_slot_capacity": weekly_capacity,
            "booked_slots": booked,
            "utilization_pct": utilization_pct
        })

    ratings_by_doc: dict[int, list[Rating]] = {}
    for r in ratings:
        ratings_by_doc.setdefault(r.doctor_id, []).append(r)

    completed_by_doc: dict[int, int] = {}
    for appt in appointments:
        if appt.status == AppointmentStatus.COMPLETED:
            completed_by_doc[appt.doctor_id] = completed_by_doc.get(appt.doctor_id, 0) + 1

    doctor_ratings = []
    for doc in doctors:
        doc_revs = ratings_by_doc.get(doc.id, [])
        doc_avg = round(sum(r.score for r in doc_revs) / len(doc_revs), 2) if doc_revs else 0.0
        doctor_ratings.append({
            "doctor_id": doc.id,
            "doctor_name": doc.user.full_name,
            "specialty_name": doc.specialty.name if doc.specialty else "General",
            "average_rating": doc_avg,
            "total_ratings": len(doc_revs),
            "completed_appointments": completed_by_doc.get(doc.id, 0)
        })
    doctor_ratings.sort(key=lambda item: (-item["average_rating"], -item["total_ratings"], item["doctor_name"]))

    recent_ratings = []
    for r in ratings:
        doc = doctor_by_id.get(r.doctor_id)
        recent_ratings.append({
            "id": r.id,
            "appointment_id": r.appointment_id,
            "appointment_date": r.appointment.appointment_date,
            "doctor_id": r.doctor_id,
            "doctor_name": doc.user.full_name if doc else "Unknown Doctor",
            "specialty_name": doc.specialty.name if (doc and doc.specialty) else "General",
            "patient_id": r.patient_id,
            "patient_name": r.patient.full_name if r.patient else "Unknown Patient",
            "patient_email": r.patient.email if r.patient else "",
            "score": r.score,
            "comment": r.comment,
            "created_at": r.created_at
        })

    return {
        "totals": totals,
        "appointments_by_specialty": appointments_by_specialty,
        "shift_utilization": shift_utilization,
        "doctor_ratings": doctor_ratings,
        "recent_ratings": recent_ratings
    }
