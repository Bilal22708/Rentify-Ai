"""User profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.repositories.user_repo import UserRepository
from app.schemas.user import UserOut, UserUpdate

router = APIRouter()


@router.get("/me", response_model=ApiResponse[UserOut])
def get_me(current_user: CurrentUser):
    return ok(UserOut.model_validate(current_user))


@router.patch("/me", response_model=ApiResponse[UserOut])
def update_me(db: DbSession, current_user: CurrentUser, payload: UserUpdate):
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    db.add(current_user)
    db.commit()
    return ok(UserOut.model_validate(UserRepository(db).get(current_user.id)))
