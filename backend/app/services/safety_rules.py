"""Deterministic demonstration safety rules.

These rules are versioned, synthetic, and independent of Gemini.
They are not a validated clinical decision-support system.
"""

from __future__ import annotations

from typing import Any


RULESET_VERSION = "pakhealth-demo-safety-v1"

PENICILLIN_ALLERGENS = ("penicillin",)
PENICILLIN_MEDICINES = (
    "amoxicillin",
    "amoxil",
    "ampicillin",
    "augmentin",
    "co-amoxiclav",
    "penicillin",
)
KIDNEY_MARKERS = ("kidney", "ckd", "renal", "nephropathy", "dialysis", "hemodialysis")
RENAL_REVIEW_MEDICINES = (
    "ibuprofen",
    "brufen",
    "diclofenac",
    "naproxen",
    "gentamicin",
    "voltaren",
)
WARFARIN_NAMES = ("warfarin",)
ASPIRIN_NAMES = ("aspirin", "disprin", "acetylsalicylic")

DISCLAIMER = (
    "Demonstration rule only. This is not a diagnosis, not a validated clinical "
    "decision-support result, and not a treatment instruction. A qualified clinician "
    "must review the source records."
)


def _text(value: Any) -> str:
    return str(value or "").strip().lower()


def _contains_any(haystack: str, needles: tuple[str, ...]) -> bool:
    return any(needle in haystack for needle in needles)


def _medicine_names(records: list[dict], prescriptions: list[dict]) -> list[dict]:
    found: list[dict] = []
    for record in records:
        data = record.get("record_data") or {}
        medicines = data.get("medications") or data.get("medicines") or []
        review = data.get("review") or {}
        if not medicines:
            medicines = review.get("medications") or []
        for item in medicines:
            name = item.get("name") or item.get("medicine_name") or ""
            if name:
                found.append({
                    "name": name,
                    "record_id": str(record.get("id")),
                    "source": "medical_record",
                })
    for prescription in prescriptions:
        for item in prescription.get("items") or []:
            name = item.get("medicine_name") or ""
            if name:
                found.append({
                    "name": name,
                    "record_id": str(prescription.get("medical_record_id") or prescription.get("id")),
                    "source": "prescription",
                })
    return found


def _record_text(record: dict) -> str:
    data = record.get("record_data") or {}
    return " ".join([
        _text(record.get("title")),
        _text(record.get("description")),
        _text(record.get("record_category")),
        _text(data),
    ])


def evaluate_safety_rules(
    *,
    allergies: list[dict],
    records: list[dict],
    labs: list[dict],
    prescriptions: list[dict] | None = None,
) -> dict[str, Any]:
    prescriptions = prescriptions or []
    alerts: list[dict[str, Any]] = []
    medicines = _medicine_names(records, prescriptions)

    active_allergies = [
        item for item in allergies
        if item.get("is_active", True)
    ]
    penicillin_allergy = next(
        (
            item for item in active_allergies
            if _contains_any(_text(item.get("allergen")), PENICILLIN_ALLERGENS)
        ),
        None,
    )
    penicillin_meds = [
        item for item in medicines
        if _contains_any(_text(item["name"]), PENICILLIN_MEDICINES)
    ]
    if penicillin_allergy and penicillin_meds:
        alerts.append({
            "rule_id": "PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1",
            "rule_version": RULESET_VERSION,
            "severity": "critical",
            "urgency": "urgent",
            "title": "Possible penicillin-group allergy conflict",
            "explanation": (
                "A recorded penicillin allergy and a penicillin-group medicine "
                "appear in the synthetic chart. Clinician review is required."
            ),
            "evidence": {
                "allergy": penicillin_allergy.get("allergen"),
                "medicines": [item["name"] for item in penicillin_meds],
            },
            "source_record_ids": [str(penicillin_allergy.get("id"))]
            + [item["record_id"] for item in penicillin_meds],
        })

    kidney_records = [
        record for record in records
        if _contains_any(_record_text(record), KIDNEY_MARKERS)
    ]
    renal_meds = [
        item for item in medicines
        if _contains_any(_text(item["name"]), RENAL_REVIEW_MEDICINES)
    ]
    if kidney_records and renal_meds:
        alerts.append({
            "rule_id": "PH-SAFE-RENAL-MEDICATION-v1",
            "rule_version": RULESET_VERSION,
            "severity": "high",
            "urgency": "urgent",
            "title": "Medicine flagged for renal review",
            "explanation": (
                "The synthetic chart contains kidney-related history and a medicine "
                "on the demonstration renal-review list."
            ),
            "evidence": {
                "kidney_records": [record.get("title") for record in kidney_records],
                "medicines": [item["name"] for item in renal_meds],
            },
            "source_record_ids": [str(record.get("id")) for record in kidney_records]
            + [item["record_id"] for item in renal_meds],
        })

    hba1c_rows = []
    for lab in labs:
        if "hba1c" in _text(lab.get("test_name")).replace(" ", ""):
            value = lab.get("value_numeric")
            try:
                numeric = float(value) if value is not None else None
            except (TypeError, ValueError):
                numeric = None
            if numeric is not None:
                hba1c_rows.append({
                    "id": str(lab.get("id")),
                    "value": numeric,
                    "measured_at": str(lab.get("measured_at") or ""),
                })
    hba1c_rows.sort(key=lambda item: item["measured_at"])
    if len(hba1c_rows) >= 2 and hba1c_rows[-1]["value"] > hba1c_rows[-2]["value"]:
        alerts.append({
            "rule_id": "PH-SAFE-HBA1C-TREND-v1",
            "rule_version": RULESET_VERSION,
            "severity": "medium",
            "urgency": "review",
            "title": "HbA1c values increased between the last two results",
            "explanation": (
                "The latest synthetic HbA1c value is higher than the previous value. "
                "This is a trend flag for clinician review, not a diagnosis."
            ),
            "evidence": {
                "previous": hba1c_rows[-2],
                "latest": hba1c_rows[-1],
            },
            "source_record_ids": [hba1c_rows[-2]["id"], hba1c_rows[-1]["id"]],
        })

    warfarin = [item for item in medicines if _contains_any(_text(item["name"]), WARFARIN_NAMES)]
    aspirin = [item for item in medicines if _contains_any(_text(item["name"]), ASPIRIN_NAMES)]
    if warfarin and aspirin:
        alerts.append({
            "rule_id": "PH-SAFE-DDI-WARFARIN-ASPIRIN-v1",
            "rule_version": RULESET_VERSION,
            "severity": "critical",
            "urgency": "urgent",
            "title": "Warfarin and aspirin appear together",
            "explanation": (
                "The synthetic chart lists both warfarin and aspirin. "
                "This demonstration interaction flag requires clinician review."
            ),
            "evidence": {
                "warfarin": [item["name"] for item in warfarin],
                "aspirin": [item["name"] for item in aspirin],
            },
            "source_record_ids": [item["record_id"] for item in warfarin + aspirin],
        })

    return {
        "ruleset_version": RULESET_VERSION,
        "alerts": alerts,
        "records_reviewed": len(records) + len(labs) + len(allergies),
        "disclaimer": DISCLAIMER,
        "clinician_review_required": True,
    }
