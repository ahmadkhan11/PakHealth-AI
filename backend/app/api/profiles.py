from typing import Any

from fastapi import APIRouter, Depends

from app.core.auth import get_current_user
from app.database.client import supabase_admin
from app.services.cnic_identity import load_patient_cnic
from app.services.healthcare_service import (
    actor_profile_id,
    ensure_patient_access,
    get_patient_by_profile,
    require_role,
    select_many,
)


router = APIRouter(tags=["Profiles"])


def _profile_name(profile_id: str) -> str:
    rows = select_many(
        supabase_admin.table("profiles").select("id, full_name, role").eq("id", profile_id).limit(1),
        "Unable to retrieve profile information.",
    )
    return rows[0].get("full_name", "Patient") if rows else "Patient"


def _patient_cnic(patient: dict) -> str | None:
    return load_patient_cnic(patient)


def _safe_patient_profile(patient: dict, *, include_emergency_contact: bool, include_cnic: bool = False) -> dict:
    payload = {
        "patient_id": patient.get("id"),
        "profile_id": patient.get("profile_id"),
        "full_name": _profile_name(str(patient.get("profile_id"))),
        "cnic_last4": patient.get("cnic_last4"),
        "blood_group": patient.get("blood_group"),
        "date_of_birth": patient.get("date_of_birth"),
    }
    if include_cnic:
        payload["cnic"] = _patient_cnic(patient)
    if include_emergency_contact:
        payload["emergency_contact"] = {
            "name": patient.get("emergency_contact_name"),
            "relation": patient.get("emergency_contact_relation"),
            "phone": patient.get("emergency_contact_phone"),
        }
    else:
        payload["emergency_contact"] = None
    return payload


@router.get("/api/patients/me/profile")
def get_my_patient_profile(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return _safe_patient_profile(patient, include_emergency_contact=True, include_cnic=True)


@router.get("/api/doctors/patients/{patient_id}/profile")
def get_patient_profile_for_doctor(patient_id: str, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "doctor")
    patient, consent = ensure_patient_access(patient_id, current_user, consent_required=False)
    return {
        **_safe_patient_profile(patient, include_emergency_contact=consent),
        "specific_history_visible": consent,
    }


@router.get("/api/doctors/directory")
def list_doctor_directory(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    rows = select_many(
        supabase_admin.table("profiles").select("id, full_name, role").eq("role", "doctor").order("full_name"),
        "Unable to retrieve the doctor directory.",
    )
    return [
        {"profile_id": row["id"], "full_name": row.get("full_name"), "role": "doctor"}
        for row in rows
    ]


@router.get("/api/patients/me/consents")
def list_my_consents(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    rows = select_many(
        supabase_admin.table("doctor_patient_consents").select("*").eq("patient_id", patient["id"]),
        "Unable to retrieve consents.",
    )
    result = []
    for row in rows:
        doctor_id = str(row.get("doctor_profile_id"))
        revoked = row.get("revoked_at") is not None
        active = bool(row.get("specific_history_access")) and not revoked
        result.append({
            "doctor_id": doctor_id,
            "doctor_name": _profile_name(doctor_id),
            "specific_history_access": active,
            "status": "revoked" if revoked else ("active" if active else "inactive"),
            "granted_at": row.get("granted_at") or row.get("created_at"),
            "revoked_at": row.get("revoked_at"),
            "expires_at": row.get("expires_at"),
        })
    return result
