from types import SimpleNamespace

from fastapi import HTTPException

from app.services.ai import report_persistence_service as persistence


class _Query:
    def __init__(self, row):
        self.row = row

    def select(self, *_args, **_kwargs):
        return self

    def eq(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def execute(self):
        return SimpleNamespace(data=[self.row] if self.row else [])


def test_signed_in_patient_can_use_report_scanner(monkeypatch):
    monkeypatch.setattr(
        persistence.supabase_admin,
        "table",
        lambda _name: _Query({"id": "profile-1", "role": "patient"}),
    )
    monkeypatch.setattr(
        persistence,
        "get_patient_by_profile",
        lambda _profile_id: {"id": "patient-1"},
    )

    profile_id, patient_id = persistence.ensure_demo_patient({
        "id": "profile-1",
        "role": "patient",
    })

    assert profile_id == "profile-1"
    assert patient_id == "patient-1"


def test_doctor_cannot_use_patient_report_scanner(monkeypatch):
    monkeypatch.setattr(
        persistence.supabase_admin,
        "table",
        lambda _name: _Query({"id": "profile-2", "role": "doctor"}),
    )

    try:
        persistence.ensure_demo_patient({
            "id": "profile-2",
            "role": "doctor",
        })
    except HTTPException as exc:
        assert exc.status_code == 403
        assert exc.detail == "Only a signed-in patient can scan a report."
    else:
        raise AssertionError("Doctor accounts must not use the patient scanner.")
