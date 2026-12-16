"""Booking lifecycle: requests, owner decisions, cancellation and date-driven states."""

from __future__ import annotations

from datetime import UTC, date, datetime

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.models.booking import Booking
from app.models.enums import (
    ACTIVE_BOOKING_STATUSES,
    ALLOWED_TRANSITIONS,
    BookingStatus,
    NotificationType,
)
from app.repositories.booking_repo import BookingRepository
from app.repositories.item_repo import ItemRepository
from app.schemas.booking import BookingOut
from app.services.availability_service import AvailabilityService
from app.services.notification_service import NotificationService

CONFLICT_STATUSES = {status.value for status in ACTIVE_BOOKING_STATUSES}
# Contact details are only released once the owner has accepted the request.
CONTACT_STATUSES = {
    status.value
    for status in (
        BookingStatus.APPROVED,
        BookingStatus.CONFIRMED,
        BookingStatus.ACTIVE,
        BookingStatus.COMPLETED,
    )
}


class BookingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.bookings = BookingRepository(db)
        self.items = ItemRepository(db)
        self.availability = AvailabilityService(db)
        self.notifications = NotificationService(db)

    @staticmethod
    def to_out(booking: Booking, *, viewer_id: str | None = None, is_admin: bool = False) -> BookingOut:
        item = booking.item
        can_contact = is_admin or (
            viewer_id is not None
            and booking.status in CONTACT_STATUSES
            and viewer_id in {booking.customer_id, booking.owner_id}
        )
        return BookingOut(
            id=booking.id,
            item_id=booking.item_id,
            item_name=item.name if item else None,
            item_image_url=item.images[0].url if item and item.images else None,
            customer_id=booking.customer_id,
            customer_name=booking.customer.full_name if booking.customer else None,
            customer_email=(
                booking.customer.email
                if can_contact and (is_admin or viewer_id == booking.owner_id) and booking.customer
                else None
            ),
            owner_id=booking.owner_id,
            owner_email=(
                booking.owner.email
                if can_contact and (is_admin or viewer_id == booking.customer_id) and booking.owner
                else None
            ),
            start_date=booking.start_date,
            end_date=booking.end_date,
            days=booking.days,
            daily_price_snapshot=booking.daily_price_snapshot,
            total_price_snapshot=booking.total_price_snapshot,
            status=BookingStatus(booking.status),
            note=booking.note,
            created_at=booking.created_at,
            updated_at=booking.updated_at,
            decided_at=booking.decided_at,
            confirmed_at=booking.confirmed_at,
            cancelled_at=booking.cancelled_at,
        )

    def _validate_dates(self, start: date, end: date) -> None:
        if end < start:
            raise ValidationAppError("end_date must be on or after start_date.")
        if start < date.today():
            raise ValidationAppError("Bookings cannot start in the past.")

    def create_request(self, user_id: str, *, payload) -> Booking:
        self._validate_dates(payload.start_date, payload.end_date)
        item = self.items.get_locked(payload.item_id)
        if item is None:
            raise NotFoundError("Rental item not found.")
        if item.owner_id == user_id:
            raise ConflictError("You cannot book your own listing.")
        if not item.is_available:
            raise ConflictError("This listing is not available for booking.")
        if not self.availability.covered_by_window(item.id, payload.start_date, payload.end_date):
            raise ConflictError("Requested dates are not covered by the owner's availability windows.")
        if self.bookings.duplicate_exists(
            customer_id=user_id,
            item_id=item.id,
            start_date=payload.start_date,
            end_date=payload.end_date,
        ):
            raise ConflictError("You already requested this exact booking.")
        conflicts = self.availability.conflicts(
            item.id, payload.start_date, payload.end_date, statuses=CONFLICT_STATUSES
        )
        if conflicts:
            raise ConflictError("The selected dates overlap an existing booking.")

        days = (payload.end_date - payload.start_date).days + 1
        booking = self.bookings.create(
            item_id=item.id,
            customer_id=user_id,
            owner_id=item.owner_id,
            start_date=payload.start_date,
            end_date=payload.end_date,
            days=days,
            daily_price_snapshot=item.daily_price,
            total_price_snapshot=item.daily_price * days,
            status=BookingStatus.PENDING.value,
            note=payload.note,
        )
        self.notifications.notify(
            user_id=item.owner_id,
            type=NotificationType.BOOKING_REQUEST.value,
            title="New booking request",
            body=f"A customer requested {item.name} for {days} day(s).",
            payload={"booking_id": booking.id, "item_id": item.id},
            related_booking_id=booking.id,
        )
        self.db.commit()
        return self.bookings.get(booking.id)

    def _get_for_owner(self, booking_id: str, owner_id: str) -> Booking:
        booking = self.bookings.get_locked(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found.")
        if booking.owner_id != owner_id:
            raise ForbiddenError("Only the item owner can decide on this booking.")
        return booking

    def _revalidate_for_confirmation(self, booking: Booking) -> None:
        item = self.items.get_locked(booking.item_id)
        if item is None or not item.is_available:
            raise ConflictError("Listing is no longer available; cannot confirm this booking.")
        if not self.availability.covered_by_window(item.id, booking.start_date, booking.end_date):
            raise ConflictError("Availability windows changed; cannot confirm this booking.")
        conflicts = self.availability.conflicts(
            item.id,
            booking.start_date,
            booking.end_date,
            exclude_booking_id=booking.id,
            statuses=CONFLICT_STATUSES,
        )
        if conflicts:
            raise ConflictError("Another booking now overlaps these dates; cannot confirm.")

    def approve(self, booking_id: str, owner_id: str) -> Booking:
        booking = self._get_for_owner(booking_id, owner_id)
        if booking.status != BookingStatus.PENDING.value:
            raise ConflictError("Only pending bookings can be approved.")
        self._revalidate_for_confirmation(booking)
        now = datetime.now(UTC)
        booking.status = BookingStatus.CONFIRMED.value  # auto-confirm after owner approval
        booking.decided_at = now
        booking.confirmed_at = now
        self.bookings.save(booking)
        customer = booking.customer
        owner = booking.owner
        self.notifications.notify(
            user_id=booking.customer_id,
            type=NotificationType.BOOKING_CONFIRMED.value,
            title="Booking approved and confirmed",
            body=f"Your request for {booking.item.name} was approved. Contact the owner at {owner.email if owner else 'your dashboard'}.",
            payload={
                "booking_id": booking.id,
                "status": booking.status,
                "contact_email": owner.email if owner else None,
            },
            related_booking_id=booking.id,
        )
        self.notifications.notify(
            user_id=booking.owner_id,
            type=NotificationType.BOOKING_CONFIRMED.value,
            title="Booking confirmed - contact your renter",
            body=f"{customer.full_name if customer else 'Your renter'} is confirmed for {booking.item.name}. Contact them at {customer.email if customer else 'your dashboard'}.",
            payload={
                "booking_id": booking.id,
                "status": booking.status,
                "contact_email": customer.email if customer else None,
            },
            related_booking_id=booking.id,
        )
        self.db.commit()
        return self.bookings.get(booking.id)

    def reject(self, booking_id: str, owner_id: str) -> Booking:
        booking = self._get_for_owner(booking_id, owner_id)
        if booking.status != BookingStatus.PENDING.value:
            raise ConflictError("Only pending bookings can be rejected.")
        if BookingStatus.REJECTED not in ALLOWED_TRANSITIONS[BookingStatus(booking.status)]:
            raise ConflictError("This booking cannot be rejected.")
        booking.status = BookingStatus.REJECTED.value
        booking.decided_at = datetime.now(UTC)
        self.bookings.save(booking)
        self.notifications.notify(
            user_id=booking.customer_id,
            type=NotificationType.BOOKING_REJECTED.value,
            title="Booking request rejected",
            body=f"Your request for {booking.item.name} was rejected by the owner.",
            payload={"booking_id": booking.id, "status": booking.status},
            related_booking_id=booking.id,
        )
        self.db.commit()
        return self.bookings.get(booking.id)

    def cancel(self, booking_id: str, user_id: str) -> Booking:
        booking = self.bookings.get_locked(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found.")
        if user_id not in {booking.customer_id, booking.owner_id}:
            raise ForbiddenError("Only the customer or owner can cancel this booking.")
        current = BookingStatus(booking.status)
        if BookingStatus.CANCELLED not in ALLOWED_TRANSITIONS[current]:
            raise ConflictError(f"A {current.value} booking cannot be cancelled.")
        booking.status = BookingStatus.CANCELLED.value
        booking.cancelled_at = datetime.now(UTC)
        self.bookings.save(booking)
        recipient = booking.owner_id if user_id == booking.customer_id else booking.customer_id
        self.notifications.notify(
            user_id=recipient,
            type=NotificationType.BOOKING_CANCELLED.value,
            title="Booking cancelled",
            body=f"A booking for {booking.item.name} was cancelled.",
            payload={"booking_id": booking.id, "status": booking.status},
            related_booking_id=booking.id,
        )
        self.db.commit()
        return self.bookings.get(booking.id)

    def sync_statuses(self) -> int:
        """Date-driven CONFIRMED -> ACTIVE -> COMPLETED transitions."""
        today = date.today()
        changed = 0
        for booking in self.bookings.all_pending_state():
            if booking.status == BookingStatus.CONFIRMED.value and booking.start_date <= today:
                booking.status = BookingStatus.ACTIVE.value
                changed += 1
            elif booking.status == BookingStatus.ACTIVE.value and booking.end_date < today:
                booking.status = BookingStatus.COMPLETED.value
                changed += 1
        if changed:
            self.db.commit()
        return changed

    def list(self, user_id: str, *, params) -> tuple[list[Booking], int]:
        self.sync_statuses()
        return self.bookings.list(
            user_id=user_id,
            role=params.role if params.role != "all" else None,
            status=params.status.value if params.status else None,
            item_id=params.item_id,
            page=params.page,
            page_size=params.page_size,
        )

    def get(self, booking_id: str, user_id: str) -> Booking:
        self.sync_statuses()
        booking = self.bookings.get(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found.")
        if user_id not in {booking.customer_id, booking.owner_id}:
            raise ForbiddenError("You are not a participant in this booking.")
        return booking
