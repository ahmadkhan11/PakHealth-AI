import hashlib
from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import healthcare
from app.core.auth import get_current_user


class FakeSupabase:
    def __init__(self, result):
        self.result = result
        self.calls = []

    def rpc(self, function_name, parameters):
        self.calls.append((function_name, parameters))
        return SimpleNamespace(
            execute=lambda: SimpleNamespace(data=self.result)
        )

    def table(self, table_name):
        return FakeQuery()


class FakeQuery:
    def select(self, *args):
        return self

    def eq(self, *args):
        return self

    def order(self, *args, **kwargs):
        return self

    def limit(self, *args):
        return self


def make_client(monkeypatch, rpc_result, role="doctor", token_rows=None):
    fake_supabase = FakeSupabase(rpc_result)
    monkeypatch.setattr(healthcare, "supabase_admin", fake_supabase)
    monkeypatch.setattr(
        healthcare,
        "get_patient",
        lambda patient_id: {
            "profile_id": "synthetic-patient-profile",
            "blood_group": "O+",
            "date_of_birth": "2000-01-01",
        },
    )
    monkeypatch.setattr(healthcare, "_profile_name", lambda profile_id: "Synthetic Patient")
    monkeypatch.setattr(
        healthcare,
        "select_many",
        lambda query, message: token_rows if token_rows is not None and "emergency token" in message.lower() else [],
    )
    monkeypatch.setattr(healthcare, "write_audit_log", lambda **kwargs: None)

    app = FastAPI()
    app.include_router(healthcare.router)
    app.dependency_overrides[get_current_user] = lambda: {
        "id": "synthetic-clinician-profile",
        "role": role,
    }

    return TestClient(app), fake_supabase


def test_emergency_access_uses_atomic_token_consumption(monkeypatch):
    client, fake_supabase = make_client(
        monkeypatch,
        [{"token_id": "synthetic-token-id", "patient_id": "synthetic-patient-id"}],
    )
    raw_token = "synthetic-emergency-token-value"

    response = client.post("/api/emergency/access", json={"token": raw_token})

    assert response.status_code == 200
    body = response.json()
    assert body["token_consumed"] is True
    assert body["specific_history_included"] is False
    assert "critical_conditions" in body
    assert fake_supabase.calls == [
        (
            "consume_emergency_token",
            {"p_token_hash": hashlib.sha256(raw_token.encode("utf-8")).hexdigest()},
        )
    ]


def test_paramedic_can_consume_emergency_token(monkeypatch):
    client, _ = make_client(
        monkeypatch,
        [{"token_id": "synthetic-token-id", "patient_id": "synthetic-patient-id"}],
        role="paramedic",
    )
    response = client.post("/api/emergency/access", json={"token": "synthetic-emergency-token-value"})
    assert response.status_code == 200
    assert response.json()["access_scope"] == "Minimum emergency summary only"


def test_patient_cannot_consume_emergency_token(monkeypatch):
    client, _ = make_client(monkeypatch, [], role="patient")
    response = client.post("/api/emergency/access", json={"token": "synthetic-emergency-token-value"})
    assert response.status_code == 403


def test_emergency_access_rejects_invalid_token(monkeypatch):
    client, _ = make_client(monkeypatch, [], token_rows=[])
    response = client.post(
        "/api/emergency/access",
        json={"token": "synthetic-emergency-token-value"},
    )
    assert response.status_code == 403
    assert "invalid" in response.json()["detail"].lower()


def test_emergency_access_rejects_expired_token(monkeypatch):
    client, _ = make_client(
        monkeypatch,
        [],
        token_rows=[{"expires_at": "2020-01-01T00:00:00+00:00", "revoked_at": None}],
    )
    response = client.post("/api/emergency/access", json={"token": "synthetic-emergency-token-value"})
    assert response.status_code == 403
    assert "expired" in response.json()["detail"].lower()


def test_emergency_access_rejects_reused_token(monkeypatch):
    client, _ = make_client(
        monkeypatch,
        [],
        token_rows=[{
            "expires_at": "2099-01-01T00:00:00+00:00",
            "revoked_at": "2026-01-01T00:00:00+00:00",
            "consumed_at": "2026-01-01T00:00:00+00:00",
        }],
    )
    response = client.post("/api/emergency/access", json={"token": "synthetic-emergency-token-value"})
    assert response.status_code == 403
    assert "already been used" in response.json()["detail"].lower()
