"""Booking persistence."""

from __future__ import annotations

from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.booking import Booking


class BookingRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, booking_id: str) -> Booking | None:
        return self.db.scalar(
            select(Booking)
            .options(selectinload(Booking.item), selectinload(Booking.customer), selectinload(Booking.owner))
            .where(Booking.id == booking_id)
        )

    def get_locked(self, booking_id: str) -> Booking | None:
        return self.db.scalar(select(Booking).where(Booking.id == booking_id).with_for_update())

    def create(self, **fields: object) -> Booking:
        booking = Booking(**fields)
        self.db.add(booking)
        self.db.flush()
        return booking

    def save(self, booking: Booking) -> Booking:
        self.db.add(booking)
        self.db.flush()
        return booking

    def duplicate_exists(self, *, customer_id: str, item_id: str, start_date: date, end_date: date) -> bool:
        return (
            self.db.scalar(
                select(func.count())
                .select_from(Booking)
                .where(
                    Booking.customer_id == customer_id,
                    Booking.item_id == item_id,
                    Booking.start_date == start_date,
                    Booking.end_date == end_date,
                    Booking.status.notin_(["CANCELLED", "REJECTED"]),
                )
            )
            or 0
        ) > 0

    def overlapping(
        self,
        *,
        item_id: str,
        start_date: date,
        end_date: date,
        statuses: list[str],
        exclude_booking_id: str | None = None,
        lock: bool = False,
    ) -> list[Booking]:
        stmt = select(Booking).where(
            Booking.item_id == item_id,
            Booking.status.in_(statuses),
            Booking.start_date <= end_date,
            Booking.end_date >= start_date,
        )
        if exclude_booking_id:
            stmt = stmt.where(Booking.id != exclude_booking_id)
        if lock:
            stmt = stmt.with_for_update()
        return list(self.db.scalars(stmt.order_by(Booking.start_date)))

    def list(
        self,
        *,
        user_id: str,
        role: str | None = None,
        status: str | None = None,
        item_id: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Booking], int]:
        stmt = select(Booking)
        if role == "owner":
            stmt = stmt.where(Booking.owner_id == user_id)
        elif role == "customer":
            stmt = stmt.where(Booking.customer_id == user_id)
        else:
            stmt = stmt.where((Booking.owner_id == user_id) | (Booking.customer_id == user_id))
        if status:
            stmt = stmt.where(Booking.status == status.upper())
        if item_id:
            stmt = stmt.where(Booking.item_id == item_id)
        stmt = stmt.order_by(Booking.created_at.desc(), Booking.id)
        total = self.db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        bookings = list(
            self.db.scalars(
                stmt.options(selectinload(Booking.item), selectinload(Booking.customer), selectinload(Booking.owner))
                .limit(page_size)
                .offset((page - 1) * page_size)
            )
        )
        return bookings, total

    def all_pending_state(self) -> list[Booking]:
        return list(
            self.db.scalars(
                select(Booking).where(Booking.status.in_(["APPROVED", "CONFIRMED", "ACTIVE"]))
            )
        )
