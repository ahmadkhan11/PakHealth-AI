from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api import profiles, safety
from app.core.auth import get_current_user


def test_doctor_directory_rejects_doctor(monkeypatch):
    app = FastAPI()
    app.include_router(profiles.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "doctor-1", "role": "doctor"}
    client = TestClient(app)
    response = client.get("/api/doctors/directory")
    assert response.status_code == 403


def test_patient_profile_returns_own_cnic(monkeypatch):
    monkeypatch.setattr(
        profiles,
        "get_patient_by_profile",
        lambda profile_id: {
            "id": "pat-1",
            "profile_id": profile_id,
            "cnic_last4": "6789",
            "blood_group": "O+",
            "date_of_birth": "2000-01-01",
            "emergency_contact_name": "Synthetic Contact",
        },
    )
    monkeypatch.setattr(profiles, "_profile_name", lambda profile_id: "Synthetic Patient")
    monkeypatch.setattr(profiles, "_patient_cnic", lambda patient: "35201-2345678-9")
    app = FastAPI()
    app.include_router(profiles.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "patient-1", "role": "patient"}
    client = TestClient(app)
    response = client.get("/api/patients/me/profile")
    assert response.status_code == 200
    body = response.json()
    assert body["cnic_last4"] == "6789"
    assert body["cnic"] == "35201-2345678-9"
    assert "cnic_lookup_hash" not in body
    assert body["blood_group"] == "O+"


def test_doctor_profile_hides_full_cnic(monkeypatch):
    monkeypatch.setattr(
        profiles,
        "ensure_patient_access",
        lambda patient_id, current_user, consent_required=False: (
            {
                "id": patient_id,
                "profile_id": "patient-1",
                "cnic_last4": "6789",
                "blood_group": "O+",
                "date_of_birth": "2000-01-01",
            },
            True,
        ),
    )
    monkeypatch.setattr(profiles, "_profile_name", lambda profile_id: "Synthetic Patient")
    monkeypatch.setattr(profiles, "_patient_cnic", lambda patient: "35201-2345678-9")
    app = FastAPI()
    app.include_router(profiles.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "doctor-1", "role": "doctor"}
    client = TestClient(app)
    response = client.get("/api/doctors/patients/pat-1/profile")
    assert response.status_code == 200
    body = response.json()
    assert body["cnic_last4"] == "6789"
    assert "cnic" not in body
    assert "cnic_ciphertext" not in body


def test_doctor_safety_requires_consent(monkeypatch):
    def deny(*args, **kwargs):
        from fastapi import HTTPException
        raise HTTPException(status_code=403, detail="Active patient consent is required for this information.")

    monkeypatch.setattr(safety, "ensure_patient_access", deny)
    app = FastAPI()
    app.include_router(safety.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "doctor-1", "role": "doctor"}
    client = TestClient(app)
    response = client.post("/api/safety/patients/pat-1/evaluate")
    assert response.status_code == 403


def test_paramedic_cannot_evaluate_safety(monkeypatch):
    app = FastAPI()
    app.include_router(safety.router)
    app.dependency_overrides[get_current_user] = lambda: {"id": "para-1", "role": "paramedic"}
    client = TestClient(app)
    response = client.post("/api/safety/patients/pat-1/evaluate")
    assert response.status_code == 403
