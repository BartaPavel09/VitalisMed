# VitalisMed

VitalisMed is a web application for medical clinic management built as a bachelor thesis project at the West University of Timisoara (Faculty of Computer Science). It combines role-based appointment scheduling with two AI modules: English symptom triage (using a pre-trained PyTorch/Transformers model) and handwritten prescription digitization (comparing Tesseract, EasyOCR, and PaddleOCR).

## What the application does

The system has three roles: **Patient**, **Doctor**, and **Administrator**. Every user can register (for patients), log in with JWT authentication, and edit their profile.

### Patient
- **Profile management:** Register an account, update personal details (name and phone number), or delete their own account.
- **AI symptom triage:** Describe symptoms in English before booking. The backend runs `MoritzLaurer/ModernBERT-large-zeroshot-v2.0` to recommend a medical specialty from the database and estimate urgency (`low`, `medium`, `high`, or `emergency`), then pre-fills the appointment form.
- **Appointments:** Book 30 minute slots within a doctor's active shift hours (automatically confirmed as `scheduled`). Occupied slots are hidden so neither doctors nor patients can be double-booked. Patients can cancel a scheduled appointment up to 24 hours in advance.
- **Prescriptions and reminders:** View saved prescriptions (including the watermarked scan copy and parsed medication schedule) and download `.ics` calendar reminders for both appointments and daily medication schedules.
- **Ratings:** Rate completed appointments from 1 to 5 stars with an optional comment.

### Doctor
- **Dashboard:** View upcoming appointments, assigned weekly shifts, vacation requests, and personal average rating.
- **Appointments:** Cancel scheduled appointments at least 24 hours in advance, mark appointments as completed (with or without a prescription), and export `.ics` calendar reminders.
- **Prescription digitization (OCR):** Upload a scan of a handwritten prescription inside an appointment, run either a single OCR engine (`tesseract`, `easyocr`, or `paddleocr`) or all three side by side, toggle OpenCV preprocessing, inspect the cleaned text and parsed medication schedule, edit any fields if needed, and save the prescription.
- **Watermarking and reminders:** Only the diagonally watermarked copy (`FOR REFERENCE ONLY - NOT VALID FOR PHARMACY`) is stored on disk, because Romanian pharmacies require the signed physical paper prescription. Saving a verified medication schedule triggers email and `.ics` medication reminders.
- **Vacation requests:** Submit vacation requests for administrator review.

### Administrator
- **Doctors:** Register, edit, activate, or deactivate doctor accounts (with medical license number, specialty, phone validation, and bio).
- **Specialties:** Create, view, and remove medical specialties (a specialty cannot be deleted while doctors are assigned to it).
- **Shifts:** Assign and delete recurring weekly shifts using 30 minute intervals. The backend enforces labor rest rules (at least 12 consecutive hours of rest after shifts under 12 hours, and at least 24 consecutive hours after shifts of 12 hours or more).
- **Vacation requests:** Approve or reject vacation requests submitted by doctors.
- **Patients:** View and manage patient accounts.
- **Analytics:** View charts for appointments per specialty, shift utilization, and doctor ratings.

## AI and Document Processing Modules

### 1. NLP Symptom Triage (`backend/app/ai/nlp/`)
- Uses `MoritzLaurer/ModernBERT-large-zeroshot-v2.0` through Hugging Face `transformers` and PyTorch (no custom training required).
- Supports CUDA, Apple Silicon MPS (`float16`), and CPU fallback automatically.
- Scores patient symptoms directly against the specialties stored in PostgreSQL, so newly added specialties work immediately and the model cannot invent nonexistent ones.
- Returns top 3 specialty scores, all 4 urgency scores (`low`, `medium`, `high`, `emergency`), an advisory message, and inference latency in milliseconds.

### 2. Prescription OCR Pipeline (`backend/app/ai/ocr/`)
- **Preprocessing (`preprocessor.py`):** Optional OpenCV pipeline (upscaling, deskewing, denoising, CLAHE contrast enhancement, and adaptive Gaussian thresholding).
- **OCR engines (`engines.py`):** Unified interface for **Tesseract**, **EasyOCR**, and **PaddleOCR** (single engine or side-by-side comparison).
- **Text cleaning (`text_cleaner.py`):** Normalizes broken spacing (for instance `500 m g` to `500 mg`) and common OCR character substitutions (`O/0`, `I/l/1`, `S/5`, `B/8`) inside dosage, frequency, and duration patterns.
- **Dosage parser (`dosage_parser.py`):** Regex parser extracting diagnosis, medication names, dosages, daily frequency, treatment duration, and default administration hours.
- **Watermarker (`watermarker.py`):** Uses Pillow to apply a repeated diagonal watermark onto the stored PNG copy.

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router v7, Axios, Lucide React
- **Backend:** Python, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt
- **Database:** PostgreSQL
- **AI / OCR:** PyTorch, Hugging Face Transformers (`MoritzLaurer/ModernBERT-large-zeroshot-v2.0`), OpenCV, Pillow, Tesseract (`pytesseract`), EasyOCR, PaddleOCR
- **Email and Calendar:** RFC 5545 `.ics` generation and SMTP (Mailpit for local offline demos)
- **Containerization:** Docker and Docker Compose

## Project Structure

```text
VitalisMed/
  backend/
    app/
      ai/
        nlp/                # Zero-shot symptom triage engine
        ocr/                # OpenCV, OCR engines, cleaner, parser, watermarker
      api/
        deps.py             # JWT auth and role checks
        v1/                 # auth, admin, doctor, patient, triage, prescriptions
      core/                 # config, database, security, startup migrations
      models/               # SQLAlchemy ORM models
      schemas/              # Pydantic request/response schemas and validators
      services/             # Appointment and medication reminder service (.ics / SMTP)
      main.py               # FastAPI entry point
    scripts/
      seed.py               # Initial admin account and core specialties
      benchmark_ocr.py      # Comparative OCR benchmark script (CER, WER, latency)
    requirements.txt
  frontend/
    src/
      api/                  # Axios client with JWT interceptor
      components/           # Navbar, ProtectedRoute, MedicalIcons, PrescriptionOcrModal
      context/              # AuthContext
      pages/
        admin/              # AdminDashboard, ManageDoctors, ManageSpecialties, VacationApprovals
        doctor/             # DoctorDashboard, DoctorAppointments
        patient/            # PatientDashboard, PatientAppointments, BookAppointment, SymptomTriage
        auth/               # LoginPage, RegisterPage
        LandingPage.jsx
        ProfilePage.jsx
      utils/                # Date/time formatting (browser locale) and API error helpers
    index.html
    package.json
  docker-compose.yml        # Full stack setup (backend, frontend, PostgreSQL, Mailpit)
```

## Running the Application

### Option 1: Docker Compose (Recommended for Evaluation)

Docker installs all system and Python dependencies automatically, including Tesseract, EasyOCR, PaddleOCR (on Python 3.11/3.12), PostgreSQL, and Mailpit for viewing reminder emails offline.

```bash
docker compose up --build
```

Once running:
- **Frontend:** `http://localhost:5173`
- **Backend API docs (Swagger):** `http://localhost:8000/docs`
- **Mailpit web inbox (SMTP reminders):** `http://localhost:8025`

### Option 2: Local Development

#### Prerequisites
- Python 3.11 or 3.12 (recommended if you want PaddleOCR locally)
- Node.js 18+ and npm
- PostgreSQL running locally on port `5432` with a database named `vitalismed_db`
- Tesseract OCR binary (on macOS: `brew install tesseract`, on Ubuntu/Debian: `sudo apt-get install tesseract-ocr`)

#### Backend setup
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Create `backend/.env` with your local values:
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/vitalismed_db
SECRET_KEY=replace-with-a-long-random-secret
ACCESS_TOKEN_EXPIRE_MINUTES=60
NLP_TRIAGE_MODEL=MoritzLaurer/ModernBERT-large-zeroshot-v2.0
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_FROM_EMAIL=noreply@vitalismed.local
```

Seed the default administrator account and initial specialties, then start FastAPI:
```bash
python backend/scripts/seed.py
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

On the first symptom triage request, Hugging Face downloads `MoritzLaurer/ModernBERT-large-zeroshot-v2.0` once into your local cache (`~/.cache/huggingface/hub/`).

#### Frontend setup
```bash
cd frontend
npm install
npm run dev
```

#### Note on PaddleOCR and Python 3.14
`paddlepaddle` does not currently publish wheels for Python 3.14 on PyPI. Because of that, if your local `.venv` uses Python 3.14, Tesseract and EasyOCR still run normally while PaddleOCR reports itself as unavailable in the UI. Even so, all three engines run together inside the Docker image (Python 3.11/3.12) or in a local Python 3.11/3.12 environment.

## Default Seeded Credentials

- **Administrator:** `admin@vitalismed.com` / `Admin123!`

Additional seeded doctor and patient accounts are listed in [docs/TEST_ACCOUNTS.md](docs/TEST_ACCOUNTS.md). Patients can also register directly from `/register`, and doctors can be created from the Administrator portal (`/admin/doctors`).

## OCR Comparative Benchmark

To measure Character Error Rate (CER), Word Error Rate (WER), processing latency, and dosage parsing rate across Tesseract, EasyOCR, and PaddleOCR (with and without OpenCV preprocessing):

```bash
python backend/scripts/benchmark_ocr.py \
  --input-dir path/to/prescriptions \
  --preprocessing both \
  --output-csv results.csv \
  --output-json results.json
```

Each image file (`.png`, `.jpg`, `.jpeg`, `.webp`) in `--input-dir` should be paired either with a matching `.txt` sidecar file or an entry in `ground_truth.json`.

## License and Academic Notice

This project was developed for academic purposes as part of a Bachelor of Science thesis. Symptom triage outputs are informational only and do not constitute a medical diagnosis. Digitized prescription copies are watermarked for reference and medication reminders only and cannot be used to obtain medication from a pharmacy.
