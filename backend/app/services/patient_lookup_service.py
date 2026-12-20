from fastapi import HTTPException

from app.core.security import hash_cnic
from app.database.client import supabase_admin
from app.services.healthcare_service import has_active_consent, select_many


def lookup_patient_for_doctor(cnic: str, doctor_profile_id: str) -> dict:
    try:
        lookup_hash = hash_cnic(cnic.replace(" ", ""))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    rows = select_many(
        supabase_admin.table("patients")
        .select("id, profile_id, blood_group, date_of_birth, cnic_last4")
        .eq("cnic_lookup_hash", lookup_hash)
        .limit(1),
        "Unable to search for the patient.",
    )
    if not rows:
        raise HTTPException(status_code=404, detail="No patient matched that CNIC.")

    patient = rows[0]
    profile_rows = select_many(
        supabase_admin.table("profiles")
        .select("id, full_name")
        .eq("id", patient["profile_id"])
        .limit(1),
        "Unable to retrieve patient information.",
    )
    consent = has_active_consent(str(patient["id"]), doctor_profile_id)
    return {
        "patient_id": patient["id"],
        "full_name": profile_rows[0].get("full_name") if profile_rows else "Patient",
        "cnic_last4": patient.get("cnic_last4"),
        "blood_group": patient.get("blood_group"),
        "date_of_birth": patient.get("date_of_birth"),
        "specific_history_visible": consent,
    }
