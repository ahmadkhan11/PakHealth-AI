from typing import Any

from app.database.client import supabase_admin
from app.services.healthcare_service import (
    ensure_patient_access,
    get_patient_by_profile,
    require_role,
    select_many,
)


def _profile_name(profile_id: str) -> str:
    rows = select_many(
        supabase_admin.table("profiles").select("full_name").eq("id", profile_id).limit(1),
        "Unable to retrieve profile information.",
    )
    return rows[0].get("full_name", "Patient") if rows else "Patient"


def load_chart_context(patient_id: str, user: dict[str, Any]) -> dict[str, Any]:
    patient, consent = ensure_patient_access(patient_id, user, consent_required=False)
    records_query = (
        supabase_admin.table("medical_records")
        .select(
            "id, history_layer, record_category, title, description, "
            "record_data, verification_status, record_date"
        )
        .eq("patient_id", patient_id)
        .eq("verification_status", "verified")
        .order("record_date", desc=True)
    )
    if user.get("role") == "doctor" and not consent:
        records_query = records_query.eq("history_layer", "general")

    records = select_many(records_query, "Unable to retrieve medical records.")
    allergies: list[dict] = []
    vitals: list[dict] = []
    labs: list[dict] = []
    prescriptions: list[dict] = []

    if consent or user.get("role") == "patient":
        allergies = select_many(
            supabase_admin.table("allergies").select("*").eq("patient_id", patient_id),
            "Unable to retrieve allergies.",
        )
        vitals = select_many(
            supabase_admin.table("vital_readings")
            .select("*")
            .eq("patient_id", patient_id)
            .order("recorded_at", desc=True),
            "Unable to retrieve vital readings.",
        )
        labs = select_many(
            supabase_admin.table("lab_results")
            .select("*")
            .eq("patient_id", patient_id)
            .order("measured_at", desc=True),
            "Unable to retrieve lab results.",
        )
        prescriptions = select_many(
            supabase_admin.table("prescriptions").select("*").eq("patient_id", patient_id),
            "Unable to retrieve prescriptions.",
        )
        for prescription in prescriptions:
            prescription["items"] = select_many(
                supabase_admin.table("prescription_items")
                .select("*")
                .eq("prescription_id", prescription["id"]),
                "Unable to retrieve prescription items.",
            )

    return {
        "patient_id": patient_id,
        "full_name": _profile_name(str(patient.get("profile_id"))),
        "blood_group": patient.get("blood_group"),
        "date_of_birth": patient.get("date_of_birth"),
        "specific_history_visible": consent if user.get("role") == "doctor" else True,
        "records": records,
        "allergies": allergies,
        "vitals": vitals,
        "labs": labs,
        "prescriptions": prescriptions,
    }


def load_own_chart_context(user: dict[str, Any]) -> dict[str, Any]:
    require_role(user, "patient")
    patient = get_patient_by_profile(str(user["id"]))
    return load_chart_context(str(patient["id"]), user)


def chart_to_summary_records(chart: dict[str, Any]) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for row in chart.get("records") or []:
        records.append({
            "record_id": str(row["id"])[:80],
            "record_date": row.get("record_date"),
            "record_type": "medical_record",
            "title": (row.get("title") or "Medical record")[:200],
            "details": {
                "history_layer": row.get("history_layer"),
                "record_category": row.get("record_category"),
                "description": row.get("description"),
                "record_data": row.get("record_data") or {},
            },
        })
    for row in chart.get("labs") or []:
        records.append({
            "record_id": str(row["id"])[:80],
            "record_date": row.get("measured_at"),
            "record_type": "lab_result",
            "title": (row.get("test_name") or "Lab result")[:200],
            "details": {
                "value_numeric": row.get("value_numeric"),
                "value_text": row.get("value_text"),
                "unit": row.get("unit"),
                "is_abnormal": row.get("is_abnormal"),
            },
        })
    for row in chart.get("allergies") or []:
        records.append({
            "record_id": str(row["id"])[:80],
            "record_date": row.get("created_at"),
            "record_type": "allergy",
            "title": (row.get("allergen") or "Allergy")[:200],
            "details": {
                "reaction": row.get("reaction"),
                "severity": row.get("severity"),
                "is_active": row.get("is_active"),
            },
        })
    for row in chart.get("vitals") or []:
        records.append({
            "record_id": str(row["id"])[:80],
            "record_date": row.get("recorded_at"),
            "record_type": "vital_reading",
            "title": (row.get("reading_type") or "Vital reading")[:200],
            "details": {"value": row.get("value"), "unit": row.get("unit")},
        })
    return records[:50]
