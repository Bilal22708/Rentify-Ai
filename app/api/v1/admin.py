"""Administrator endpoints. Requires an account with the ADMIN role."""

from __future__ import annotations

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.core.deps import CurrentAdmin, DbSession
from app.core.errors import ConflictError, NotFoundError
from app.core.responses import ApiResponse, ok
from app.models.booking import Booking
from app.models.enums import BookingStatus, UserRole
from app.models.item import RentalItem
from app.models.user import User
from app.repositories.item_repo import ItemRepository
from app.schemas.booking import BookingOut
from app.schemas.item import ItemOut
from app.schemas.user import UserOut
from app.services.booking_service import BookingService

router = APIRouter()


class AdminUserUpdate(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None


def _meta(page: int, page_size: int, total: int) -> dict:
    return {"page": page, "page_size": page_size, "total": total}


@router.get("/stats", response_model=ApiResponse[dict])
def admin_stats(db: DbSession, _admin: CurrentAdmin):
    def count(statement) -> int:
        return db.scalar(select(func.count()).select_from(statement.subquery())) or 0

    return ok(
        {
            "users": count(select(User)),
            "admins": count(select(User).where(User.role == UserRole.ADMIN.value)),
            "items": count(select(RentalItem)),
            "active_items": count(select(RentalItem).where(RentalItem.is_available.is_(True))),
            "bookings": count(select(Booking)),
            "pending_bookings": count(select(Booking).where(Booking.status == BookingStatus.PENDING.value)),
        }
    )


@router.get("/users", response_model=ApiResponse[list[UserOut]])
def admin_list_users(
    db: DbSession,
    _admin: CurrentAdmin,
    role: UserRole | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    statement = select(User)
    if role is not None:
        statement = statement.where(User.role == role.value)
    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    users = db.scalars(
        statement.order_by(User.created_at.desc()).limit(page_size).offset((page - 1) * page_size)
    ).all()
    return ok([UserOut.model_validate(user) for user in users], meta=_meta(page, page_size, total))


@router.patch("/users/{user_id}", response_model=ApiResponse[UserOut])
def admin_update_user(db: DbSession, admin: CurrentAdmin, user_id: str, payload: AdminUserUpdate):
    user = db.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found.")

    if payload.role is not None:
        if user.role == UserRole.ADMIN.value and payload.role == UserRole.USER:
            remaining = (
                db.scalar(
                    select(func.count())
                    .select_from(User)
                    .where(User.role == UserRole.ADMIN.value, User.id != user.id)
                )
                or 0
            )
            if remaining == 0:
                raise ConflictError("At least one administrator must remain.")
        user.role = payload.role.value

    if payload.is_active is not None:
        if not payload.is_active and user.id == admin.id:
            raise ConflictError("You cannot deactivate your own account.")
        user.is_active = payload.is_active

    db.add(user)
    db.commit()
    db.refresh(user)
    return ok(UserOut.model_validate(user), "User updated.")


@router.get("/items", response_model=ApiResponse[list[ItemOut]])
def admin_list_items(
    db: DbSession,
    _admin: CurrentAdmin,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    items, total = ItemRepository(db).search(
        is_available=None, sort_by="newest", page=page, page_size=page_size
    )
    return ok([ItemOut.model_validate(item) for item in items], meta=_meta(page, page_size, total))


@router.get("/bookings", response_model=ApiResponse[list[BookingOut]])
def admin_list_bookings(
    db: DbSession,
    _admin: CurrentAdmin,
    status_filter: BookingStatus | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    statement = select(Booking)
    if status_filter is not None:
        statement = statement.where(Booking.status == status_filter.value)
    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    bookings = db.scalars(
        statement.order_by(Booking.created_at.desc()).limit(page_size).offset((page - 1) * page_size)
    ).all()
    return ok(
        [
            BookingService.to_out(booking, viewer_id=_admin.id, is_admin=True)
            for booking in bookings
        ],
        meta=_meta(page, page_size, total),
    )
