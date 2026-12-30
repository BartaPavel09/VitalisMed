import re
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, field_validator

TIME_HHMM_PATTERN = re.compile(r"^([01]?\d|2[0-3]):([0-5]\d)$")


class MedicationItem(BaseModel):
    medication_name: str = Field(..., min_length=1, max_length=200)
    dosage: str = Field(default="", max_length=100)
    frequency_per_day: int = Field(default=1, ge=1, le=6)
    duration_days: int = Field(default=7, ge=1, le=180)
    times: list[str] = Field(default_factory=lambda: ["08:00"])
    notes: str | None = None

    @field_validator("times")
    @classmethod
    def validate_times(cls, values: list[str]) -> list[str]:
        if not values:
            return ["08:00"]
        normalized: list[str] = []
        for raw in values:
            cleaned = str(raw).strip()
            match = TIME_HHMM_PATTERN.match(cleaned)
            if not match:
                raise ValueError(
                    f"Invalid medication time '{cleaned}'. Expected HH:MM in 24-hour format (00:00–23:59)."
                )
            normalized.append(f"{int(match.group(1)):02d}:{int(match.group(2)):02d}")
        return normalized


class OcrEngineResult(BaseModel):
    engine: str
    available: bool
    error: str | None = None
    raw_text: str = ""
    cleaned_text: str = ""
    latency_ms: float = 0.0
    parsed_diagnosis: str | None = None
    parsed_medications: list[MedicationItem] = Field(default_factory=list)


class OcrScanResponse(BaseModel):
    selected_engine: str
    results: list[OcrEngineResult]
    watermarked_preview_base64: str


class PrescriptionResponse(BaseModel):
    id: int
    appointment_id: int
    diagnosis: str | None = None
    medication_instructions: str | None = None
    ocr_engine_used: str | None = None
    ocr_raw_text: str | None = None
    medication_schedule: list[MedicationItem] = Field(default_factory=list)
    has_watermarked_image: bool = False
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
