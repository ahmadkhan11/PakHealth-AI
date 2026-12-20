"""Opt-in live Gemini tests using a synthetic document only.

Requires:
- PAKHEALTH_LIVE_TESTS=1
- PAKHEALTH_NON_PRODUCTION=1
- PAKHEALTH_LIVE_GEMINI=1
- AI_DEMO_MODE=true
- a non-placeholder GEMINI_API_KEY
- PAKHEALTH_LIVE_DEMO_EMAIL / PAKHEALTH_LIVE_DEMO_PASSWORD for a patient with is_demo=true

These tests have not been executed as part of repository preparation.
Do not upload real patient documents.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from live_support import (
    api_client,
    auth_headers,
    cleanup_demo_artifacts,
    gemini_tests_enabled,
    live_tests_enabled,
    login,
    optional_account,
    require_gemini_guards,
)


pytestmark = pytest.mark.skipif(
    not live_tests_enabled() or not gemini_tests_enabled(),
    reason="Live Gemini tests are opt-in. Set PAKHEALTH_LIVE_TESTS=1 and PAKHEALTH_LIVE_GEMINI=1.",
)

SAMPLE = Path(__file__).resolve().parent / "samples" / "synthetic_lab_report.pdf"


@pytest.fixture(scope="module")
def gemini_context():
    require_gemini_guards()
    account = optional_account("PAKHEALTH_LIVE_DEMO_EMAIL", "PAKHEALTH_LIVE_DEMO_PASSWORD")
    if not account:
        pytest.skip("Set PAKHEALTH_LIVE_DEMO_EMAIL and PAKHEALTH_LIVE_DEMO_PASSWORD.")

    client = api_client()
    session = login(client, account[0], account[1])
    assert session["user"]["role"] == "patient"
    profile = client.get("/api/patients/me/profile", headers=auth_headers(session))
    assert profile.status_code == 200, profile.text
    context = {
        "client": client,
        "session": session,
        "patient_id": profile.json()["patient_id"],
        "record_ids": [],
        "draft_ids": [],
    }
    try:
        yield context
    finally:
        cleanup_demo_artifacts(
            patient_id=context["patient_id"],
            record_ids=context["record_ids"],
            draft_ids=context["draft_ids"],
        )
        client.close()


def test_live_gemini_extract_and_confirm_synthetic_report(gemini_context):
    client = gemini_context["client"]
    headers = auth_headers(gemini_context["session"])
    assert SAMPLE.exists()
    with SAMPLE.open("rb") as handle:
        extracted = client.post(
            "/api/ai/extract-report",
            headers=headers,
            files={"file": ("synthetic_lab_report.pdf", handle, "application/pdf")},
        )
    assert extracted.status_code == 200, extracted.text
    payload = extracted.json()
    assert payload["medical_record_saved"] is False
    assert payload["review_required"] is True
    draft_id = payload["draft_id"]
    gemini_context["draft_ids"].append(draft_id)
    draft = payload["draft"]
    extraction = (
        ((draft.get("medical_record") or {}).get("record_data") or {}).get("extraction")
        or {}
    )
    lab_results = []
    for item in extraction.get("lab_results") or []:
        result = item.get("result") or item.get("value_text") or item.get("value_numeric")
        if not item.get("test_name") or result in (None, ""):
            continue
        lab_results.append({
            "test_name": item["test_name"],
            "result": str(result),
            "unit": item.get("unit"),
            "reference_range": item.get("reference_range") if isinstance(item.get("reference_range"), str) else None,
            "reported_flag": item.get("reported_flag"),
            "source_text": item.get("source_text") or "",
        })

    confirm_body = {
        "draft_id": draft_id,
        "document_type": extraction.get("document_type") or "lab_report",
        "patient_name": extraction.get("patient_name"),
        "report_date": extraction.get("report_date"),
        "facility_name": extraction.get("facility_name"),
        "history_layer": "specific",
        "lab_results": lab_results,
        "medications": extraction.get("medications") or [],
        "other_fields": extraction.get("other_fields") or [],
        "uncertain_items": extraction.get("uncertain_items") or draft.get("uncertain_items") or [],
        "patient_confirmed": True,
    }
    confirmed = client.post("/api/ai/review-report", headers=headers, json=confirm_body)
    assert confirmed.status_code == 200, confirmed.text
    data = confirmed.json()["data"]
    record = data.get("medical_record") or {}
    record_id = record.get("id")
    assert record_id
    gemini_context["record_ids"].append(record_id)
    assert data.get("verification_status") == "pending" or record.get("verification_status") == "pending"

    reused = client.post("/api/ai/review-report", headers=headers, json=confirm_body)
    assert reused.status_code in (409, 503)
