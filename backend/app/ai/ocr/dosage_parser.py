import re
from typing import Any

DEFAULT_TIMES_BY_FREQUENCY: dict[int, list[str]] = {
    1: ["08:00"],
    2: ["08:00", "20:00"],
    3: ["08:00", "14:00", "20:00"],
    4: ["06:00", "12:00", "18:00", "23:00"]
}

DIAGNOSIS_PATTERN = re.compile(
    r"^(?:diagnosis|dx|assessment|condition)\s*[:\-]\s*(.+)$",
    flags=re.IGNORECASE
)

DOSAGE_PATTERN = re.compile(
    r"\b(\d+(?:\.\d+)?\s*(?:mg|mcg|ug|g|ml|iu|tablets?|tabs?|capsules?|caps?|drops?))\b",
    flags=re.IGNORECASE
)

DURATION_DAYS_PATTERN = re.compile(
    r"\b(?:for\s+|x\s*)?(\d{1,2})\s*(?:days?|d)\b",
    flags=re.IGNORECASE
)

DURATION_WEEKS_PATTERN = re.compile(
    r"\b(?:for\s+)?(\d{1,2})\s*(?:weeks?|wks?)\b",
    flags=re.IGNORECASE
)

EVERY_N_HOURS_PATTERN = re.compile(
    r"\b(?:every\s+|q\s*)(\d{1,2})\s*(?:hours?|hrs?|h)\b",
    flags=re.IGNORECASE
)

TIMES_PER_DAY_PATTERN = re.compile(
    r"\b(\d)\s*(?:x\s*/?\s*(?:day|daily|d)|times?\s*(?:a\s*|per\s*)?(?:day|daily))\b",
    flags=re.IGNORECASE
)


def _extract_frequency(line: str) -> int:
    """
    Infer daily administration frequency from a prescription text line.

    @param line: Cleaned prescription line.
    @return: Number of daily doses between 1 and 4.
    """
    lower = line.lower()

    match_times = TIMES_PER_DAY_PATTERN.search(line)
    if match_times:
        return max(1, min(4, int(match_times.group(1))))

    match_hours = EVERY_N_HOURS_PATTERN.search(line)
    if match_hours:
        hours = int(match_hours.group(1))
        if hours > 0:
            return max(1, min(4, round(24 / hours)))

    if re.search(r"\b(qid|four times|4 times)\b", lower):
        return 4
    if re.search(r"\b(tid|three times|3 times|thrice)\b", lower):
        return 3
    if re.search(r"\b(bid|twice|2 times|morning and evening)\b", lower):
        return 2
    if re.search(r"\b(od|qd|once daily|once a day|at bedtime|qhs)\b", lower):
        return 1

    return 1


def _extract_duration_days(line: str) -> int:
    """
    Extract treatment duration in days from a prescription line.

    @param line: Cleaned prescription line.
    @return: Duration in days (defaults to 7 days when unspecified).
    """
    week_match = DURATION_WEEKS_PATTERN.search(line)
    if week_match:
        return max(1, min(90, int(week_match.group(1)) * 7))

    day_match = DURATION_DAYS_PATTERN.search(line)
    if day_match:
        return max(1, min(90, int(day_match.group(1))))

    return 7


def _extract_medication_name(line: str, dosage_start: int) -> str:
    """
    Extract the medication name preceding a matched dosage expression.

    @param line: Cleaned prescription line.
    @param dosage_start: Start index of the dosage regex match.
    @return: Normalized medication name string.
    """
    prefix = line[:dosage_start].strip(" :-,.;()/")
    prefix = re.sub(r"^(?:rx|rp|med|medication|drug|take)\s*[:\-]?\s*", "", prefix, flags=re.IGNORECASE)
    prefix = re.sub(r"^\d+[\.\)]\s*", "", prefix)
    words = prefix.split()
    if not words:
        return "Prescribed Medication"
    return " ".join(words[-3:])


def parse_prescription_text(cleaned_text: str) -> dict[str, Any]:
    """
    Parse cleaned OCR prescription text into diagnosis, instructions, and structured medication schedules.

    @param cleaned_text: Cleaned prescription text produced by the OCR text cleaner.
    @return: Dictionary with diagnosis, medication_instructions, and structured medications list.
    """
    if not cleaned_text:
        return {
            "diagnosis": None,
            "medication_instructions": "",
            "medications": []
        }

    diagnosis: str | None = None
    medications: list[dict[str, Any]] = []
    lines = [line.strip() for line in cleaned_text.split("\n") if line.strip()]

    for line in lines:
        diag_match = DIAGNOSIS_PATTERN.match(line)
        if diag_match and diagnosis is None:
            diagnosis = diag_match.group(1).strip()
            continue

        dosage_match = DOSAGE_PATTERN.search(line)
        if dosage_match:
            dosage = re.sub(r"\s+", " ", dosage_match.group(1)).strip()
            medication_name = _extract_medication_name(line, dosage_match.start())
            frequency = _extract_frequency(line)
            duration_days = _extract_duration_days(line)
            times = DEFAULT_TIMES_BY_FREQUENCY.get(frequency, ["08:00"])

            medications.append({
                "medication_name": medication_name,
                "dosage": dosage,
                "frequency_per_day": frequency,
                "duration_days": duration_days,
                "times": times,
                "notes": line
            })

    return {
        "diagnosis": diagnosis,
        "medication_instructions": cleaned_text,
        "medications": medications
    }
