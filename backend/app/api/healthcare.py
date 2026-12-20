import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.auth import get_current_user
from app.database.client import supabase_admin
from app.schemas.healthcare import (
    AllergyCreate,
    AllergyUpdate,
    EmergencyAccessRequest,
    EmergencyTokenCreate,
    LabResultCreate,
    MedicalRecordCreate,
    PrescriptionCreate,
    VitalReadingCreate,
)
from app.schemas.records import RecordRejectRequest
from app.services.healthcare_service import (
    actor_profile_id,
    ensure_medical_record_belongs_to_patient,
    ensure_patient_access,
    get_patient,
    get_patient_by_profile,
    has_active_consent,
    insert_one,
    require_role,
    select_many,
    update_one,
    write_audit_log,
)
from app.services.record_review_service import (
    get_record_for_viewer,
    list_pending_records_for_patient,
    reject_record,
    verify_record,
)

router = APIRouter(tags=["Healthcare Records"])


def _profile_name(profile_id: str) -> str:
    rows = select_many(
        supabase_admin.table("profiles").select("full_name").eq("id", profile_id).limit(1),
        "Unable to retrieve profile information.",
    )
    return rows[0].get("full_name", "Patient") if rows else "Patient"


def _to_iso(value: datetime | None) -> str | None:
    return value.astimezone(timezone.utc).isoformat() if value else None


# ---------------------------------------------------------------------------
# 1. MEDICAL RECORDS
# ---------------------------------------------------------------------------

@router.post("/api/medical-records/me", summary="Add a medical record for the logged-in patient")
def add_my_medical_record(
    body: MedicalRecordCreate,
    current_user: Any = Depends(get_current_user),
):
    require_role(current_user, "patient")
    profile_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(profile_id)
    payload = body.model_dump(exclude_none=True, mode="json")
    payload.update({
        "patient_id": patient["id"],
        "created_by": profile_id,
        "verification_status": "pending",
    })
    row = insert_one("medical_records", payload, "Unable to create medical record.")
    write_audit_log(
        patient_id=patient["id"], actor_id=profile_id, action="medical_record_created",
        resource_type="medical_record", resource_id=row["id"],
        metadata={"verification_status": "pending", "history_layer": row.get("history_layer")},
    )
    return row


@router.post("/api/medical-records/patients/{patient_id}", summary="Doctor adds a medical record for a consenting patient")
def add_patient_medical_record(
    patient_id: str,
    body: MedicalRecordCreate,
    current_user: Any = Depends(get_current_user),
):
    require_role(current_user, "doctor")
    doctor_id = actor_profile_id(current_user)
    patient, _ = ensure_patient_access(patient_id, current_user, consent_required=True)
    payload = body.model_dump(exclude_none=True, mode="json")
    payload.update({
        "patient_id": patient_id,
        "created_by": doctor_id,
        "verification_status": "pending",
    })
    row = insert_one("medical_records", payload, "Unable to create medical record.")
    write_audit_log(
        patient_id=patient_id, actor_id=doctor_id, action="medical_record_created_by_doctor",
        resource_type="medical_record", resource_id=row["id"],
        metadata={"verification_status": "pending", "history_layer": row.get("history_layer")},
    )
    return row


@router.get("/api/medical-records/me", summary="List the logged-in patient's medical records")
def list_my_medical_records(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return select_many(
        supabase_admin.table("medical_records").select("*")
        .eq("patient_id", patient["id"]).order("record_date", desc=True),
        "Unable to retrieve medical records.",
    )


@router.get("/api/medical-records/patients/{patient_id}", summary="Doctor view of verified medical records")
def list_patient_medical_records(
    patient_id: str,
    current_user: Any = Depends(get_current_user),
):
    patient, consent = ensure_patient_access(patient_id, current_user, consent_required=False)
    query = (
        supabase_admin.table("medical_records").select("*")
        .eq("patient_id", patient_id).eq("verification_status", "verified")
    )
    if not consent:
        query = query.eq("history_layer", "general")
    return select_many(query.order("record_date", desc=True), "Unable to retrieve medical records.")


@router.get("/api/medical-records/patients/{patient_id}/pending", summary="Doctor view of pending medical records")
def list_pending_patient_medical_records(
    patient_id: str,
    current_user: Any = Depends(get_current_user),
):
    return list_pending_records_for_patient(patient_id, current_user)


@router.get("/api/medical-records/{record_id}", summary="Retrieve one medical record")
def get_medical_record(
    record_id: str,
    current_user: Any = Depends(get_current_user),
):
    return get_record_for_viewer(record_id, current_user)


@router.post("/api/medical-records/{record_id}/verify", summary="Verify a pending medical record")
def verify_medical_record(
    record_id: str,
    current_user: Any = Depends(get_current_user),
):
    return verify_record(record_id, current_user)


@router.post("/api/medical-records/{record_id}/reject", summary="Reject a pending medical record")
def reject_medical_record(
    record_id: str,
    body: RecordRejectRequest = RecordRejectRequest(),
    current_user: Any = Depends(get_current_user),
):
    return reject_record(record_id, current_user, body.reason)


# ---------------------------------------------------------------------------
# 2. VITAL READINGS
# ---------------------------------------------------------------------------

@router.post("/api/vitals/me", summary="Add a vital reading for the logged-in patient")
def add_my_vital_reading(body: VitalReadingCreate, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    if body.medical_record_id:
        ensure_medical_record_belongs_to_patient(str(body.medical_record_id), str(patient["id"]))
    payload = body.model_dump(exclude_none=True, mode="json")
    payload["patient_id"] = patient["id"]
    row = insert_one("vital_readings", payload, "Unable to create vital reading.")
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_id, action="vital_reading_created",
        resource_type="vital_reading", resource_id=row["id"],
        metadata={"reading_type": row.get("reading_type")},
    )
    return row


@router.post("/api/vitals/patients/{patient_id}", summary="Doctor records a vital reading for a consenting patient")
def add_patient_vital_reading(
    patient_id: str, body: VitalReadingCreate, current_user: Any = Depends(get_current_user)
):
    require_role(current_user, "doctor")
    doctor_id = actor_profile_id(current_user)
    ensure_patient_access(patient_id, current_user, consent_required=True)
    if body.medical_record_id:
        ensure_medical_record_belongs_to_patient(str(body.medical_record_id), patient_id)
    payload = body.model_dump(exclude_none=True, mode="json")
    payload["patient_id"] = patient_id
    row = insert_one("vital_readings", payload, "Unable to create vital reading.")
    write_audit_log(
        patient_id=patient_id, actor_id=doctor_id, action="vital_reading_created_by_doctor",
        resource_type="vital_reading", resource_id=row["id"],
        metadata={"reading_type": row.get("reading_type")},
    )
    return row


@router.get("/api/vitals/me", summary="List the logged-in patient's vital readings")
def list_my_vitals(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return select_many(
        supabase_admin.table("vital_readings").select("*")
        .eq("patient_id", patient["id"]).order("recorded_at", desc=True),
        "Unable to retrieve vital readings.",
    )


@router.get("/api/vitals/patients/{patient_id}", summary="Doctor view of patient vital readings")
def list_patient_vitals(patient_id: str, current_user: Any = Depends(get_current_user)):
    ensure_patient_access(patient_id, current_user, consent_required=True)
    return select_many(
        supabase_admin.table("vital_readings").select("*")
        .eq("patient_id", patient_id).order("recorded_at", desc=True),
        "Unable to retrieve vital readings.",
    )


# ---------------------------------------------------------------------------
# 3. ALLERGIES
# ---------------------------------------------------------------------------

@router.post("/api/allergies/me", summary="Add an allergy for the logged-in patient")
def add_my_allergy(body: AllergyCreate, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    row = insert_one(
        "allergies",
        {**body.model_dump(), "patient_id": patient["id"], "is_active": True},
        "Unable to create allergy.",
    )
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_id, action="allergy_created",
        resource_type="allergy", resource_id=row["id"],
    )
    return row


@router.post("/api/allergies/patients/{patient_id}", summary="Doctor records an allergy for a consenting patient")
def add_patient_allergy(
    patient_id: str, body: AllergyCreate, current_user: Any = Depends(get_current_user)
):
    require_role(current_user, "doctor")
    doctor_id = actor_profile_id(current_user)
    ensure_patient_access(patient_id, current_user, consent_required=True)
    row = insert_one(
        "allergies", {**body.model_dump(), "patient_id": patient_id, "is_active": True},
        "Unable to create allergy.",
    )
    write_audit_log(
        patient_id=patient_id, actor_id=doctor_id, action="allergy_created_by_doctor",
        resource_type="allergy", resource_id=row["id"],
    )
    return row


@router.get("/api/allergies/me", summary="List the logged-in patient's allergies")
def list_my_allergies(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return select_many(
        supabase_admin.table("allergies").select("*").eq("patient_id", patient["id"])
        .order("created_at", desc=True),
        "Unable to retrieve allergies.",
    )


@router.get("/api/allergies/patients/{patient_id}", summary="Doctor view of patient allergies")
def list_patient_allergies(patient_id: str, current_user: Any = Depends(get_current_user)):
    ensure_patient_access(patient_id, current_user, consent_required=True)
    return select_many(
        supabase_admin.table("allergies").select("*").eq("patient_id", patient_id)
        .order("created_at", desc=True),
        "Unable to retrieve allergies.",
    )


@router.patch("/api/allergies/{allergy_id}", summary="Update or deactivate an allergy")
def update_allergy(
    allergy_id: str,
    body: AllergyUpdate,
    current_user: Any = Depends(get_current_user),
):
    rows = select_many(
        supabase_admin.table("allergies").select("*").eq("id", allergy_id).limit(1),
        "Unable to retrieve allergy.",
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Allergy not found.")
    allergy = rows[0]
    patient, _ = ensure_patient_access(str(allergy["patient_id"]), current_user, consent_required=True)
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=400, detail="No allergy changes supplied.")
    updated = update_one("allergies", changes, {"id": allergy_id}, "Unable to update allergy.")
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_profile_id(current_user), action="allergy_updated",
        resource_type="allergy", resource_id=allergy_id,
    )
    return updated


# ---------------------------------------------------------------------------
# 4. LAB RESULTS
# ---------------------------------------------------------------------------

@router.post("/api/lab-results/me", summary="Add a lab result for the logged-in patient")
def add_my_lab_result(body: LabResultCreate, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    ensure_medical_record_belongs_to_patient(str(body.medical_record_id), str(patient["id"]))
    payload = body.model_dump(exclude_none=True, mode="json")
    payload["patient_id"] = patient["id"]
    row = insert_one("lab_results", payload, "Unable to create lab result.")
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_id, action="lab_result_created",
        resource_type="lab_result", resource_id=row["id"],
        metadata={"test_name": row.get("test_name")},
    )
    return row


@router.post("/api/lab-results/patients/{patient_id}", summary="Doctor records a lab result for a consenting patient")
def add_patient_lab_result(
    patient_id: str, body: LabResultCreate, current_user: Any = Depends(get_current_user)
):
    require_role(current_user, "doctor")
    doctor_id = actor_profile_id(current_user)
    ensure_patient_access(patient_id, current_user, consent_required=True)
    ensure_medical_record_belongs_to_patient(str(body.medical_record_id), patient_id)
    payload = body.model_dump(exclude_none=True, mode="json")
    payload["patient_id"] = patient_id
    row = insert_one("lab_results", payload, "Unable to create lab result.")
    write_audit_log(
        patient_id=patient_id, actor_id=doctor_id, action="lab_result_created_by_doctor",
        resource_type="lab_result", resource_id=row["id"],
        metadata={"test_name": row.get("test_name")},
    )
    return row


@router.get("/api/lab-results/me", summary="List the logged-in patient's lab results")
def list_my_lab_results(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return select_many(
        supabase_admin.table("lab_results").select("*").eq("patient_id", patient["id"])
        .order("measured_at", desc=True),
        "Unable to retrieve lab results.",
    )


@router.get("/api/lab-results/patients/{patient_id}", summary="Doctor view of patient lab results")
def list_patient_lab_results(patient_id: str, current_user: Any = Depends(get_current_user)):
    ensure_patient_access(patient_id, current_user, consent_required=True)
    return select_many(
        supabase_admin.table("lab_results").select("*").eq("patient_id", patient_id)
        .order("measured_at", desc=True),
        "Unable to retrieve lab results.",
    )


# ---------------------------------------------------------------------------
# 5. PRESCRIPTIONS
# ---------------------------------------------------------------------------

@router.post("/api/prescriptions/patients/{patient_id}", summary="Doctor creates a prescription for a consenting patient")
def create_prescription(
    patient_id: str,
    body: PrescriptionCreate,
    current_user: Any = Depends(get_current_user),
):
    require_role(current_user, "doctor")
    doctor_id = actor_profile_id(current_user)
    patient, _ = ensure_patient_access(patient_id, current_user, consent_required=True)
    related_record = ensure_medical_record_belongs_to_patient(str(body.medical_record_id), patient_id)
    if related_record.get("verification_status") != "verified":
        raise HTTPException(
            status_code=409,
            detail="The linked medical record must be verified before a prescription can be created.",
        )

    prescription = insert_one(
        "prescriptions",
        {
            "patient_id": patient_id,
            "medical_record_id": str(body.medical_record_id),
            "uploaded_by": doctor_id,
            "document_path": body.document_path,
            "status": "pending",
        },
        "Unable to create prescription.",
    )
    item_rows = []
    try:
        item_payloads = [
            {**item.model_dump(exclude_none=True), "prescription_id": prescription["id"]}
            for item in body.items
        ]
        item_rows = select_many(
            supabase_admin.table("prescription_items").insert(item_payloads).select("*") ,
            "Unable to add prescription items.",
        )
    except HTTPException:
        # Best-effort cleanup. A database RPC should be used for atomic production transactions.
        try:
            supabase_admin.table("prescriptions").delete().eq("id", prescription["id"]).execute()
        except Exception:
            pass
        raise
    write_audit_log(
        patient_id=patient_id, actor_id=doctor_id, action="prescription_created",
        resource_type="prescription", resource_id=prescription["id"],
        metadata={"item_count": len(item_rows), "status": "pending"},
    )
    return {**prescription, "items": item_rows}


@router.get("/api/prescriptions/me", summary="List the logged-in patient's prescriptions")
def list_my_prescriptions(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    prescriptions = select_many(
        supabase_admin.table("prescriptions").select("*").eq("patient_id", patient["id"])
        .order("created_at", desc=True),
        "Unable to retrieve prescriptions.",
    )
    return _attach_prescription_items(prescriptions)


@router.get("/api/prescriptions/patients/{patient_id}", summary="Doctor view of patient prescriptions")
def list_patient_prescriptions(patient_id: str, current_user: Any = Depends(get_current_user)):
    ensure_patient_access(patient_id, current_user, consent_required=True)
    prescriptions = select_many(
        supabase_admin.table("prescriptions").select("*").eq("patient_id", patient_id)
        .order("created_at", desc=True),
        "Unable to retrieve prescriptions.",
    )
    return _attach_prescription_items(prescriptions)


def _attach_prescription_items(prescriptions: list[dict]) -> list[dict]:
    result = []
    for prescription in prescriptions:
        items = select_many(
            supabase_admin.table("prescription_items").select("*")
            .eq("prescription_id", prescription["id"]).order("created_at"),
            "Unable to retrieve prescription items.",
        )
        result.append({**prescription, "items": items})
    return result


# ---------------------------------------------------------------------------
# 6. EMERGENCY ACCESS (short-lived, one-time bearer token)
# ---------------------------------------------------------------------------

@router.post("/api/emergency/me/tokens", summary="Patient creates a short-lived emergency access token")
def create_emergency_token(
    body: EmergencyTokenCreate,
    current_user: Any = Depends(get_current_user),
):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=body.expires_in_minutes)
    row = insert_one(
        "emergency_tokens",
        {"patient_id": patient["id"], "token_hash": token_hash, "expires_at": expires_at.isoformat()},
        "Unable to create emergency access token.",
    )
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_id, action="emergency_token_created",
        resource_type="emergency_token", resource_id=row["id"],
        metadata={"expires_at": expires_at.isoformat(), "expires_in_minutes": body.expires_in_minutes},
    )
    # Raw token is returned once and is never stored in the database or audit log.
    return {
        "token_id": row["id"],
        "emergency_token": raw_token,
        "expires_at": expires_at.isoformat(),
        "expires_in_minutes": body.expires_in_minutes,
        "use_once": True,
    }


@router.delete("/api/emergency/me/tokens/{token_id}", summary="Patient revokes an emergency token")
def revoke_emergency_token(token_id: str, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    rows = select_many(
        supabase_admin.table("emergency_tokens").select("*")
        .eq("id", token_id).eq("patient_id", patient["id"]).limit(1),
        "Unable to retrieve emergency token.",
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Emergency token not found.")
    if rows[0].get("revoked_at") is not None:
        return {"status": "already_revoked", "token_id": token_id}
    update_one(
        "emergency_tokens", {"revoked_at": datetime.now(timezone.utc).isoformat()},
        {"id": token_id, "patient_id": str(patient["id"])},
        "Unable to revoke emergency token.",
    )
    write_audit_log(
        patient_id=patient["id"], actor_id=actor_id, action="emergency_token_revoked",
        resource_type="emergency_token", resource_id=token_id,
    )
    return {"status": "revoked", "token_id": token_id}


def _parse_expiry(value: Any) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _classify_failed_emergency_token(token_hash: str) -> tuple[str, str]:
    rows = select_many(
        supabase_admin.table("emergency_tokens").select("*").eq("token_hash", token_hash).limit(1),
        "Unable to retrieve emergency token.",
    )
    if not rows:
        return "invalid", "Emergency token is invalid."
    token = rows[0]
    expires_at = _parse_expiry(token.get("expires_at"))
    if expires_at and expires_at <= datetime.now(timezone.utc):
        return "expired", "Emergency token has expired."
    if token.get("consumed_at") is not None:
        return "already_used", "Emergency token has already been used."
    if token.get("revoked_at") is not None:
        return "revoked", "Emergency token has been revoked or already used."
    return "invalid", "Emergency token is invalid or expired."


def _emergency_conditions(patient_id: str) -> list[str]:
    records = select_many(
        supabase_admin.table("medical_records")
        .select("title, record_category, history_layer, verification_status")
        .eq("patient_id", patient_id)
        .eq("history_layer", "general")
        .eq("verification_status", "verified")
        .order("record_date", desc=True)
        .limit(20),
        "Unable to retrieve emergency condition summary.",
    )
    markers = ("cardiac", "heart", "kidney", "renal", "dialysis", "diabetes", "asthma", "epilepsy", "hypertension")
    titles = []
    for record in records:
        haystack = f"{record.get('title', '')} {record.get('record_category', '')}".lower()
        if any(marker in haystack for marker in markers):
            title = str(record.get("title") or "").strip()
            if title and title not in titles:
                titles.append(title)
    return titles


@router.post("/api/emergency/access", summary="Doctor or paramedic uses a patient-issued emergency token")
def emergency_access(
    body: EmergencyAccessRequest,
    current_user: Any = Depends(get_current_user),
):
    require_role(current_user, "doctor", "paramedic")
    actor_id = actor_profile_id(current_user)
    token_hash = hashlib.sha256(body.token.encode("utf-8")).hexdigest()
    try:
        response = supabase_admin.rpc(
            "consume_emergency_token",
            {"p_token_hash": token_hash},
        ).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to validate emergency token.",
        ) from exc

    consumed_tokens = response.data or []
    if isinstance(consumed_tokens, dict):
        token_row = consumed_tokens
    elif consumed_tokens:
        token_row = consumed_tokens[0]
    else:
        reason, detail = _classify_failed_emergency_token(token_hash)
        write_audit_log(
            patient_id=None,
            actor_id=actor_id,
            action="emergency_access_denied",
            resource_type="emergency_token",
            metadata={"reason": reason, "role": current_user.get("role")},
        )
        raise HTTPException(status_code=403, detail=detail)

    patient_id = str(token_row["patient_id"])
    patient = get_patient(patient_id)
    patient_name = _profile_name(str(patient["profile_id"]))
    allergies = select_many(
        supabase_admin.table("allergies").select("allergen, reaction, severity")
        .eq("patient_id", patient_id).eq("is_active", True).order("created_at", desc=True).limit(20),
        "Unable to retrieve emergency allergy information.",
    )
    vitals = select_many(
        supabase_admin.table("vital_readings").select("reading_type, value, unit, recorded_at")
        .eq("patient_id", patient_id).order("recorded_at", desc=True).limit(10),
        "Unable to retrieve emergency vital readings.",
    )
    conditions = _emergency_conditions(patient_id)
    emergency_contact = None
    if patient.get("emergency_contact_name") or patient.get("emergency_contact_phone"):
        emergency_contact = {
            "name": patient.get("emergency_contact_name"),
            "relation": patient.get("emergency_contact_relation"),
            "phone": patient.get("emergency_contact_phone"),
        }

    write_audit_log(
        patient_id=patient_id, actor_id=actor_id, action="emergency_access_granted",
        resource_type="emergency_token", resource_id=str(token_row["token_id"]),
        metadata={
            "access_scope": [
                "patient_identity",
                "blood_group",
                "critical_allergies",
                "critical_conditions",
                "recent_vitals",
                "emergency_contact",
            ],
            "one_time": True,
            "role": current_user.get("role"),
        },
    )
    return {
        "status": "emergency_access_granted",
        "patient": {
            "patient_id": patient_id,
            "full_name": patient_name,
            "blood_group": patient.get("blood_group"),
            "date_of_birth": patient.get("date_of_birth"),
        },
        "active_allergies": allergies,
        "critical_allergies": [item for item in allergies if item.get("severity") == "severe"],
        "critical_conditions": conditions,
        "recent_vital_readings": vitals,
        "emergency_contact": emergency_contact,
        "access_scope": "Minimum emergency summary only",
        "specific_history_included": False,
        "token_consumed": True,
    }
