"""Availability and booking-conflict rules.

Dates are inclusive on both ends: renting from Monday to Monday means two days.
"""

from __future__ import annotations

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.enums import BLOCKING_BOOKING_STATUSES
from app.models.item import ItemAvailability, RentalItem
from app.repositories.booking_repo import BookingRepository


class AvailabilityService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.bookings = BookingRepository(db)

    def windows_for(self, item_id: str) -> list[ItemAvailability]:
        return list(
            self.db.scalars(
                select(ItemAvailability)
                .where(ItemAvailability.item_id == item_id)
                .order_by(ItemAvailability.start_date)
            )
        )

    def covered_by_window(self, item_id: str, start: date, end: date) -> bool:
        return any(
            window.start_date <= start and window.end_date >= end for window in self.windows_for(item_id)
        )

    def conflicts(
        self,
        item_id: str,
        start: date,
        end: date,
        *,
        exclude_booking_id: str | None = None,
        statuses: set[str] | None = None,
    ) -> list[Booking]:
        status_values = [
            status.value if hasattr(status, "value") else str(status)
            for status in (statuses or BLOCKING_BOOKING_STATUSES)
        ]
        return self.bookings.overlapping(
            item_id=item_id,
            start_date=start,
            end_date=end,
            statuses=status_values,
            exclude_booking_id=exclude_booking_id,
        )

    def check(
        self,
        item: RentalItem,
        start: date,
        end: date,
        *,
        exclude_booking_id: str | None = None,
    ) -> dict:
        reasons: list[str] = []
        if not item.is_available:
            reasons.append("Listing is currently paused by its owner.")
        if start > end:
            reasons.append("End date must be on or after start date.")
        if not self.covered_by_window(item.id, start, end):
            reasons.append("Requested dates are not covered by the owner's availability windows.")
        conflicts = self.conflicts(item.id, start, end, exclude_booking_id=exclude_booking_id)
        if conflicts:
            reasons.append("Dates overlap an existing booking.")
        return {
            "item_id": item.id,
            "item_name": item.name,
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "days": (end - start).days + 1 if end >= start else 0,
            "available": not reasons,
            "reasons": reasons,
            "availability_windows": [
                {"start_date": w.start_date.isoformat(), "end_date": w.end_date.isoformat()}
                for w in self.windows_for(item.id)
            ],
            "conflicting_booking_ids": [booking.id for booking in conflicts],
        }
