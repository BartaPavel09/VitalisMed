from pydantic import BaseModel, ConfigDict, Field
from app.models.appointment import TriageUrgency


class TriageRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    symptoms: str = Field(
        ...,
        min_length=5,
        max_length=2000,
        description="Patient symptom description in English"
    )


class SpecialtyScore(BaseModel):
    specialty_id: int
    specialty_name: str
    confidence: float


class UrgencyScore(BaseModel):
    urgency: TriageUrgency
    confidence: float


class TriageResponse(BaseModel):
    recommended_specialty_id: int
    recommended_specialty_name: str
    specialty_confidence: float
    specialty_scores: list[SpecialtyScore]
    urgency: TriageUrgency
    urgency_confidence: float
    urgency_scores: list[UrgencyScore]
    advisory_message: str
    model_name: str
    inference_time_ms: float
