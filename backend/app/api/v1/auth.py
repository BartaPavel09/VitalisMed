import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token
from app.api.deps import get_current_user
from app.models.user import User, UserRole
from app.models.appointment import Appointment, AppointmentStatus
from app.schemas.auth import LoginRequest, Token
from app.schemas.user import AccountDeleteRequest, UserCreate, UserUpdate, UserResponse

router = APIRouter()


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserCreate, db: Session = Depends(get_db)) -> User:
    """
    Register a new patient in the system.

    @param user_in: User registration payload containing email, password, and profile fields.
    @param db: Database session dependency.
    @return: Newly created User instance.
    """
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists"
        )

    user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        full_name=user_in.full_name,
        phone_number=user_in.phone_number,
        role=UserRole.PATIENT,
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(login_data: LoginRequest, db: Session = Depends(get_db)) -> Token:
    """
    Authenticate user credentials and issue a JWT.

    @param login_data: Credentials containing email and plain text password.
    @param db: Database session dependency.
    @return: Token schema containing the access token, role, and user identifier.
    """
    user = db.query(User).filter(User.email == login_data.email).first()
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated"
        )

    access_token = create_access_token(subject=user.id, role=user.role.value)
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role.value,
        user_id=user.id
    )


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)) -> User:
    """
    Retrieve the authenticated user profile details.

    @param current_user: Authenticated user retrieved via JWT dependency.
    @return: Current User instance.
    """
    return current_user


@router.put("/me", response_model=UserResponse)
def update_current_user_profile(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> User:
    """
    Update the authenticated user's profile details.

    @param user_update: Profile fields to update.
    @param current_user: Authenticated user retrieved via JWT dependency.
    @param db: Database session dependency.
    @return: Updated User instance.
    """
    if user_update.full_name is not None:
        trimmed_name = user_update.full_name.strip()
        if trimmed_name:
            setattr(current_user, "full_name", trimmed_name)

    if user_update.phone_number is not None or "phone_number" in user_update.model_fields_set:
        setattr(current_user, "phone_number", user_update.phone_number)

    db.commit()
    db.refresh(current_user)
    return current_user


@router.delete("/me", response_model=dict)
def delete_own_account(
    payload: AccountDeleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> dict:
    """
    Soft-delete and anonymize an authenticated patient account while preserving medical analytics integrity.

    @param payload: Confirmation payload containing the patient's current password.
    @param current_user: Authenticated patient user.
    @param db: Database session dependency.
    @return: Confirmation message dictionary.
    """
    if current_user.role != UserRole.PATIENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only patient accounts can be self-deleted"
        )

    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect password. Account deletion cancelled."
        )

    now = datetime.now(timezone.utc)
    future_appts = db.query(Appointment).filter(
        Appointment.patient_id == current_user.id,
        Appointment.status == AppointmentStatus.SCHEDULED,
        Appointment.appointment_date > now
    ).all()
    for appt in future_appts:
        setattr(appt, "status", AppointmentStatus.CANCELLED)

    anonymized_email = f"deleted_patient_{current_user.id}_{uuid.uuid4().hex[:8]}@anonymized.local"
    setattr(current_user, "full_name", "Deleted Patient")
    setattr(current_user, "email", anonymized_email)
    setattr(current_user, "phone_number", None)
    setattr(current_user, "hashed_password", hash_password(uuid.uuid4().hex))
    setattr(current_user, "is_active", False)

    db.commit()
    return {"message": "Account anonymized and deactivated successfully"}
