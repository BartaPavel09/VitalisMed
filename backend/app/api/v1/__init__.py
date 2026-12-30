from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.admin import router as admin_router
from app.api.v1.doctor import router as doctor_router
from app.api.v1.patient import router as patient_router
from app.api.v1.triage import router as triage_router
from app.api.v1.prescriptions import router as prescriptions_router

api_router = APIRouter()
api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(admin_router, prefix="/admin", tags=["Administration"])
api_router.include_router(doctor_router, prefix="/doctor", tags=["Doctor"])
api_router.include_router(patient_router, prefix="/patient", tags=["Patient"])
api_router.include_router(triage_router, prefix="/triage", tags=["AI Symptom Triage"])
api_router.include_router(prescriptions_router, prefix="/prescriptions", tags=["Prescriptions & OCR"])
