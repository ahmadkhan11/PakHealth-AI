from app.core.security import decrypt_cnic, encrypt_cnic, format_cnic


def test_cnic_encrypt_roundtrip():
    token = encrypt_cnic("3520212345671")
    assert token != "35202-1234567-1"
    assert decrypt_cnic(token) == "35202-1234567-1"
    assert format_cnic("35202-1234567-1") == "35202-1234567-1"
    assert decrypt_cnic("not-a-token") is None
