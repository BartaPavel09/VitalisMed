import re

UNIT_PATTERN = r"(?:mg|mcg|ug|g|ml|iu|tabs?|tablets?|caps?|capsules?|drops?)"
FREQ_UNIT_PATTERN = r"(?:hours?|hrs?|h|days?|d|weeks?|wks?|times?)"

NUMERIC_SUBSTITUTIONS = str.maketrans({
    "O": "0",
    "o": "0",
    "I": "1",
    "l": "1",
    "|": "1",
    "S": "5",
    "s": "5",
    "B": "8"
})


def _fix_numeric_token(match: re.Match) -> str:
    """
    Convert OCR-confused letters inside numeric dosage and schedule tokens back into digits.

    @param match: Regex match containing a numeric-like token and its trailing unit.
    @return: Normalized numeric value followed by its unit.
    """
    raw_num = match.group(1)
    unit = match.group(2)
    fixed_num = raw_num.translate(NUMERIC_SUBSTITUTIONS)
    return f"{fixed_num} {unit}"


def clean_ocr_text(raw_text: str) -> str:
    """
    Clean raw handwritten OCR output by fixing common character substitutions and broken spacing.

    @param raw_text: Unprocessed text returned by an OCR engine.
    @return: Normalized prescription text suitable for regex dosage parsing.
    """
    if not raw_text:
        return ""

    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[^\x20-\x7E\n]", " ", text)

    text = re.sub(r"\bm\s+g\b", "mg", text, flags=re.IGNORECASE)
    text = re.sub(r"\bm\s+c\s*g\b", "mcg", text, flags=re.IGNORECASE)
    text = re.sub(r"\bm\s+l\b", "ml", text, flags=re.IGNORECASE)
    text = re.sub(r"(\d)\s+(\d)\s*(?=" + UNIT_PATTERN + r"\b)", r"\1\2", text, flags=re.IGNORECASE)

    text = re.sub(
        r"\b((?=[0-9OoIl|SsB]*\d)[0-9OoIl|SsB]{1,5})\s*(" + UNIT_PATTERN + r")\b",
        _fix_numeric_token,
        text,
        flags=re.IGNORECASE
    )

    text = re.sub(
        r"\b((?=[0-9OoIl|SsB]*\d)[0-9OoIl|SsB]{1,3})\s*(" + FREQ_UNIT_PATTERN + r")\b",
        _fix_numeric_token,
        text,
        flags=re.IGNORECASE
    )

    text = re.sub(
        r"\b([0-9OoIl|Ss])\s*[xX×]\s*/?\s*(day|daily|d)\b",
        lambda m: f"{m.group(1).translate(NUMERIC_SUBSTITUTIONS)}x/day",
        text,
        flags=re.IGNORECASE
    )

    text = re.sub(
        r"\bq\s*([0-9OoIl|SsB]{1,2})\s*h\b",
        lambda m: f"q{m.group(1).translate(NUMERIC_SUBSTITUTIONS)}h",
        text,
        flags=re.IGNORECASE
    )

    text = re.sub(r"\bfor\s+([0-9OoIl|Ss]{1,2})\s*(days?|d|weeks?)\b",
                  lambda m: f"for {m.group(1).translate(NUMERIC_SUBSTITUTIONS)} {m.group(2)}",
                  text,
                  flags=re.IGNORECASE)

    cleaned_lines = []
    for line in text.split("\n"):
        collapsed = re.sub(r"[ \t]+", " ", line).strip()
        collapsed = re.sub(r"^[\-\*•\|]+\s*", "", collapsed)
        if collapsed:
            cleaned_lines.append(collapsed)

    return "\n".join(cleaned_lines)
