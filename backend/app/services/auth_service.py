import logging

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.database.client import supabase_admin
from app.schemas.auth import (
    LoginRequest,
    PasswordResetRequest,
    RefreshRequest,
    StaffRegistrationRequest,
)

logger = logging.getLogger(__name__)


def _auth_headers() -> dict[str, str]:
    return {
        "apikey": settings.supabase_publishable_key.get_secret_value(),
        "Content-Type": "application/json",
    }


def _profile_for_user(user_id: str) -> dict:
    try:
        profile = (
            supabase_admin.table("profiles")
            .select("id, full_name, role")
            .eq("id", user_id)
            .limit(1)
            .execute()
        )
    except Exception as exc:
        logger.exception("Unable to retrieve application profile.")
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve user profile.",
        ) from exc

    if not profile.data:
        raise HTTPException(
            status_code=403,
            detail="Application profile not found.",
        )
    return profile.data[0]


def _session_from_auth_payload(auth_data: dict) -> dict:
    try:
        auth_user = auth_data["user"]
        access_token = auth_data["access_token"]
        if not access_token or not auth_user.get("id"):
            raise ValueError("Incomplete authentication response.")
    except (ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=502,
            detail="Invalid response from authentication service.",
        )

    user_profile = _profile_for_user(str(auth_user["id"]))
    return {
        "access_token": access_token,
        "refresh_token": auth_data["refresh_token"],
        "token_type": "bearer",
        "expires_in": auth_data["expires_in"],
        "user": {
            "id": user_profile["id"],
            "full_name": user_profile["full_name"],
            "email": auth_user["email"],
            "role": user_profile["role"],
        },
    }


def login_user(payload: LoginRequest) -> dict:
    auth_url = (
        f"{settings.supabase_url.rstrip('/')}"
        "/auth/v1/token?grant_type=password"
    )

    try:
        response = httpx.post(
            auth_url,
            headers=_auth_headers(),
            json={
                "email": payload.email,
                "password": payload.password.get_secret_value(),
            },
            timeout=15,
        )
    except httpx.RequestError as exc:
        logger.error("Supabase Auth service is unavailable.")
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from exc

    if response.status_code in (400, 401):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    if response.status_code == 429:
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts. Please try again later.",
        )

    if response.status_code >= 500:
        raise HTTPException(
            status_code=503,
            detail="Authentication service temporarily unavailable.",
        )

    if not response.is_success:
        logger.error(
            "Unexpected Supabase Auth response: %s",
            response.status_code,
        )
        raise HTTPException(
            status_code=502,
            detail="Authentication request could not be completed.",
        )

    try:
        auth_data = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=502,
            detail="Invalid response from authentication service.",
        ) from exc

    return _session_from_auth_payload(auth_data)


def refresh_session(payload: RefreshRequest) -> dict:
    auth_url = (
        f"{settings.supabase_url.rstrip('/')}"
        "/auth/v1/token?grant_type=refresh_token"
    )
    try:
        response = httpx.post(
            auth_url,
            headers=_auth_headers(),
            json={"refresh_token": payload.refresh_token},
            timeout=15,
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from exc

    if response.status_code in (400, 401):
        raise HTTPException(
            status_code=401,
            detail="Refresh token is invalid or expired.",
        )
    if response.status_code >= 500:
        raise HTTPException(
            status_code=503,
            detail="Authentication service temporarily unavailable.",
        )
    if not response.is_success:
        raise HTTPException(
            status_code=502,
            detail="Authentication request could not be completed.",
        )
    try:
        auth_data = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=502,
            detail="Invalid response from authentication service.",
        ) from exc
    return _session_from_auth_payload(auth_data)


def request_password_reset(payload: PasswordResetRequest) -> dict:
    recover_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/recover"
    try:
        response = httpx.post(
            recover_url,
            headers=_auth_headers(),
            json={"email": payload.email},
            timeout=15,
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from exc

    if response.status_code >= 500:
        raise HTTPException(
            status_code=503,
            detail="Authentication service temporarily unavailable.",
        )

    # Do not reveal whether the email exists.
    return {
        "status": "accepted",
        "message": (
            "If an account exists for that email, a password-reset message was requested "
            "from Supabase Auth. Complete the reset from the email link. This API does not "
            "accept a new password directly."
        ),
    }


def logout_user(access_token: str) -> dict:
    logout_url = f"{settings.supabase_url.rstrip('/')}/auth/v1/logout"
    try:
        response = httpx.post(
            logout_url,
            headers={
                **_auth_headers(),
                "Authorization": f"Bearer {access_token}",
            },
            timeout=15,
        )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from exc

    if response.status_code in (401, 403):
        return {
            "status": "local_session_only",
            "revoked": False,
            "message": "The access token was already invalid. Local session data should still be cleared.",
        }
    if response.status_code >= 500:
        raise HTTPException(
            status_code=503,
            detail="Authentication service temporarily unavailable.",
        )
    if not response.is_success and response.status_code != 204:
        raise HTTPException(
            status_code=502,
            detail="Logout could not be completed with the authentication service.",
        )
    return {
        "status": "logged_out",
        "revoked": True,
        "message": "Supabase Auth accepted the logout request for this access token.",
    }


def register_staff(payload: StaffRegistrationRequest, actor: dict) -> dict:
    if str(actor.get("role")) != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only an administrator can create doctor or paramedic accounts.",
        )

    user_id = None
    try:
        auth_response = supabase_admin.auth.admin.create_user({
            "email": payload.email,
            "password": payload.password.get_secret_value(),
            "email_confirm": True,
            "user_metadata": {
                "full_name": payload.full_name,
                "role": payload.role,
            },
        })
        user_id = str(auth_response.user.id)
        supabase_admin.table("profiles").insert({
            "id": user_id,
            "full_name": payload.full_name,
            "role": payload.role,
        }).execute()
    except HTTPException:
        raise
    except Exception as exc:
        if user_id:
            try:
                supabase_admin.auth.admin.delete_user(user_id)
            except Exception:
                logger.exception("Unable to roll back staff auth user.")
        raise HTTPException(
            status_code=503,
            detail="Unable to create the staff account.",
        ) from exc

    return {
        "profile_id": user_id,
        "email": payload.email,
        "role": payload.role,
        "status": "created",
        "message": "Staff account created by an administrator. Public registration remains patient-only.",
    }
