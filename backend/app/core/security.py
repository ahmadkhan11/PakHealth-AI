import base64
import hashlib
import hmac
import re

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings


CNIC_PATTERN = re.compile(
    r"^(?:[0-9]{13}|[0-9]{5}-[0-9]{7}-[0-9])$"
)


def normalize_cnic(cnic: str) -> str:
    """Validate Pakistani CNIC format and remove hyphens."""

    cnic = cnic.strip()

    if not CNIC_PATTERN.fullmatch(cnic):
        raise ValueError(
            "Invalid CNIC format. Expected 12345-1234567-1."
        )

    return cnic.replace("-", "")


def hash_cnic(cnic: str) -> str:
    """Generate a deterministic, keyed SHA-256 HMAC."""

    normalized = normalize_cnic(cnic)

    secret = settings.cnic_hash_secret.get_secret_value()

    return hmac.new(
        secret.encode("utf-8"),
        normalized.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def cnic_last4(cnic: str) -> str:
    """Return only the last four CNIC digits."""

    return normalize_cnic(cnic)[-4:]


def format_cnic(cnic: str) -> str:
    """Return a CNIC in 12345-1234567-1 form."""

    digits = normalize_cnic(cnic)
    return f"{digits[:5]}-{digits[5:12]}-{digits[12]}"


def _cnic_fernet() -> Fernet:
    secret = settings.cnic_hash_secret.get_secret_value().encode("utf-8")
    key = base64.urlsafe_b64encode(hashlib.sha256(secret).digest())
    return Fernet(key)


def encrypt_cnic(cnic: str) -> str:
    """Encrypt a CNIC for storage. Lookup still uses the keyed hash."""

    return _cnic_fernet().encrypt(format_cnic(cnic).encode("utf-8")).decode("utf-8")


def decrypt_cnic(token: str | None) -> str | None:
    """Return the formatted CNIC, or None if it cannot be recovered."""

    if not token:
        return None
    try:
        return _cnic_fernet().decrypt(token.encode("utf-8")).decode("utf-8")
    except (InvalidToken, ValueError):
        return None
