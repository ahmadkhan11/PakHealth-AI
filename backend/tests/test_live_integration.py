"""Opt-in live Supabase integration tests.

These tests run only when all of the following are true:
- PAKHEALTH_LIVE_TESTS=1
- PAKHEALTH_NON_PRODUCTION=1
- backend/.env contains non-placeholder non-production credentials
- the FastAPI backend is running

They create one synthetic patient, exercise the live API, and delete only that
patient's rows. They must never target production. They have not been executed
as part of repository preparation.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import pytest

from live_support import (
    API_BASE,
    api_client,
    auth_headers,
    cleanup_synthetic_patient,
    live_tests_enabled,
    login,
    optional_account,
    require_live_guards,
    synthetic_cnic,
    synthetic_email,
    synthetic_password,
    token_hash,
)


pytestmark = pytest.mark.skipif(
    not live_tests_enabled(),
    reason="Live Supabase tests are opt-in. Set PAKHEALTH_LIVE_TESTS=1 against a non-production project.",
)


@pytest.fixture(scope="module")
def live_context():
    require_live_guards()
    client = api_client()
    health = client.get("/health")
    assert health.status_code == 200
    database = client.get("/health/database")
    assert database.status_code == 200, database.text

    email = synthetic_email()
    password = synthetic_password()
    register = client.post(
        "/api/patients/register",
        json={
            "full_name": "Synthetic Live Patient",
            "email": email,
            "password": password,
            "cnic": synthetic_cnic(),
            "blood_group": "O+",
            "date_of_birth": "1994-04-12",
        },
    )
    assert register.status_code == 201, register.text
    registered = register.json()
    assert registered["cnic_last4"]
    assert "cnic" not in registered

    patient_session = login(client, email, password)
    context = {
        "client": client,
        "email": email,
        "password": password,
        "patient_id": registered["patient_id"],
        "profile_id": registered["profile_id"],
        "patient": patient_session,
        "doctor_account": optional_account(
            "PAKHEALTH_LIVE_DOCTOR_EMAIL",
            "PAKHEALTH_LIVE_DOCTOR_PASSWORD",
        ),
        "paramedic_account": optional_account(
            "PAKHEALTH_LIVE_PARAMEDIC_EMAIL",
            "PAKHEALTH_LIVE_PARAMEDIC_PASSWORD",
        ),
        "created": {},
    }
    try:
        yield context
    finally:
        cleanup_synthetic_patient(
            email=email,
            profile_id=registered["profile_id"],
            patient_id=registered["patient_id"],
        )
        client.close()


def _doctor_session(live_context):
    account = live_context["doctor_account"]
    if not account:
        pytest.skip("Set PAKHEALTH_LIVE_DOCTOR_EMAIL and PAKHEALTH_LIVE_DOCTOR_PASSWORD.")
    return login(live_context["client"], account[0], account[1])


def _paramedic_session(live_context):
    account = live_context["paramedic_account"]
    if not account:
        pytest.skip("Set PAKHEALTH_LIVE_PARAMEDIC_EMAIL and PAKHEALTH_LIVE_PARAMEDIC_PASSWORD.")
    return login(live_context["client"], account[0], account[1])


def test_live_health_endpoint():
    require_live_guards()
    with api_client() as client:
        response = client.get("/health")
        assert response.status_code == 200
        db = client.get("/health/database")
        assert db.status_code == 200, db.text


def test_live_patient_registration_login_and_profile(live_context):
    client = live_context["client"]
    headers = auth_headers(live_context["patient"])
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["role"] == "patient"

    profile = client.get("/api/patients/me/profile", headers=headers)
    assert profile.status_code == 200
    body = profile.json()
    assert body["patient_id"] == live_context["patient_id"]
    assert body["cnic_last4"]
    assert "cnic_lookup_hash" not in body
    assert "cnic_ciphertext" not in body


def test_live_medical_record_creation_and_retrieval(live_context):
    client = live_context["client"]
    headers = auth_headers(live_context["patient"])
    created = client.post(
        "/api/medical-records/me",
        headers=headers,
        json={
            "history_layer": "general",
            "record_category": "diagnosis",
            "title": "Synthetic hypertension review",
            "description": "Synthetic live-test record.",
            "record_data": {"medications": [{"name": "Amoxicillin"}]},
            "source_type": "manual",
        },
    )
    assert created.status_code == 200, created.text
    record = created.json()
    assert record["verification_status"] == "pending"
    live_context["created"]["general_record_id"] = record["id"]

    specific = client.post(
        "/api/medical-records/me",
        headers=headers,
        json={
            "history_layer": "specific",
            "record_category": "note",
            "title": "Synthetic specific history note",
            "description": "Must stay hidden without consent.",
            "record_data": {},
            "source_type": "manual",
        },
    )
    assert specific.status_code == 200, specific.text
    live_context["created"]["specific_record_id"] = specific.json()["id"]

    listed = client.get("/api/medical-records/me", headers=headers)
    assert listed.status_code == 200
    ids = {row["id"] for row in listed.json()}
    assert record["id"] in ids
    assert specific.json()["id"] in ids

    allergy = client.post(
        "/api/allergies/me",
        headers=headers,
        json={"allergen": "Penicillin", "reaction": "Rash", "severity": "severe"},
    )
    assert allergy.status_code == 200, allergy.text

    vital = client.post(
        "/api/vitals/me",
        headers=headers,
        json={"reading_type": "pulse", "value": 72, "unit": "bpm"},
    )
    assert vital.status_code == 200, vital.text


def test_live_patient_cannot_use_doctor_operations(live_context):
    client = live_context["client"]
    headers = auth_headers(live_context["patient"])
    pending = client.get("/api/doctors/pending-records", headers=headers)
    assert pending.status_code == 403
    staff = client.post(
        "/api/auth/staff",
        headers=headers,
        json={
            "full_name": "Synthetic Doctor",
            "email": "should-not-create@example.com",
            "password": "synthetic-password",
            "role": "doctor",
        },
    )
    assert staff.status_code == 403


def test_live_consent_grant_and_revocation(live_context):
    doctor = _doctor_session(live_context)
    client = live_context["client"]
    patient_headers = auth_headers(live_context["patient"])
    doctor_headers = auth_headers(doctor)
    doctor_id = doctor["user"]["id"]
    patient_id = live_context["patient_id"]

    before = client.get(
        f"/api/doctors/patients/{patient_id}/timeline",
        headers=doctor_headers,
    )
    assert before.status_code == 200, before.text
    assert before.json()["specific_history_visible"] is False
    assert before.json()["specific_history"] == []

    grant = client.post(f"/api/patients/me/consents/{doctor_id}", headers=patient_headers)
    assert grant.status_code == 200, grant.text

    after = client.get(
        f"/api/doctors/patients/{patient_id}/timeline",
        headers=doctor_headers,
    )
    assert after.status_code == 200
    assert after.json()["specific_history_visible"] is True

    revoke = client.delete(f"/api/patients/me/consents/{doctor_id}", headers=patient_headers)
    assert revoke.status_code == 200, revoke.text

    revoked = client.get(
        f"/api/doctors/patients/{patient_id}/timeline",
        headers=doctor_headers,
    )
    assert revoked.status_code == 200
    assert revoked.json()["specific_history_visible"] is False
    assert revoked.json()["specific_history"] == []

    regrant = client.post(f"/api/patients/me/consents/{doctor_id}", headers=patient_headers)
    assert regrant.status_code == 200, regrant.text


def test_live_doctor_pending_queue_verify_and_reject(live_context):
    doctor = _doctor_session(live_context)
    client = live_context["client"]
    doctor_headers = auth_headers(doctor)
    general_id = live_context["created"].get("general_record_id")
    specific_id = live_context["created"].get("specific_record_id")
    if not general_id or not specific_id:
        pytest.skip("Medical records were not created.")

    grant = client.post(
        f"/api/patients/me/consents/{doctor['user']['id']}",
        headers=auth_headers(live_context["patient"]),
    )
    assert grant.status_code == 200, grant.text

    queue = client.get("/api/doctors/pending-records", headers=doctor_headers)
    assert queue.status_code == 200, queue.text
    queue_ids = {row["id"] for row in queue.json()}
    assert general_id in queue_ids
    assert specific_id in queue_ids

    verified = client.post(f"/api/medical-records/{general_id}/verify", headers=doctor_headers)
    assert verified.status_code == 200, verified.text
    assert verified.json()["verification_status"] == "verified"

    rejected = client.post(
        f"/api/medical-records/{specific_id}/reject",
        headers=doctor_headers,
        json={"reason": "Synthetic live-test rejection"},
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["verification_status"] == "rejected"

    again = client.post(f"/api/medical-records/{general_id}/verify", headers=doctor_headers)
    assert again.status_code == 409


def test_live_paramedic_cannot_read_normal_history(live_context):
    paramedic = _paramedic_session(live_context)
    client = live_context["client"]
    headers = auth_headers(paramedic)
    patient_id = live_context["patient_id"]
    history = client.get(f"/api/medical-records/patients/{patient_id}", headers=headers)
    assert history.status_code == 403
    timeline = client.get(f"/api/doctors/patients/{patient_id}/timeline", headers=headers)
    assert timeline.status_code == 403
    safety = client.post(f"/api/safety/patients/{patient_id}/evaluate", headers=headers)
    assert safety.status_code == 403


def test_live_paramedic_emergency_access_reuse_and_expiry(live_context):
    paramedic = _paramedic_session(live_context)
    client = live_context["client"]
    patient_headers = auth_headers(live_context["patient"])
    paramedic_headers = auth_headers(paramedic)

    created = client.post(
        "/api/emergency/me/tokens",
        headers=patient_headers,
        json={"expires_in_minutes": 15},
    )
    assert created.status_code == 200, created.text
    raw_token = created.json()["emergency_token"]
    assert raw_token
    assert created.json()["use_once"] is True

    consumed = client.post(
        "/api/emergency/access",
        headers=paramedic_headers,
        json={"token": raw_token},
    )
    assert consumed.status_code == 200, consumed.text
    body = consumed.json()
    assert body["specific_history_included"] is False
    assert "specific_history" not in body
    assert body["patient"]["patient_id"] == live_context["patient_id"]
    assert "cnic" not in body["patient"]

    reused = client.post(
        "/api/emergency/access",
        headers=paramedic_headers,
        json={"token": raw_token},
    )
    assert reused.status_code == 403
    assert "already been used" in reused.json()["detail"] or "revoked" in reused.json()["detail"]

    from app.database.client import supabase_admin

    expired_raw = "expired-live-token-" + os.urandom(12).hex()
    supabase_admin.table("emergency_tokens").insert({
        "patient_id": live_context["patient_id"],
        "token_hash": token_hash(expired_raw),
        "expires_at": (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat(),
    }).execute()
    expired = client.post(
        "/api/emergency/access",
        headers=paramedic_headers,
        json={"token": expired_raw},
    )
    assert expired.status_code == 403
    assert "expired" in expired.json()["detail"].lower()


def test_live_safety_rule_evaluation(live_context):
    client = live_context["client"]
    headers = auth_headers(live_context["patient"])
    allergy = client.post(
        "/api/allergies/me",
        headers=headers,
        json={"allergen": "Penicillin", "reaction": "Rash", "severity": "severe"},
    )
    assert allergy.status_code == 200, allergy.text
    record = client.post(
        "/api/medical-records/me",
        headers=headers,
        json={
            "history_layer": "general",
            "record_category": "prescription",
            "title": "Synthetic amoxicillin course",
            "record_data": {"medications": [{"name": "Amoxicillin"}]},
            "source_type": "manual",
        },
    )
    assert record.status_code == 200, record.text
    evaluated = client.post("/api/safety/me/evaluate", headers=headers)
    assert evaluated.status_code == 200, evaluated.text
    body = evaluated.json()
    assert body["demonstration_rules"] is True
    assert body["clinically_validated"] is False
    assert "alerts" in body
    assert any(
        item.get("rule_id") == "PH-SAFE-ALLERGY-PENICILLIN-AMOX-v1"
        for item in body["alerts"]
    )
    alerts = client.get("/api/safety/me/alerts", headers=headers)
    assert alerts.status_code == 200


def test_live_api_base_is_local_or_explicit():
    assert API_BASE.startswith("http://127.0.0.1") or API_BASE.startswith("http://localhost") or os.getenv(
        "PAKHEALTH_ALLOW_REMOTE_API"
    ) == "1"
