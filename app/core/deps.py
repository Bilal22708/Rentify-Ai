"""FastAPI dependencies for authentication and database sessions."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.errors import ForbiddenError, UnauthorizedError
from app.core.security import decode_token
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.repositories.user_repo import UserRepository

DbSession = Annotated[Session, Depends(get_db)]
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


def get_current_user(db: DbSession, token: Annotated[str | None, Depends(oauth2_scheme)]) -> User:
    if not token:
        raise UnauthorizedError("Authentication is required.")
    payload = decode_token(token, expected_type="access")
    user = UserRepository(db).get(payload["sub"])
    if user is None or not user.is_active:
        raise UnauthorizedError("User account is inactive or no longer exists.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_current_admin(current_user: CurrentUser) -> User:
    if current_user.role != UserRole.ADMIN.value:
        raise ForbiddenError("Administrator access required.")
    return current_user


CurrentAdmin = Annotated[User, Depends(get_current_admin)]
