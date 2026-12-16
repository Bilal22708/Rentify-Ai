"""Booking endpoints."""

from __future__ import annotations

from fastapi import APIRouter, status

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.booking import BookingCreate, BookingListParams, BookingOut
from app.services.booking_service import BookingService

router = APIRouter()


@router.post("", response_model=ApiResponse[BookingOut], status_code=status.HTTP_201_CREATED)
def create_booking(db: DbSession, current_user: CurrentUser, payload: BookingCreate):
    booking = BookingService(db).create_request(current_user.id, payload=payload)
    return ok(BookingService.to_out(booking, viewer_id=current_user.id), "Booking request submitted.")


@router.get("", response_model=ApiResponse[list[BookingOut]])
def list_bookings(
    db: DbSession,
    current_user: CurrentUser,
    role: str = "all",
    status_filter: str | None = None,
    item_id: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    params = BookingListParams(
        role=role,  # type: ignore[arg-type]
        status=status_filter,  # type: ignore[arg-type]
        item_id=item_id,
        page=page,
        page_size=page_size,
    )
    bookings, total = BookingService(db).list(current_user.id, params=params)
    return ok(
        [BookingService.to_out(booking, viewer_id=current_user.id) for booking in bookings],
        meta={"page": page, "page_size": page_size, "total": total},
    )


@router.get("/{booking_id}", response_model=ApiResponse[BookingOut])
def get_booking(db: DbSession, current_user: CurrentUser, booking_id: str):
    booking = BookingService(db).get(booking_id, current_user.id)
    return ok(BookingService.to_out(booking, viewer_id=current_user.id))


@router.post("/{booking_id}/approve", response_model=ApiResponse[BookingOut])
def approve_booking(db: DbSession, current_user: CurrentUser, booking_id: str):
    booking = BookingService(db).approve(booking_id, current_user.id)
    return ok(BookingService.to_out(booking, viewer_id=current_user.id), "Booking approved and confirmed.")


@router.post("/{booking_id}/reject", response_model=ApiResponse[BookingOut])
def reject_booking(db: DbSession, current_user: CurrentUser, booking_id: str):
    booking = BookingService(db).reject(booking_id, current_user.id)
    return ok(BookingService.to_out(booking, viewer_id=current_user.id), "Booking rejected.")


@router.post("/{booking_id}/cancel", response_model=ApiResponse[BookingOut])
def cancel_booking(db: DbSession, current_user: CurrentUser, booking_id: str):
    booking = BookingService(db).cancel(booking_id, current_user.id)
    return ok(BookingService.to_out(booking, viewer_id=current_user.id), "Booking cancelled.")


@router.post("/sync-status", response_model=ApiResponse[dict])
def sync_booking_statuses(db: DbSession, _current_user: CurrentUser):
    changed = BookingService(db).sync_statuses()
    return ok({"updated": changed}, "Booking statuses reconciled.")
