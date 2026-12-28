import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.api.deps import require_roles
from app.models.user import UserRole
from app.models.doctor import Specialty
from app.schemas.triage import TriageRequest, TriageResponse
from app.ai.nlp import analyze_symptoms

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(require_roles([UserRole.PATIENT]))])


@router.post("/analyze", response_model=TriageResponse)
def run_symptom_triage(
    triage_in: TriageRequest,
    db: Session = Depends(get_db)
) -> dict:
    """
    Analyze English patient symptom text to recommend a medical specialty and estimate medical urgency.

    @param triage_in: Symptom description payload.
    @param db: Database session dependency.
    @return: Recommended specialty, urgency level, confidence scores, and advisory message.
    """
    specialties = db.query(Specialty).order_by(Specialty.name).all()
    if not specialties:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No medical specialties are configured in the database"
        )

    try:
        return analyze_symptoms(triage_in.symptoms, specialties)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc)
        ) from exc
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="NLP triage dependencies (torch, transformers, sentencepiece) are not installed on the server"
        ) from exc
    except Exception as exc:
        logger.exception("Failed to run symptom triage model")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to run symptom triage model. Please try again later."
        ) from exc
