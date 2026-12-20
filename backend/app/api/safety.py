from typing import Any

from fastapi import APIRouter, Depends

from app.core.auth import get_current_user
from app.database.client import supabase_admin
from app.services.healthcare_service import (
    actor_profile_id,
    ensure_patient_access,
    get_patient_by_profile,
    require_role,
    select_many,
    write_audit_log,
)
from app.services.safety_rules import evaluate_safety_rules


router = APIRouter(tags=["Clinical Safety"])

SEVERITY_TO_DB = {
    "critical": "critical",
    "high": "high",
    "medium": "medium",
    "low": "low",
    "info": "info",
}


def _load_chart(patient_id: str) -> tuple[list[dict], list[dict], list[dict], list[dict]]:
    records = select_many(
        supabase_admin.table("medical_records").select("*")
        .eq("patient_id", patient_id)
        .neq("verification_status", "rejected"),
        "Unable to retrieve medical records for safety review.",
    )
    allergies = select_many(
        supabase_admin.table("allergies").select("*").eq("patient_id", patient_id),
        "Unable to retrieve allergies for safety review.",
    )
    labs = select_many(
        supabase_admin.table("lab_results").select("*").eq("patient_id", patient_id),
        "Unable to retrieve laboratory results for safety review.",
    )
    prescriptions = select_many(
        supabase_admin.table("prescriptions").select("*").eq("patient_id", patient_id),
        "Unable to retrieve prescriptions for safety review.",
    )
    attached = []
    for prescription in prescriptions:
        items = select_many(
            supabase_admin.table("prescription_items").select("*")
            .eq("prescription_id", prescription["id"]),
            "Unable to retrieve prescription items for safety review.",
        )
        attached.append({**prescription, "items": items})
    return records, allergies, labs, attached


def _persist_alerts(patient_id: str, alerts: list[dict]) -> bool:
    if not alerts:
        return True
    payloads = []
    valid_record_ids = {
        str(row.get("id"))
        for row in select_many(
            supabase_admin.table("medical_records").select("id").eq("patient_id", patient_id),
            "Unable to retrieve medical records for safety persistence.",
        )
    }
    for alert in alerts:
        medical_record_id = None
        for source_id in alert.get("source_record_ids") or []:
            if str(source_id) in valid_record_ids:
                medical_record_id = str(source_id)
                break
        payloads.append({
            "patient_id": patient_id,
            "medical_record_id": medical_record_id,
            "alert_type": alert["rule_id"],
            "severity": SEVERITY_TO_DB.get(alert.get("severity"), "medium"),
            "message": f"{alert['title']}: {alert['explanation']}",
            "status": "open",
        })
    try:
        supabase_admin.table("safety_alerts").insert(payloads).execute()
        return True
    except Exception:
        return False


def _evaluate(patient_id: str, actor_id: str) -> dict:
    records, allergies, labs, prescriptions = _load_chart(patient_id)
    result = evaluate_safety_rules(
        allergies=allergies,
        records=records,
        labs=labs,
        prescriptions=prescriptions,
    )
    saved = _persist_alerts(patient_id, result["alerts"])
    write_audit_log(
        patient_id=patient_id,
        actor_id=actor_id,
        action="safety_rules_evaluated",
        resource_type="safety_alert",
        metadata={
            "ruleset_version": result["ruleset_version"],
            "alert_count": len(result["alerts"]),
            "saved_to_database": saved,
        },
    )
    return {
        "status": "evaluated",
        "data_source": "synthetic_or_authorized_chart",
        "saved_to_database": saved,
        "demonstration_rules": True,
        "clinically_validated": False,
        **result,
    }


@router.post("/api/safety/me/evaluate")
def evaluate_my_safety(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    actor_id = actor_profile_id(current_user)
    patient = get_patient_by_profile(actor_id)
    return _evaluate(str(patient["id"]), actor_id)


@router.post("/api/safety/patients/{patient_id}/evaluate")
def evaluate_patient_safety(patient_id: str, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "doctor")
    ensure_patient_access(patient_id, current_user, consent_required=True)
    return _evaluate(patient_id, actor_profile_id(current_user))


@router.get("/api/safety/me/alerts")
def list_my_safety_alerts(current_user: Any = Depends(get_current_user)):
    require_role(current_user, "patient")
    patient = get_patient_by_profile(actor_profile_id(current_user))
    return select_many(
        supabase_admin.table("safety_alerts").select("*")
        .eq("patient_id", patient["id"]).order("created_at", desc=True),
        "Unable to retrieve safety alerts.",
    )


@router.get("/api/safety/patients/{patient_id}/alerts")
def list_patient_safety_alerts(patient_id: str, current_user: Any = Depends(get_current_user)):
    require_role(current_user, "doctor")
    ensure_patient_access(patient_id, current_user, consent_required=True)
    return select_many(
        supabase_admin.table("safety_alerts").select("*")
        .eq("patient_id", patient_id).order("created_at", desc=True),
        "Unable to retrieve safety alerts.",
    )
