from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.api import healthcare
from app.core.auth import get_current_user
from app.services import record_review_service


PENDING = {
    "id": "rec-pending",
    "patient_id": "pat-1",
    "history_layer": "general",
    "verification_status": "pending",
    "created_by": "patient-profile",
    "title": "Synthetic pending record",
}


def make_client(monkeypatch, user):
    app = FastAPI()
    app.include_router(healthcare.router)
    app.dependency_overrides[get_current_user] = lambda: user
    return TestClient(app)


def test_pending_list_requires_doctor(monkeypatch):
    client = make_client(monkeypatch, {"id": "patient-profile", "role": "patient"})
    response = client.get("/api/medical-records/patients/pat-1/pending")
    assert response.status_code == 403


def test_verify_blocks_self_created_record(monkeypatch):
    monkeypatch.setattr(record_review_service, "get_record", lambda record_id: {**PENDING, "created_by": "doctor-1"})
    client = make_client(monkeypatch, {"id": "doctor-1", "role": "doctor"})
    response = client.post("/api/medical-records/rec-pending/verify")
    assert response.status_code == 403


def test_verify_blocks_already_verified(monkeypatch):
    monkeypatch.setattr(
        record_review_service,
        "get_record",
        lambda record_id: {**PENDING, "verification_status": "verified"},
    )
    client = make_client(monkeypatch, {"id": "doctor-1", "role": "doctor"})
    response = client.post("/api/medical-records/rec-pending/verify")
    assert response.status_code == 409


def test_specific_pending_requires_consent(monkeypatch):
    monkeypatch.setattr(
        record_review_service,
        "get_record",
        lambda record_id: {**PENDING, "history_layer": "specific"},
    )

    def deny(*args, **kwargs):
        raise HTTPException(status_code=403, detail="Active patient consent is required for this information.")

    monkeypatch.setattr(record_review_service, "ensure_patient_access", deny)
    client = make_client(monkeypatch, {"id": "doctor-1", "role": "doctor"})
    response = client.post("/api/medical-records/rec-pending/verify")
    assert response.status_code == 403


def test_verify_success_writes_audit(monkeypatch):
    audits = []
    monkeypatch.setattr(record_review_service, "get_record", lambda record_id: PENDING)
    monkeypatch.setattr(record_review_service, "ensure_patient_access", lambda *args, **kwargs: ({"id": "pat-1"}, True))
    monkeypatch.setattr(
        record_review_service,
        "update_one",
        lambda table, payload, filters, message: {**PENDING, **payload},
    )
    monkeypatch.setattr(record_review_service, "write_audit_log", lambda **kwargs: audits.append(kwargs))
    client = make_client(monkeypatch, {"id": "doctor-1", "role": "doctor"})
    response = client.post("/api/medical-records/rec-pending/verify")
    assert response.status_code == 200
    assert response.json()["verification_status"] == "verified"
    assert audits[0]["action"] == "medical_record_verified"


def test_reject_pending_record(monkeypatch):
    monkeypatch.setattr(record_review_service, "get_record", lambda record_id: PENDING)
    monkeypatch.setattr(record_review_service, "ensure_patient_access", lambda *args, **kwargs: ({"id": "pat-1"}, True))
    monkeypatch.setattr(
        record_review_service,
        "update_one",
        lambda table, payload, filters, message: {**PENDING, **payload},
    )
    monkeypatch.setattr(record_review_service, "write_audit_log", lambda **kwargs: None)
    client = make_client(monkeypatch, {"id": "doctor-1", "role": "doctor"})
    response = client.post("/api/medical-records/rec-pending/reject", json={"reason": "Illegible synthetic scan"})
    assert response.status_code == 200
    assert response.json()["verification_status"] == "rejected"
