"""Authentication endpoints."""

from __future__ import annotations

from fastapi import APIRouter, status

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.auth import LoginRequest, RefreshRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserOut
from app.services.auth_service import AuthService

router = APIRouter()


@router.post("/register", response_model=ApiResponse[TokenResponse], status_code=status.HTTP_201_CREATED)
def register(db: DbSession, payload: RegisterRequest):
    user, tokens = AuthService(db).register(
        email=payload.email, password=payload.password, full_name=payload.full_name
    )
    return ok(tokens, "Account created successfully.")


@router.post("/login", response_model=ApiResponse[TokenResponse])
def login(db: DbSession, payload: LoginRequest):
    _user, tokens = AuthService(db).login(email=payload.email, password=payload.password)
    return ok(tokens, "Logged in successfully.")


@router.post("/refresh", response_model=ApiResponse[TokenResponse])
def refresh(db: DbSession, payload: RefreshRequest):
    _user, tokens = AuthService(db).refresh(payload.refresh_token)
    return ok(tokens, "Tokens rotated successfully.")


@router.post("/logout", response_model=ApiResponse[dict])
def logout(db: DbSession, payload: RefreshRequest):
    AuthService(db).logout(payload.refresh_token)
    return ok({"logged_out": True}, "Logged out successfully.")


@router.get("/me", response_model=ApiResponse[UserOut])
def me(current_user: CurrentUser):
    return ok(UserOut.model_validate(current_user))
