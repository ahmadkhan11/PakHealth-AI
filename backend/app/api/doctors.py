from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.core.auth import get_current_user
from app.services.healthcare_service import actor_profile_id, require_role
from app.services.patient_lookup_service import lookup_patient_for_doctor
from app.services.record_review_service import (
    list_pending_records_for_doctor,
    list_pending_records_for_patient,
)
from app.services.timeline_service import get_doctor_timeline


class PatientCnicLookupRequest(BaseModel):
    cnic: str = Field(min_length=13, max_length=20)


router = APIRouter(
    prefix="/api/doctors",
    tags=["Doctor Access"]
)


@router.post("/patients/lookup")
def doctor_lookup_patient_by_cnic(
    payload: PatientCnicLookupRequest,
    current_user: dict = Depends(get_current_user),
):
    require_role(current_user, "doctor")
    return lookup_patient_for_doctor(payload.cnic, actor_profile_id(current_user))


@router.get("/patients/{patient_id}/timeline")
def doctor_view_timeline(
    patient_id: UUID,
    current_user: dict = Depends(get_current_user)
):

    if current_user["role"] != "doctor":
        raise HTTPException(
            403,
            "Only authorized doctors can access this endpoint."
        )

    return get_doctor_timeline(
        str(patient_id),
        current_user["id"]
    )


@router.get("/pending-records")
def doctor_pending_records(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "doctor":
        raise HTTPException(403, "Only authorized doctors can access this endpoint.")
    return list_pending_records_for_doctor(current_user)


@router.get("/patients/{patient_id}/pending-records")
def doctor_patient_pending_records(
    patient_id: UUID,
    current_user: dict = Depends(get_current_user),
):
    if current_user["role"] != "doctor":
        raise HTTPException(403, "Only authorized doctors can access this endpoint.")
    return list_pending_records_for_patient(str(patient_id), current_user)
