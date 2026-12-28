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
        value.replace("\\", "\\\\")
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
