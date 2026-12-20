from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.testclient import TestClient

from app.api.patients import router as patients_router
from app.main import request_validation_handler


def test_short_password_returns_clear_registration_error():
    app = FastAPI()
    app.add_exception_handler(RequestValidationError, request_validation_handler)
    app.include_router(patients_router)
    client = TestClient(app)
    response = client.post(
        "/api/patients/register",
        json={
            "full_name": "Synthetic Patient",
            "email": "short.password@pakhealth.demo",
            "password": "short",
            "cnic": "35202-1234567-1",
        },
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "Password must be at least 10 characters."
