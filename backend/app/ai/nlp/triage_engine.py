import os
import threading
import time
from typing import Any
from app.core.config import settings
from app.models.appointment import TriageUrgency
from app.models.doctor import Specialty

os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

_pipeline_lock = threading.Lock()
_inference_lock = threading.Lock()
_zero_shot_pipeline: Any = None

URGENCY_HYPOTHESES: list[tuple[TriageUrgency, str]] = [
    (
        TriageUrgency.EMERGENCY,
        "a life-threatening medical emergency requiring immediate emergency room care such as chest pain, severe breathing difficulty, stroke signs, heavy bleeding, or loss of consciousness"
    ),
    (
        TriageUrgency.HIGH,
        "an urgent acute medical condition needing prompt same-day doctor evaluation such as high fever, severe pain, acute infection, or rapidly worsening symptoms"
    ),
    (
        TriageUrgency.MEDIUM,
        "a moderate non-urgent health concern suitable for a scheduled appointment within a few days"
    ),
    (
        TriageUrgency.LOW,
        "mild minor symptoms, self-limiting discomfort, or a routine check-up with low medical urgency"
    )
]

URGENCY_ADVISORIES: dict[TriageUrgency, str] = {
    TriageUrgency.EMERGENCY: (
        "These symptoms may indicate a medical emergency. Please call emergency services "
        "or go to the nearest emergency room immediately rather than waiting for an appointment."
    ),
    TriageUrgency.HIGH: (
        "Prompt medical evaluation is recommended. Please book the earliest available appointment "
        "or seek urgent care if symptoms worsen."
    ),
    TriageUrgency.MEDIUM: (
        "A standard appointment with the recommended specialty is appropriate for evaluating these symptoms."
    ),
    TriageUrgency.LOW: (
        "Symptoms appear low-urgency. You may schedule a routine appointment at your convenience."
    )
}


def _resolve_device() -> tuple[str, Any]:
    """
    Select the optimal PyTorch compute device and precision for CUDA, Apple Silicon MPS, or CPU.

    @return: Tuple containing device identifier and PyTorch dtype.
    """
    import torch

    if torch.cuda.is_available():
        return "cuda", torch.float16
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return "mps", torch.float16
    return "cpu", torch.float32


def _get_triage_pipeline() -> Any:
    """
    Lazily initialize and cache the pre-trained HuggingFace PyTorch zero-shot classification pipeline.

    @return: Cached HuggingFace zero-shot-classification pipeline instance.
    """
    global _zero_shot_pipeline
    if _zero_shot_pipeline is not None:
        return _zero_shot_pipeline

    with _pipeline_lock:
        if _zero_shot_pipeline is None:
            import torch
            from transformers import pipeline

            device, dtype = _resolve_device()
            try:
                _zero_shot_pipeline = pipeline(
                    "zero-shot-classification",
                    model=settings.NLP_TRIAGE_MODEL,
                    device=device,
                    dtype=dtype
                )
            except Exception:
                _zero_shot_pipeline = pipeline(
                    "zero-shot-classification",
                    model=settings.NLP_TRIAGE_MODEL,
                    device="cpu",
                    dtype=torch.float32
                )
    return _zero_shot_pipeline


GENERAL_MEDICINE_NLI_SUFFIX = (
    "routine check-ups, preventive exams, mild cold or flu, general fatigue, "
    "or non-specific symptoms not tied to a single specialized organ system"
)


def _build_specialty_hypothesis_label(spec: Specialty) -> str:
    """
    Build a concise, non-overlapping NLI label for a medical specialty.

    @param spec: Specialty ORM record from the database.
    @return: Formatted candidate label string for zero-shot classification.
    """
    if spec.name.strip().lower() in {"general medicine", "family medicine", "primary care"}:
        return f"{spec.name} ({GENERAL_MEDICINE_NLI_SUFFIX})"
    if spec.description:
        return f"{spec.name} ({spec.description})"
    return spec.name


def analyze_symptoms(symptoms_text: str, specialties: list[Specialty]) -> dict[str, Any]:
    """
    Classify patient symptoms in English into a medical specialty and medical urgency level.

    @param symptoms_text: Free-text symptom description provided by the patient.
    @param specialties: Active medical specialties loaded from the database.
    @return: Structured triage prediction with specialty ranking, urgency level, advisory, and latency.
    """
    import torch

    cleaned_text = symptoms_text.strip()
    if len(cleaned_text) < 5:
        raise ValueError("Please describe your symptoms in at least 5 non-whitespace characters.")

    classifier = _get_triage_pipeline()

    specialty_label_map: dict[str, Specialty] = {}
    specialty_candidates: list[str] = []
    for spec in specialties:
        label = _build_specialty_hypothesis_label(spec)
        if label in specialty_label_map:
            label = f"{label} [#{spec.id}]"
        specialty_label_map[label] = spec
        specialty_candidates.append(label)

    urgency_label_map: dict[str, TriageUrgency] = {
        desc: level for level, desc in URGENCY_HYPOTHESES
    }
    urgency_candidates = [desc for _, desc in URGENCY_HYPOTHESES]

    start_time = time.perf_counter()

    with _inference_lock, torch.inference_mode():
        specialty_result = classifier(
            cleaned_text,
            candidate_labels=specialty_candidates,
            hypothesis_template="The primary medical specialty specifically treating these symptoms is {}.",
            multi_label=True,
            batch_size=max(1, len(specialty_candidates))
        )

        urgency_result = classifier(
            cleaned_text,
            candidate_labels=urgency_candidates,
            hypothesis_template="Based on the described symptoms, this case represents {}.",
            multi_label=False,
            batch_size=len(urgency_candidates)
        )

    elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

    ranked_specialties = []
    for label, score in zip(specialty_result["labels"], specialty_result["scores"]):
        spec = specialty_label_map[label]
        ranked_specialties.append({
            "specialty_id": spec.id,
            "specialty_name": spec.name,
            "confidence": round(float(score), 4)
        })

    ranked_urgencies = []
    for label, score in zip(urgency_result["labels"], urgency_result["scores"]):
        ranked_urgencies.append({
            "urgency": urgency_label_map[label],
            "confidence": round(float(score), 4)
        })

    top_specialty = ranked_specialties[0]
    top_urgency = ranked_urgencies[0]

    return {
        "recommended_specialty_id": top_specialty["specialty_id"],
        "recommended_specialty_name": top_specialty["specialty_name"],
        "specialty_confidence": top_specialty["confidence"],
        "specialty_scores": ranked_specialties[:3],
        "urgency": top_urgency["urgency"],
        "urgency_confidence": top_urgency["confidence"],
        "urgency_scores": ranked_urgencies,
        "advisory_message": URGENCY_ADVISORIES[top_urgency["urgency"]],
        "model_name": settings.NLP_TRIAGE_MODEL,
        "inference_time_ms": elapsed_ms
    }
