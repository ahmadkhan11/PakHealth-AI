"""Helpers for opt-in live tests.

These helpers never print secrets, tokens, or passwords.
Live tests must target a non-production project only.
"""

from __future__ import annotations

import hashlib
import os
import secrets
import uuid
from typing import Any

import httpx
import pytest


API_BASE = os.getenv("PAKHEALTH_API_BASE", "http://127.0.0.1:8000").rstrip("/")
EMAIL_PREFIX = "pakhealth-live-"
PLACEHOLDER_MARKERS = (
    "YOUR-PROJECT",
    "YOUR_PUBLISHABLE",
    "YOUR_SECRET",
    "YOUR_",
    "replace_with",
)


def live_tests_enabled() -> bool:
    return os.getenv("PAKHEALTH_LIVE_TESTS") == "1"


def non_production_confirmed() -> bool:
    return os.getenv("PAKHEALTH_NON_PRODUCTION") == "1"


def gemini_tests_enabled() -> bool:
    return os.getenv("PAKHEALTH_LIVE_GEMINI") == "1"


def require_live_guards() -> None:
    if not live_tests_enabled():
        pytest.skip("Live tests are opt-in. Set PAKHEALTH_LIVE_TESTS=1.")
    if not non_production_confirmed():
        pytest.skip(
            "Confirm the target is a non-production project by setting "
            "PAKHEALTH_NON_PRODUCTION=1."
        )
    assert_non_placeholder_credentials()


def assert_non_placeholder_credentials() -> None:
    from app.core.config import settings

    url = settings.supabase_url
    publishable = settings.supabase_publishable_key.get_secret_value()
    secret = settings.supabase_secret_key.get_secret_value()
    jwks = settings.supabase_jwks_url
    cnic_secret = settings.cnic_hash_secret.get_secret_value()

    values = {
        "SUPABASE_URL": url,
        "SUPABASE_PUBLISHABLE_KEY": publishable,
        "SUPABASE_SECRET_KEY": secret,
        "SUPABASE_JWKS_URL": jwks,
        "CNIC_HASH_SECRET": cnic_secret,
    }
    for name, value in values.items():
        if not value or any(marker in value for marker in PLACEHOLDER_MARKERS):
            pytest.fail(
                f"{name} is missing or still a placeholder. "
                "Live tests refuse placeholder credentials."
            )


def require_gemini_guards() -> None:
    require_live_guards()
    if not gemini_tests_enabled():
        pytest.skip("Live Gemini tests are opt-in. Set PAKHEALTH_LIVE_GEMINI=1.")

    from app.core.config import settings

    if not settings.ai_demo_mode:
        pytest.fail("AI_DEMO_MODE must be true before live Gemini tests.")
    key = settings.gemini_api_key.get_secret_value() if settings.gemini_api_key else ""
    if not key or any(marker in key for marker in PLACEHOLDER_MARKERS):
        pytest.fail("GEMINI_API_KEY is missing or still a placeholder.")


def synthetic_email() -> str:
    return f"{EMAIL_PREFIX}{uuid.uuid4().hex}@example.com"


def synthetic_password() -> str:
    return f"Live-{secrets.token_urlsafe(12)}-9a"


def synthetic_cnic() -> str:
    digits = f"{uuid.uuid4().int % 10**13:013d}"
    return f"{digits[:5]}-{digits[5:12]}-{digits[12]}"


def api_client() -> httpx.Client:
    return httpx.Client(base_url=API_BASE, timeout=30)


def auth_headers(session: dict[str, Any]) -> dict[str, str]:
    return {"Authorization": f"Bearer {session['access_token']}"}


def login(client: httpx.Client, email: str, password: str) -> dict[str, Any]:
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload.get("access_token")
    assert payload.get("user", {}).get("role")
    return payload


def optional_account(email_var: str, password_var: str) -> tuple[str, str] | None:
    email = os.getenv(email_var, "").strip()
    password = os.getenv(password_var, "").strip()
    if not email or not password:
        return None
    return email, password


def token_hash(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def cleanup_synthetic_patient(*, email: str, profile_id: str, patient_id: str) -> None:
    """Delete only the synthetic patient created by the live suite."""

    if not email.startswith(EMAIL_PREFIX):
        raise RuntimeError("Refusing to delete an account that was not created by live tests.")

    from app.database.client import supabase_admin

    prescriptions = (
        supabase_admin.table("prescriptions")
        .select("id")
        .eq("patient_id", patient_id)
        .execute()
        .data
        or []
    )
    for prescription in prescriptions:
        supabase_admin.table("prescription_items").delete().eq(
            "prescription_id", prescription["id"]
        ).execute()

    for table in (
        "ai_demo_report_drafts",
        "safety_alerts",
        "lab_results",
        "vital_readings",
        "allergies",
        "prescriptions",
        "medical_records",
        "emergency_tokens",
        "doctor_patient_consents",
        "audit_logs",
    ):
        supabase_admin.table(table).delete().eq("patient_id", patient_id).execute()

    supabase_admin.table("patients").delete().eq("id", patient_id).execute()
    supabase_admin.table("profiles").delete().eq("id", profile_id).execute()
    supabase_admin.auth.admin.delete_user(profile_id)


def cleanup_demo_artifacts(*, patient_id: str, record_ids: list[str], draft_ids: list[str]) -> None:
    """Remove only drafts and records created by the current Gemini live test."""

    from app.database.client import supabase_admin

    for draft_id in draft_ids:
        supabase_admin.table("ai_demo_report_drafts").delete().eq("id", draft_id).eq(
            "patient_id", patient_id
        ).execute()
    for record_id in record_ids:
        supabase_admin.table("lab_results").delete().eq("medical_record_id", record_id).eq(
            "patient_id", patient_id
        ).execute()
        supabase_admin.table("safety_alerts").delete().eq("medical_record_id", record_id).eq(
            "patient_id", patient_id
        ).execute()
        supabase_admin.table("medical_records").delete().eq("id", record_id).eq(
            "patient_id", patient_id
        ).execute()
        supabase_admin.table("audit_logs").delete().eq("resource_id", record_id).eq(
            "patient_id", patient_id
        ).execute()
