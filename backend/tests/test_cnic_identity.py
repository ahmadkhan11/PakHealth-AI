from app.core.security import encrypt_cnic
from app.services import cnic_identity


class _FakeUser:
    def __init__(self, metadata):
        self.app_metadata = metadata


class _FakeResponse:
    def __init__(self, metadata):
        self.user = _FakeUser(metadata)


def test_load_patient_cnic_falls_back_to_auth_metadata(monkeypatch):
    token = encrypt_cnic("35202-1234567-1")

    monkeypatch.setattr(cnic_identity, "_cnic_from_patient_row", lambda patient_id: None)
    monkeypatch.setattr(
        cnic_identity.supabase_admin.auth.admin,
        "get_user_by_id",
        lambda profile_id: _FakeResponse({"cnic_ciphertext": token}),
    )

    recovered = cnic_identity.load_patient_cnic({
        "id": "pat-1",
        "profile_id": "profile-1",
    })
    assert recovered == "35202-1234567-1"


def test_load_patient_cnic_prefers_patient_row(monkeypatch):
    monkeypatch.setattr(cnic_identity, "_cnic_from_patient_row", lambda patient_id: "35201-2345678-9")
    monkeypatch.setattr(
        cnic_identity,
        "_cnic_from_auth_user",
        lambda profile_id: "00000-0000000-0",
    )

    recovered = cnic_identity.load_patient_cnic({
        "id": "pat-1",
        "profile_id": "profile-1",
    })
    assert recovered == "35201-2345678-9"
