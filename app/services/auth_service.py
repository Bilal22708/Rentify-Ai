"""Registration, login, refresh-token rotation and logout."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ConflictError, UnauthorizedError, ValidationAppError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.user import RefreshToken, User
from app.repositories.user_repo import UserRepository


def _as_utc(value: datetime) -> datetime:
    """Normalize a datetime to UTC, treating naive values as UTC (SQLite compatibility)."""
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def _issue_tokens(self, user: User) -> dict:
        access = create_access_token(user.id)
        refresh, jti, expires_at = create_refresh_token(user.id)
        self.db.add(
            RefreshToken(
                user_id=user.id,
                jti=jti,
                token_hash=hash_token(refresh),
                expires_at=expires_at,
            )
        )
        self.db.flush()
        return {
            "access_token": access,
            "refresh_token": refresh,
            "token_type": "bearer",
            "expires_in": settings.access_token_expire_minutes * 60,
        }

    def register(self, *, email: str, password: str, full_name: str) -> tuple[User, dict]:
        if self.users.get_by_email(email) is not None:
            raise ConflictError("An account with this email already exists.")
        if len(password) < 8:
            raise ValidationAppError("Password must be at least 8 characters long.")
        user = self.users.create(email=email, password_hash=hash_password(password), full_name=full_name)
        tokens = self._issue_tokens(user)
        self.db.commit()
        return user, tokens

    def login(self, *, email: str, password: str) -> tuple[User, dict]:
        user = self.users.get_by_email(email)
        if user is None or not verify_password(password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.")
        if not user.is_active:
            raise UnauthorizedError("This account is inactive.")
        tokens = self._issue_tokens(user)
        self.db.commit()
        return user, tokens

    def refresh(self, refresh_token: str) -> tuple[User, dict]:
        payload = decode_token(refresh_token, expected_type="refresh")
        jti = payload.get("jti")
        stored = self.db.scalar(select(RefreshToken).where(RefreshToken.jti == jti))
        if (
            stored is None
            or stored.user_id != payload["sub"]
            or stored.token_hash != hash_token(refresh_token)
            or stored.revoked_at is not None
            or _as_utc(stored.expires_at) < datetime.now(UTC)
        ):
            raise UnauthorizedError("Refresh token is invalid or has already been used.")
        user = self.users.get(stored.user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("User account is inactive or no longer exists.")
        stored.revoked_at = datetime.now(UTC)
        tokens = self._issue_tokens(user)
        self.db.commit()
        return user, tokens

    def logout(self, refresh_token: str) -> None:
        payload = decode_token(refresh_token, expected_type="refresh")
        stored = self.db.scalar(select(RefreshToken).where(RefreshToken.jti == payload.get("jti")))
        if stored is not None and stored.token_hash == hash_token(refresh_token):
            stored.revoked_at = datetime.now(UTC)
            self.db.commit()
