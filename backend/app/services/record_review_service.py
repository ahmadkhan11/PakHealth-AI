from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException

from app.database.client import supabase_admin
from app.services.healthcare_service import (
    actor_profile_id,
    ensure_patient_access,
    require_role,
    select_many,
    update_one,
    write_audit_log,
)


def get_record(record_id: str) -> dict:
    rows = select_many(
        supabase_admin.table("medical_records").select("*").eq("id", record_id).limit(1),
        "Unable to retrieve medical record.",
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Medical record not found.")
    return rows[0]


def _filter_visible_records(records: list[dict], consent: bool) -> list[dict]:
    if consent:
        return records
    return [item for item in records if item.get("history_layer") == "general"]


def list_pending_records_for_patient(patient_id: str, user: Any) -> list[dict]:
    require_role(user, "doctor")
    _, consent = ensure_patient_access(patient_id, user, consent_required=False)
    rows = select_many(
        supabase_admin.table("medical_records").select("*")
        .eq("patient_id", patient_id)
        .eq("verification_status", "pending")
        .order("record_date", desc=True),
        "Unable to retrieve pending medical records.",
    )
    return _filter_visible_records(rows, consent)


def list_pending_records_for_doctor(user: Any) -> list[dict]:
    require_role(user, "doctor")
    doctor_id = actor_profile_id(user)
    consents = select_many(
        supabase_admin.table("doctor_patient_consents")
        .select("patient_id, specific_history_access, revoked_at, expires_at")
        .eq("doctor_profile_id", doctor_id)
        .eq("specific_history_access", True),
        "Unable to retrieve doctor consents.",
    )
    now = datetime.now(timezone.utc)
    patient_ids: list[str] = []
    for consent in consents:
        if consent.get("revoked_at") is not None:
            continue
        expiry = consent.get("expires_at")
        if expiry:
            try:
                expiry_dt = datetime.fromisoformat(str(expiry).replace("Z", "+00:00"))
                if expiry_dt.tzinfo is None:
                    expiry_dt = expiry_dt.replace(tzinfo=timezone.utc)
                if expiry_dt <= now:
                    continue
            except ValueError:
                continue
        patient_ids.append(str(consent["patient_id"]))

    pending: list[dict] = []
    for patient_id in patient_ids:
        pending.extend(list_pending_records_for_patient(patient_id, user))
    pending.sort(key=lambda item: str(item.get("record_date") or ""), reverse=True)
    return pending


def get_record_for_viewer(record_id: str, user: Any) -> dict:
    record = get_record(record_id)
    role = require_role(user, "patient", "doctor")
    patient, consent = ensure_patient_access(
        str(record["patient_id"]),
        user,
        consent_required=False,
    )
    if role == "patient":
        return record
    if record.get("history_layer") == "specific" and not consent:
        raise HTTPException(
            status_code=403,
            detail="Active patient consent is required for this information.",
        )
    if role == "doctor" and record.get("verification_status") == "pending":
        return record
    if role == "doctor" and record.get("verification_status") != "verified":
        # Doctors may inspect rejected records they were allowed to review.
        return record
    return record


def _require_reviewable_record(record: dict, doctor_id: str) -> None:
    status = record.get("verification_status")
    if status == "verified":
        raise HTTPException(status_code=409, detail="Medical record is already verified.")
    if status == "rejected":
        raise HTTPException(status_code=409, detail="Medical record is already rejected.")
    if status != "pending":
        raise HTTPException(status_code=409, detail="Only pending medical records can be reviewed.")
    if str(record.get("created_by")) == doctor_id:
        raise HTTPException(status_code=403, detail="A doctor cannot review a record they created.")


def _authorize_doctor_review(record: dict, user: Any) -> str:
    require_role(user, "doctor")
    doctor_id = actor_profile_id(user)
    _require_reviewable_record(record, doctor_id)
    consent_required = record.get("history_layer") == "specific"
    ensure_patient_access(str(record["patient_id"]), user, consent_required=consent_required)
    return doctor_id


def _update_review(record_id: str, payload: dict, fallback: dict) -> dict:
    try:
        return update_one(
            "medical_records",
            payload,
            {"id": record_id},
            "Unable to update medical record review.",
        )
    except HTTPException:
        return update_one(
            "medical_records",
            fallback,
            {"id": record_id},
            "Unable to update medical record review.",
        )


def verify_record(record_id: str, user: Any) -> dict:
    record = get_record(record_id)
    doctor_id = _authorize_doctor_review(record, user)
    now = datetime.now(timezone.utc).isoformat()
    updated = update_one(
        "medical_records",
        {"verification_status": "verified", "verified_by": doctor_id, "verified_at": now},
        {"id": record_id},
        "Unable to verify medical record.",
    )
    write_audit_log(
        patient_id=record["patient_id"],
        actor_id=doctor_id,
        action="medical_record_verified",
        resource_type="medical_record",
        resource_id=record_id,
        metadata={"verification_status": "verified", "history_layer": record.get("history_layer")},
    )
    return updated


def reject_record(record_id: str, user: Any, reason: str | None = None) -> dict:
    record = get_record(record_id)
    doctor_id = _authorize_doctor_review(record, user)
    now = datetime.now(timezone.utc).isoformat()
    fallback = {"verification_status": "rejected"}
    payload = {
        **fallback,
        "rejected_by": doctor_id,
        "rejected_at": now,
        "rejection_reason": reason,
        "verified_by": doctor_id,
        "verified_at": now,
    }
    updated = _update_review(record_id, payload, fallback)
    write_audit_log(
        patient_id=record["patient_id"],
        actor_id=doctor_id,
        action="medical_record_rejected",
        resource_type="medical_record",
        resource_id=record_id,
        metadata={
            "verification_status": "rejected",
            "history_layer": record.get("history_layer"),
            "reason": reason,
        },
    )
    return updated
