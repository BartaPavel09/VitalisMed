from datetime import datetime, time
from pydantic import BaseModel, EmailStr, ConfigDict, field_validator
from app.models.shift import DayOfWeek
from app.schemas.validators import validate_phone_number


class SpecialtyCreate(BaseModel):
    name: str
    description: str | None = None


class SpecialtyResponse(BaseModel):
    id: int
    name: str
    description: str | None = None

    model_config = ConfigDict(from_attributes=True)


class DoctorCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone_number: str | None = None
    specialty_id: int
    license_number: str
    bio: str | None = None

    @field_validator("phone_number")
    @classmethod
    def check_phone_number(cls, v: str | None) -> str | None:
        return validate_phone_number(v)


class DoctorUpdate(BaseModel):
    full_name: str | None = None
    phone_number: str | None = None
    specialty_id: int | None = None
    license_number: str | None = None
    bio: str | None = None

    @field_validator("phone_number")
    @classmethod
    def check_phone_number(cls, v: str | None) -> str | None:
        return validate_phone_number(v)


class DoctorResponse(BaseModel):
    id: int
    user_id: int
    email: str
    full_name: str
    phone_number: str | None = None
    license_number: str
    bio: str | None = None
    specialty_id: int | None = None
    specialty_name: str | None = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class ShiftCreate(BaseModel):
    doctor_id: int
    day_of_week: DayOfWeek
    start_time: time
    end_time: time


class ShiftResponse(BaseModel):
    id: int
    doctor_id: int
    day_of_week: DayOfWeek
    start_time: time
    end_time: time

    model_config = ConfigDict(from_attributes=True)


class PatientAdminUpdate(BaseModel):
    full_name: str | None = None
    phone_number: str | None = None

    @field_validator("phone_number")
    @classmethod
    def check_phone_number(cls, v: str | None) -> str | None:
        return validate_phone_number(v)


class PatientAdminResponse(BaseModel):
    id: int
    email: str
    full_name: str
    phone_number: str | None = None
    is_active: bool
    is_anonymized: bool
    created_at: datetime
    total_appointments: int
    completed_appointments: int

    model_config = ConfigDict(from_attributes=True)


class AnalyticsTotals(BaseModel):
    total_appointments: int
    scheduled_appointments: int
    completed_appointments: int
    cancelled_appointments: int
    total_patients: int
    active_patients: int
    total_doctors: int
    active_doctors: int
    total_ratings: int
    overall_average_rating: float
    total_prescriptions: int


class SpecialtyAppointmentStats(BaseModel):
    specialty_id: int
    specialty_name: str
    total: int
    scheduled: int
    completed: int
    cancelled: int


class SpecialtyShiftUtilization(BaseModel):
    specialty_id: int
    specialty_name: str
    weekly_shift_hours: float
    weekly_slot_capacity: int
    booked_slots: int
    utilization_pct: float


class DoctorRatingSummary(BaseModel):
    doctor_id: int
    doctor_name: str
    specialty_name: str
    average_rating: float
    total_ratings: int
    completed_appointments: int


class AdminRatingDetail(BaseModel):
    id: int
    appointment_id: int
    appointment_date: datetime
    doctor_id: int
    doctor_name: str
    specialty_name: str
    patient_id: int
    patient_name: str
    patient_email: str
    score: int
    comment: str | None = None
    created_at: datetime


class AdminAnalyticsResponse(BaseModel):
    totals: AnalyticsTotals
    appointments_by_specialty: list[SpecialtyAppointmentStats]
    shift_utilization: list[SpecialtyShiftUtilization]
    doctor_ratings: list[DoctorRatingSummary]
    recent_ratings: list[AdminRatingDetail]
