import logging
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from app.core.config import settings

logger = logging.getLogger(__name__)


def _escape_ics_text(value: str) -> str:
    """
    Escape special characters according to RFC 5545 iCalendar text rules.

    @param value: Raw text string.
    @return: Escaped iCalendar text string.
    """
    return (
        value.replace("\r\n", "\n")
        .replace("\r", "\n")
        .replace("\\", "\\\\")
        .replace(";", "\\;")
        .replace(",", "\\,")
        .replace("\n", "\\n")
    )


def generate_appointment_ics(
    appointment_id: int,
    doctor_name: str,
    specialty_name: str,
    patient_name: str,
    appointment_date: datetime,
    symptoms: str | None = None,
    duration_minutes: int = 30
) -> str:
    """
    Generate an RFC 5545 iCalendar (.ics) event payload with a 24h and 1h appointment reminder.

    @param appointment_id: Unique appointment identifier.
    @param doctor_name: Full name of the assigned doctor.
    @param specialty_name: Medical specialty name.
    @param patient_name: Full name of the patient.
    @param appointment_date: Scheduled appointment date and time.
    @param symptoms: Optional reported symptoms or appointment reason.
    @param duration_minutes: Appointment slot duration in minutes.
    @return: Valid .ics file content string.
    """
    start_dt = appointment_date
    if start_dt.tzinfo is None:
        start_dt = start_dt.replace(tzinfo=timezone.utc)
    else:
        start_dt = start_dt.astimezone(timezone.utc)

    end_dt = start_dt + timedelta(minutes=duration_minutes)
    stamp_dt = datetime.now(timezone.utc)

    dt_fmt = "%Y%m%dT%H%M%SZ"
    summary = _escape_ics_text(f"VitalisMed Appointment: {doctor_name} ({specialty_name})")
    desc_lines = [
        f"Patient: {patient_name}",
        f"Doctor: {doctor_name}",
        f"Specialty: {specialty_name}"
    ]
    if symptoms:
        desc_lines.append(f"Reason: {symptoms}")
    description = _escape_ics_text("\n".join(desc_lines))

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//VitalisMed//Clinic Appointment Scheduler//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:vitalismed-appointment-{appointment_id}@vitalismed.local",
        f"DTSTAMP:{stamp_dt.strftime(dt_fmt)}",
        f"DTSTART:{start_dt.strftime(dt_fmt)}",
        f"DTEND:{end_dt.strftime(dt_fmt)}",
        f"SUMMARY:{summary}",
        f"DESCRIPTION:{description}",
        "STATUS:CONFIRMED",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Reminder: VitalisMed appointment in 24 hours",
        "TRIGGER:-PT24H",
        "END:VALARM",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Reminder: VitalisMed appointment in 1 hour",
        "TRIGGER:-PT1H",
        "END:VALARM",
        "END:VEVENT",
        "END:VCALENDAR"
    ]
    return "\r\n".join(lines) + "\r\n"


def send_appointment_reminder_email(
    recipient_email: str,
    recipient_name: str,
    doctor_name: str,
    specialty_name: str,
    appointment_date: datetime,
    event_label: str = "Scheduled"
) -> None:
    """
    Send an appointment confirmation/reminder email via SMTP when configured, or log in development mode.

    @param recipient_email: Destination email address.
    @param recipient_name: Recipient display name.
    @param doctor_name: Assigned doctor full name.
    @param specialty_name: Medical specialty name.
    @param appointment_date: Scheduled appointment timestamp.
    @param event_label: Lifecycle label such as Scheduled or Confirmed.
    @return: None
    """
    formatted_dt = appointment_date.strftime("%Y-%m-%d %H:%M")
    subject = f"VitalisMed Appointment {event_label}: {doctor_name} ({formatted_dt})"
    body = (
        f"Hello {recipient_name},\n\n"
        f"Your medical appointment has been {event_label.lower()}.\n"
        f"Doctor: {doctor_name}\n"
        f"Specialty: {specialty_name}\n"
        f"Date & Time: {formatted_dt}\n\n"
        f"Reminder: Cancellations are only permitted at least 24 hours in advance.\n\n"
        f"VitalisMed Clinic"
    )

    if not settings.SMTP_HOST:
        logger.info("Appointment reminder (SMTP disabled) -> %s | %s", recipient_email, subject)
        return

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = recipient_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=5) as server:
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    except Exception as exc:
        logger.warning("Failed to send appointment reminder email to %s: %s", recipient_email, exc)


def generate_medication_ics(
    prescription_id: int,
    doctor_name: str,
    patient_name: str,
    medications: list[dict],
    start_date: datetime | None = None
) -> str:
    """
    Generate an RFC 5545 iCalendar (.ics) schedule containing recurring medication reminders.

    @param prescription_id: Unique prescription identifier.
    @param doctor_name: Prescribing doctor full name.
    @param patient_name: Patient full name.
    @param medications: Structured list of parsed medication schedule entries.
    @param start_date: Optional treatment start date (defaults to current UTC date).
    @return: Valid .ics file content string with recurring daily alarms.
    """
    base_date = (start_date or datetime.now(timezone.utc)).date()
    stamp_dt = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//VitalisMed//Medication Reminder Schedule//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH"
    ]

    for med_idx, med in enumerate(medications):
        med_name = str(med.get("medication_name") or "Prescribed Medication").strip()
        dosage = str(med.get("dosage") or "").strip()
        duration_days = max(1, int(med.get("duration_days") or 7))
        times = med.get("times") or ["08:00"]
        notes = str(med.get("notes") or "").strip()

        summary_text = f"Take {med_name} ({dosage})" if dosage else f"Take {med_name}"
        desc_parts = [
            f"Patient: {patient_name}",
            f"Prescribed by: {doctor_name}",
            f"Medication: {med_name}"
        ]
        if dosage:
            desc_parts.append(f"Dosage: {dosage}")
        if notes:
            desc_parts.append(f"Instructions: {notes}")
        desc_parts.append("Reference reminder generated from VitalisMed prescription.")

        summary = _escape_ics_text(summary_text)
        description = _escape_ics_text("\n".join(desc_parts))

        for time_idx, time_str in enumerate(times):
            try:
                hour_str, minute_str = str(time_str).strip().split(":")[:2]
                hour, minute = int(hour_str), int(minute_str)
                if not (0 <= hour <= 23 and 0 <= minute <= 59):
                    raise ValueError("Time out of range")
            except (ValueError, IndexError):
                hour, minute = 8, 0

            event_start = datetime(base_date.year, base_date.month, base_date.day, hour, minute, 0)
            event_end = event_start + timedelta(minutes=15)

            lines.extend([
                "BEGIN:VEVENT",
                f"UID:vitalismed-med-{prescription_id}-{med_idx}-{time_idx}@vitalismed.local",
                f"DTSTAMP:{stamp_dt}",
                f"DTSTART:{event_start.strftime('%Y%m%dT%H%M%S')}",
                f"DTEND:{event_end.strftime('%Y%m%dT%H%M%S')}",
                f"RRULE:FREQ=DAILY;COUNT={duration_days}",
                f"SUMMARY:{summary}",
                f"DESCRIPTION:{description}",
                "STATUS:CONFIRMED",
                "BEGIN:VALARM",
                "ACTION:DISPLAY",
                f"DESCRIPTION:Medication reminder: {summary}",
                "TRIGGER:-PT10M",
                "END:VALARM",
                "END:VEVENT"
            ])

    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def send_medication_reminder_email(
    recipient_email: str,
    recipient_name: str,
    doctor_name: str,
    diagnosis: str | None,
    medications: list[dict]
) -> None:
    """
    Send a medication schedule summary email via SMTP when configured, or log in development mode.

    @param recipient_email: Destination patient email address.
    @param recipient_name: Patient display name.
    @param doctor_name: Prescribing doctor full name.
    @param diagnosis: Optional diagnosis text.
    @param medications: Parsed and verified medication schedule items.
    @return: None
    """
    if not medications:
        return

    schedule_lines = []
    for med in medications:
        name = med.get("medication_name", "Medication")
        dosage = med.get("dosage", "")
        duration = med.get("duration_days", 7)
        times = ", ".join(med.get("times") or ["08:00"])
        schedule_lines.append(f"- {name} {dosage}: daily at {times} for {duration} days")

    subject = f"VitalisMed Medication Reminders from {doctor_name}"
    body = (
        f"Hello {recipient_name},\n\n"
        f"Your digital prescription from {doctor_name} has been saved.\n"
        f"{f'Diagnosis: {diagnosis}' + chr(10) if diagnosis else ''}"
        f"\nMedication Schedule:\n"
        + "\n".join(schedule_lines)
        + "\n\nYou can view the watermarked reference copy and download calendar (.ics) reminders from your VitalisMed dashboard.\n"
        "Notice: Digital copies are for reference only and are not valid for dispensing medication at pharmacies.\n\n"
        "VitalisMed Clinic"
    )

    if not settings.SMTP_HOST:
        logger.info("Medication reminder (SMTP disabled) -> %s | %s", recipient_email, subject)
        return

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = recipient_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=5) as server:
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    except Exception as exc:
        logger.warning("Failed to send medication reminder email to %s: %s", recipient_email, exc)
