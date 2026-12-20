from app.core.security import decrypt_cnic, encrypt_cnic
from app.database.client import supabase_admin
from app.services.healthcare_service import select_many

CNIC_METADATA_KEY = "cnic_ciphertext"


def store_patient_cnic(profile_id: str, cnic: str) -> None:
    """Keep an encrypted CNIC on the auth user so the owner can view it later."""

    response = supabase_admin.auth.admin.get_user_by_id(profile_id)
    metadata = dict(response.user.app_metadata or {})
    metadata[CNIC_METADATA_KEY] = encrypt_cnic(cnic)
    supabase_admin.auth.admin.update_user_by_id(
        profile_id,
        {"app_metadata": metadata},
    )


def _cnic_from_patient_row(patient_id: str) -> str | None:
    try:
        rows = select_many(
            supabase_admin.table("patients").select("cnic_ciphertext").eq("id", patient_id).limit(1),
            "Unable to retrieve patient identity.",
        )
    except Exception:
        return None
    if not rows:
        return None
    return decrypt_cnic(rows[0].get("cnic_ciphertext"))


def _cnic_from_auth_user(profile_id: str) -> str | None:
    try:
        response = supabase_admin.auth.admin.get_user_by_id(profile_id)
    except Exception:
        return None
    metadata = response.user.app_metadata or {}
    token = metadata.get(CNIC_METADATA_KEY)
    return decrypt_cnic(token if isinstance(token, str) else None)


def load_patient_cnic(patient: dict) -> str | None:
    """Return the formatted CNIC for the owning patient, or None if unavailable."""

    patient_id = str(patient.get("id") or "")
    profile_id = str(patient.get("profile_id") or "")
    if patient_id:
        recovered = _cnic_from_patient_row(patient_id)
        if recovered:
            return recovered
    if profile_id:
        return _cnic_from_auth_user(profile_id)
    return None
