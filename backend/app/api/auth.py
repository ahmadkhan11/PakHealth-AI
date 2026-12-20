from fastapi import APIRouter, Depends
from fastapi.security import HTTPAuthorizationCredentials

from app.core.auth import bearer_scheme, get_current_user
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    PasswordResetRequest,
    RefreshRequest,
    StaffRegistrationRequest,
)
from app.services.auth_service import (
    login_user,
    logout_user,
    refresh_session,
    register_staff,
    request_password_reset,
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest):
    return login_user(payload)


@router.post("/refresh", response_model=LoginResponse)
def refresh(payload: RefreshRequest):
    return refresh_session(payload)


@router.post("/password-reset")
def password_reset(payload: PasswordResetRequest):
    return request_password_reset(payload)


@router.post("/logout")
def logout(
    current_user: dict = Depends(get_current_user),
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
):
    token = credentials.credentials if credentials else ""
    result = logout_user(token)
    result["user_id"] = current_user.get("id")
    return result


@router.post("/staff")
def create_staff_account(
    payload: StaffRegistrationRequest,
    current_user: dict = Depends(get_current_user),
):
    return register_staff(payload, current_user)


@router.get("/me")
def get_my_profile(
    current_user: dict = Depends(get_current_user),
):
    return {
        "status": "authenticated",
        "user": current_user,
    }
