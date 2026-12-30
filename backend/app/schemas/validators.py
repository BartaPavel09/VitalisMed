import re

PHONE_PATTERN = re.compile(r"^\+?[\d\s\-()]{7,22}$")

# Country dial code mapped to (country_name, national_number_regex, example_format)
COUNTRY_PHONE_RULES: dict[str, tuple[str, re.Pattern[str], str]] = {
    "+40": ("Romania", re.compile(r"^[237]\d{8}$"), "+40 721 123 456"),
    "+373": ("Moldova", re.compile(r"^[2-7]\d{7}$"), "+373 69 123 456"),
    "+359": ("Bulgaria", re.compile(r"^[2-9]\d{7,8}$"), "+359 88 123 4567"),
    "+36": ("Hungary", re.compile(r"^[1-9]\d{7,8}$"), "+36 20 123 4567"),
    "+49": ("Germany", re.compile(r"^[1-9]\d{6,11}$"), "+49 151 12345678"),
    "+33": ("France", re.compile(r"^[1-9]\d{8}$"), "+33 6 12 34 56 78"),
    "+39": ("Italy", re.compile(r"^[0-9]\d{8,10}$"), "+39 347 123 4567"),
    "+34": ("Spain", re.compile(r"^[6-9]\d{8}$"), "+34 612 345 678"),
    "+43": ("Austria", re.compile(r"^[1-9]\d{6,12}$"), "+43 664 1234567"),
    "+31": ("Netherlands", re.compile(r"^[1-9]\d{8}$"), "+31 6 12345678"),
    "+48": ("Poland", re.compile(r"^[1-9]\d{8}$"), "+48 512 345 678"),
    "+44": ("United Kingdom", re.compile(r"^[1-9]\d{9}$"), "+44 7700 900123"),
    "+1": ("United States / Canada", re.compile(r"^[2-9]\d{2}[2-9]\d{6}$"), "+1 415 555 2671")
}

SORTED_DIAL_CODES = sorted(COUNTRY_PHONE_RULES.keys(), key=len, reverse=True)


def validate_phone_number(value: str | None) -> str | None:
    """
    Validate and normalize an optional phone number against country-specific rules when a known prefix is provided.

    @param value: Raw phone number input.
    @return: Normalized phone number in E.164 format or None if empty.
    """
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not PHONE_PATTERN.match(cleaned):
        raise ValueError("Phone number may only contain digits, spaces, '+', '-', or parentheses")

    digits_only = re.sub(r"\D", "", cleaned)
    if cleaned.startswith("00"):
        e164_digits = digits_only[2:]
        normalized = f"+{e164_digits}"
    elif cleaned.startswith("+"):
        e164_digits = digits_only
        normalized = f"+{e164_digits}"
    else:
        e164_digits = digits_only
        normalized = digits_only

    if len(e164_digits) < 7 or len(e164_digits) > 15:
        raise ValueError("Phone number must contain between 7 and 15 digits")

    if normalized.startswith("+"):
        for dial_code in SORTED_DIAL_CODES:
            if normalized.startswith(dial_code):
                country_name, pattern, example = COUNTRY_PHONE_RULES[dial_code]
                national = normalized[len(dial_code):]
                if not pattern.match(national):
                    raise ValueError(
                        f"Invalid {country_name} ({dial_code}) phone number format (example: {example})"
                    )
                return normalized
        return normalized

    if re.match(r"^0[237]\d{8}$", normalized):
        return f"+40{normalized[1:]}"

    raise ValueError("Please include a valid country code (for example +40 721 123 456)")
