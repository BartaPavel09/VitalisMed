# Test Accounts

This document lists the development accounts created by `backend/scripts/seed.py`. These credentials are strictly for local testing and academic evaluation and should not be used in production.

## Setup

Run the seed script from the repository root with your virtual environment activated:

```bash
python backend/scripts/seed.py
```

The script is idempotent, so running it multiple times does not create duplicate records.

## Administrator

| Name | Email | Password | Phone |
| --- | --- | --- | --- |
| VitalisMed Administrator | `admin@vitalismed.com` | `Admin123!` | `+40700000000` |

## Doctors

All seeded doctor accounts share the password `Doctor123!`. Each doctor is assigned to one specialty with recurring weekly shifts that follow the 12-hour rest rule.

| Name | Specialty | License | Email | Password | Weekly Shifts |
| --- | --- | --- | --- | --- | --- |
| Dr. Elena Popescu | General Medicine | `LIC-GM-1001` | `elena.popescu@vitalismed.com` | `Doctor123!` | Mon, Wed, Fri (08:00 - 16:00) |
| Dr. Andrei Ionescu | Cardiology | `LIC-CA-1002` | `andrei.ionescu@vitalismed.com` | `Doctor123!` | Mon, Tue, Thu (09:00 - 17:00) |
| Dr. Mihai Dumitrescu | Neurology | `LIC-NE-1003` | `mihai.dumitrescu@vitalismed.com` | `Doctor123!` | Tue, Wed, Fri (08:30 - 16:30) |
| Dr. Ioana Marin | Dermatology | `LIC-DE-1004` | `ioana.marin@vitalismed.com` | `Doctor123!` | Mon, Wed, Thu (10:00 - 18:00) |
| Dr. Ana Stan | Pediatrics | `LIC-PE-1005` | `ana.stan@vitalismed.com` | `Doctor123!` | Mon, Tue, Thu, Fri (08:00 - 14:00) |
| Dr. Vlad Gheorghe | Orthopedics | `LIC-OR-1006` | `vlad.gheorghe@vitalismed.com` | `Doctor123!` | Tue, Thu, Fri (09:00 - 17:00) |

## Patients

All seeded patient accounts share the password `Patient123!`.

| Name | Email | Password | Phone |
| --- | --- | --- | --- |
| Maria Radu | `maria.radu@example.com` | `Patient123!` | `+40744200201` |
| Alexandru Matei | `alex.matei@example.com` | `Patient123!` | `+40744200202` |
| Diana Florea | `diana.florea@example.com` | `Patient123!` | `+40744200203` |
| David Moldovan | `david.moldovan@example.com` | `Patient123!` | `+40744200204` |
| Sofia Rusu | `sofia.rusu@example.com` | `Patient123!` | `+40744200205` |

## Seeded Vacation Requests

Dates are calculated relative to the day the seed script is executed.

| Doctor | Period | Status | Reason |
| --- | --- | --- | --- |
| Dr. Elena Popescu | +14 to +18 days | `pending` | Annual rest vacation request |
| Dr. Andrei Ionescu | +21 to +23 days | `pending` | Medical conference attendance |
| Dr. Ioana Marin | +10 to +12 days | `approved` | Scheduled family vacation |
