from types import SimpleNamespace

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.api import auth as auth_api
from app.core.auth import get_current_user
from app.schemas.auth import PasswordResetRequest, RefreshRequest, StaffRegistrationRequest
from app.services import auth_service


def test_refresh_rejects_invalid_token(monkeypatch):
    monkeypatch.setattr(
        auth_service.httpx,
        "post",
        lambda *args, **kwargs: SimpleNamespace(status_code=401, is_success=False),
    )
    try:
        auth_service.refresh_session(RefreshRequest(refresh_token="synthetic-refresh-token"))
        assert False, "expected HTTPException"
    except HTTPException as exc:
        assert exc.status_code == 401


def test_password_reset_does_not_reveal_account_existence(monkeypatch):
    monkeypatch.setattr(
        auth_service.httpx,
        "post",
        lambda *args, **kwargs: SimpleNamespace(status_code=200, is_success=True),
    )
    result = auth_service.request_password_reset(PasswordResetRequest(email="nobody@example.com"))
    assert result["status"] == "accepted"
    assert "If an account exists" in result["message"]


def test_staff_registration_requires_admin():
    payload = StaffRegistrationRequest(
        full_name="Synthetic Doctor",
        email="doctor@example.com",
        password="synthetic-password",
        role="doctor",
    )
    try:
        auth_service.register_staff(payload, {"id": "patient-1", "role": "patient"})
        assert False, "expected HTTPException"
    except HTTPException as exc:
        assert exc.status_code == 403


def test_staff_endpoint_rejects_patient(monkeypatch):
    app = FastAPI()
    app.include_router(auth_api.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "patient-1", "role": "patient"}
    client = TestClient(app)
    response = client.post(
        "/api/auth/staff",
        json={
            "full_name": "Synthetic Doctor",
            "email": "doctor@example.com",
            "password": "synthetic-password",
            "role": "doctor",
        },
    )
    assert response.status_code == 403
