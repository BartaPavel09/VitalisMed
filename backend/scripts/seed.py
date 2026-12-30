import sys
from datetime import date, time, timedelta
from pathlib import Path

backend_path = Path(__file__).resolve().parent.parent
sys.path.append(str(backend_path))

from sqlalchemy.orm import Session
import app.models  # noqa: F401 - register all ORM models on Base.metadata
from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.doctor import Doctor, Specialty
from app.models.shift import DayOfWeek, DoctorShift, VacationRequest, VacationStatus

INITIAL_SPECIALTIES = [
    {
        "name": "General Medicine",
        "description": "Primary healthcare, diagnosis of common acute and chronic illnesses."
    },
    {
        "name": "Cardiology",
        "description": "Comprehensive diagnosis, prevention, and treatment of heart and cardiovascular diseases."
    },
    {
        "name": "Neurology",
        "description": "Specialized medical evaluation and care for disorders of the brain and nervous system."
    },
    {
        "name": "Dermatology",
        "description": "Expert diagnosis and treatment of conditions affecting the skin, hair, and nails."
    },
    {
        "name": "Pediatrics",
        "description": "Dedicated and preventative medical care for children."
    },
    {
        "name": "Orthopedics",
        "description": "Care and treatment of injuries and diseases affecting bones, joints, and ligaments."
    }
]

INITIAL_DOCTORS = [
    {
        "email": "elena.popescu@vitalismed.com",
        "full_name": "Dr. Elena Popescu",
        "phone_number": "+40721100101",
        "specialty": "General Medicine",
        "license_number": "LIC-GM-1001",
        "bio": "General medicine doctor focused on preventive check-ups and chronic condition management.",
        "shifts": [
            (DayOfWeek.MONDAY, time(8, 0), time(16, 0)),
            (DayOfWeek.WEDNESDAY, time(8, 0), time(16, 0)),
            (DayOfWeek.FRIDAY, time(8, 0), time(16, 0))
        ]
    },
    {
        "email": "andrei.ionescu@vitalismed.com",
        "full_name": "Dr. Andrei Ionescu",
        "phone_number": "+40721100102",
        "specialty": "Cardiology",
        "license_number": "LIC-CA-1002",
        "bio": "Cardiology doctor with experience in hypertension, arrhythmias, and preventive heart care.",
        "shifts": [
            (DayOfWeek.MONDAY, time(9, 0), time(17, 0)),
            (DayOfWeek.TUESDAY, time(9, 0), time(17, 0)),
            (DayOfWeek.THURSDAY, time(9, 0), time(17, 0))
        ]
    },
    {
        "email": "mihai.dumitrescu@vitalismed.com",
        "full_name": "Dr. Mihai Dumitrescu",
        "phone_number": "+40721100103",
        "specialty": "Neurology",
        "license_number": "LIC-NE-1003",
        "bio": "Neurology doctor treating migraines, peripheral nerve disorders, and balance issues.",
        "shifts": [
            (DayOfWeek.TUESDAY, time(8, 30), time(16, 30)),
            (DayOfWeek.WEDNESDAY, time(8, 30), time(16, 30)),
            (DayOfWeek.FRIDAY, time(8, 30), time(16, 30))
        ]
    },
    {
        "email": "ioana.marin@vitalismed.com",
        "full_name": "Dr. Ioana Marin",
        "phone_number": "+40721100104",
        "specialty": "Dermatology",
        "license_number": "LIC-DE-1004",
        "bio": "Dermatology doctor handling skin rashes, allergic reactions, and chronic skin conditions.",
        "shifts": [
            (DayOfWeek.MONDAY, time(10, 0), time(18, 0)),
            (DayOfWeek.WEDNESDAY, time(10, 0), time(18, 0)),
            (DayOfWeek.THURSDAY, time(10, 0), time(18, 0))
        ]
    },
    {
        "email": "ana.stan@vitalismed.com",
        "full_name": "Dr. Ana Stan",
        "phone_number": "+40721100105",
        "specialty": "Pediatrics",
        "license_number": "LIC-PE-1005",
        "bio": "Pediatrics doctor providing routine child evaluations and acute respiratory care.",
        "shifts": [
            (DayOfWeek.MONDAY, time(8, 0), time(14, 0)),
            (DayOfWeek.TUESDAY, time(8, 0), time(14, 0)),
            (DayOfWeek.THURSDAY, time(8, 0), time(14, 0)),
            (DayOfWeek.FRIDAY, time(8, 0), time(14, 0))
        ]
    },
    {
        "email": "vlad.gheorghe@vitalismed.com",
        "full_name": "Dr. Vlad Gheorghe",
        "phone_number": "+40721100106",
        "specialty": "Orthopedics",
        "license_number": "LIC-OR-1006",
        "bio": "Orthopedics doctor focusing on joint injuries, fractures, and musculoskeletal recovery.",
        "shifts": [
            (DayOfWeek.TUESDAY, time(9, 0), time(17, 0)),
            (DayOfWeek.THURSDAY, time(9, 0), time(17, 0)),
            (DayOfWeek.FRIDAY, time(9, 0), time(17, 0))
        ]
    }
]

INITIAL_PATIENTS = [
    {
        "email": "maria.radu@example.com",
        "full_name": "Maria Radu",
        "phone_number": "+40744200201"
    },
    {
        "email": "alex.matei@example.com",
        "full_name": "Alexandru Matei",
        "phone_number": "+40744200202"
    },
    {
        "email": "diana.florea@example.com",
        "full_name": "Diana Florea",
        "phone_number": "+40744200203"
    },
    {
        "email": "david.moldovan@example.com",
        "full_name": "David Moldovan",
        "phone_number": "+40744200204"
    },
    {
        "email": "sofia.rusu@example.com",
        "full_name": "Sofia Rusu",
        "phone_number": "+40744200205"
    }
]


def seed_admin_user(db: Session) -> None:
    """
    Ensure a default administrator account exists in the database.

    @param db: Database session instance.
    @return: None
    """
    admin_email = "admin@vitalismed.com"
    existing_admin = db.query(User).filter(User.email == admin_email).first()
    if not existing_admin:
        admin_user = User(
            email=admin_email,
            hashed_password=hash_password("Admin123!"),
            full_name="VitalisMed Administrator",
            phone_number="+40700000000",
            role=UserRole.ADMIN,
            is_active=True
        )
        db.add(admin_user)
        db.commit()


def seed_specialties(db: Session) -> dict[str, Specialty]:
    """
    Ensure core medical specialties exist in the database.

    @param db: Database session instance.
    @return: Mapping from specialty name to Specialty ORM instance.
    """
    specialty_map: dict[str, Specialty] = {}
    for item in INITIAL_SPECIALTIES:
        existing = db.query(Specialty).filter(Specialty.name == item["name"]).first()
        if not existing:
            existing = Specialty(
                name=item["name"],
                description=item["description"]
            )
            db.add(existing)
            db.flush()
        specialty_map[item["name"]] = existing
    db.commit()
    return specialty_map


def seed_doctors(db: Session, specialty_map: dict[str, Specialty]) -> dict[str, Doctor]:
    """
    Ensure sample doctors and their weekly shifts exist in the database.

    @param db: Database session instance.
    @param specialty_map: Mapping of specialty names to Specialty ORM objects.
    @return: Mapping from doctor email to Doctor ORM instance.
    """
    doctor_map: dict[str, Doctor] = {}
    hashed = hash_password("Doctor123!")

    for item in INITIAL_DOCTORS:
        user = db.query(User).filter(User.email == item["email"]).first()
        if not user:
            user = User(
                email=item["email"],
                hashed_password=hashed,
                full_name=item["full_name"],
                phone_number=item["phone_number"],
                role=UserRole.DOCTOR,
                is_active=True
            )
            db.add(user)
            db.flush()

        doctor = db.query(Doctor).filter(Doctor.user_id == user.id).first()
        if not doctor:
            specialty = specialty_map.get(item["specialty"])
            doctor = Doctor(
                user_id=user.id,
                specialty_id=specialty.id if specialty else None,
                license_number=item["license_number"],
                bio=item["bio"]
            )
            db.add(doctor)
            db.flush()

        existing_shifts = db.query(DoctorShift).filter(DoctorShift.doctor_id == doctor.id).count()
        if existing_shifts == 0:
            for day_of_week, start_time, end_time in item["shifts"]:
                db.add(
                    DoctorShift(
                        doctor_id=doctor.id,
                        day_of_week=day_of_week,
                        start_time=start_time,
                        end_time=end_time
                    )
                )

        doctor_map[item["email"]] = doctor

    db.commit()
    return doctor_map


def seed_patients(db: Session) -> None:
    """
    Ensure sample patient accounts exist in the database.

    @param db: Database session instance.
    @return: None
    """
    hashed = hash_password("Patient123!")
    for item in INITIAL_PATIENTS:
        existing = db.query(User).filter(User.email == item["email"]).first()
        if not existing:
            db.add(
                User(
                    email=item["email"],
                    hashed_password=hashed,
                    full_name=item["full_name"],
                    phone_number=item["phone_number"],
                    role=UserRole.PATIENT,
                    is_active=True
                )
            )
    db.commit()


def seed_vacation_requests(db: Session, doctor_map: dict[str, Doctor]) -> None:
    """
    Ensure sample pending and approved vacation requests exist for testing.

    @param db: Database session instance.
    @param doctor_map: Mapping of doctor emails to Doctor ORM objects.
    @return: None
    """
    today = date.today()
    sample_vacations = [
        (
            "elena.popescu@vitalismed.com",
            today + timedelta(days=14),
            today + timedelta(days=18),
            VacationStatus.PENDING,
            "Annual rest vacation request"
        ),
        (
            "andrei.ionescu@vitalismed.com",
            today + timedelta(days=21),
            today + timedelta(days=23),
            VacationStatus.PENDING,
            "Medical conference attendance"
        ),
        (
            "ioana.marin@vitalismed.com",
            today + timedelta(days=10),
            today + timedelta(days=12),
            VacationStatus.APPROVED,
            "Scheduled family vacation"
        )
    ]

    for email, start_date, end_date, req_status, reason in sample_vacations:
        doctor = doctor_map.get(email)
        if not doctor:
            continue
        existing_count = db.query(VacationRequest).filter(
            VacationRequest.doctor_id == doctor.id
        ).count()
        if existing_count == 0:
            db.add(
                VacationRequest(
                    doctor_id=doctor.id,
                    start_date=start_date,
                    end_date=end_date,
                    status=req_status,
                    reason=reason
                )
            )
    db.commit()


def main() -> None:
    """
    Ensure database tables exist and execute all database seeding routines sequentially.

    @return: None
    """
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_admin_user(db)
        specialty_map = seed_specialties(db)
        doctor_map = seed_doctors(db, specialty_map)
        seed_patients(db)
        seed_vacation_requests(db, doctor_map)
    finally:
        db.close()


if __name__ == "__main__":
    main()
