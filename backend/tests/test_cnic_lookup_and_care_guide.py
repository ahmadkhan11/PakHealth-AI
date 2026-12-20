from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import ai as ai_api
from app.api import doctors
from app.core.auth import get_current_user


def test_cnic_lookup_rejects_patient():
    app = FastAPI()
    app.include_router(doctors.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "patient-1", "role": "patient"}
    client = TestClient(app)
    response = client.post("/api/doctors/patients/lookup", json={"cnic": "35202-1234567-1"})
    assert response.status_code == 403


def test_cnic_lookup_returns_safe_patient_fields(monkeypatch):
    monkeypatch.setattr(
        doctors,
        "lookup_patient_for_doctor",
        lambda cnic, doctor_id: {
            "patient_id": "pat-1",
            "full_name": "Synthetic Test Patient",
            "cnic_last4": "5671",
            "blood_group": "B+",
            "date_of_birth": "1994-04-12",
            "specific_history_visible": True,
        },
    )
    app = FastAPI()
    app.include_router(doctors.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "doctor-1", "role": "doctor"}
    client = TestClient(app)
    response = client.post("/api/doctors/patients/lookup", json={"cnic": "35202-1234567-1"})
    assert response.status_code == 200
    body = response.json()
    assert body["patient_id"] == "pat-1"
    assert body["cnic_last4"] == "5671"
    assert "cnic" not in body


def test_patient_care_guide_uses_chart(monkeypatch):
    monkeypatch.setattr(ai_api.settings, "ai_demo_mode", True)
    monkeypatch.setattr(
        ai_api,
        "load_own_chart_context",
        lambda user: {"records": [{"id": "rec-1", "title": "Hypertension review"}]},
    )
    monkeypatch.setattr(
        ai_api,
        "generate_care_guide",
        lambda chart, audience: {
            "conditions": ["Hypertension"],
            "recovery_notes": ["Keep a home blood-pressure log."],
            "exercise_plan": ["Walk most days if your clinician agrees."],
            "medicine_considerations": [],
            "questions_for_clinician": ["Should home readings change follow-up?"],
            "disclaimer": "Educational guidance only.",
        },
    )
    app = FastAPI()
    app.include_router(ai_api.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "patient-1", "role": "patient"}
    client = TestClient(app)
    response = client.post("/api/ai/me/care-guide")
    assert response.status_code == 200
    body = response.json()
    assert body["data"]["conditions"] == ["Hypertension"]
    assert body["saved_to_database"] is False
