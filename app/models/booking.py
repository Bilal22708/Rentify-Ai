"""Booking model."""

from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDMixin


class Booking(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("end_date >= start_date", name="booking_dates_valid"),
        CheckConstraint("days > 0", name="booking_days_positive"),
        CheckConstraint("total_price_snapshot >= 0", name="booking_total_non_negative"),
        UniqueConstraint(
            "customer_id", "item_id", "start_date", "end_date", name="uq_bookings_no_duplicates"
        ),
        Index("ix_bookings_item_status_dates", "item_id", "status", "start_date", "end_date"),
    )

    item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("rental_items.id", ondelete="CASCADE"), index=True, nullable=False
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    days: Mapped[int] = mapped_column(Integer, nullable=False)
    daily_price_snapshot: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    total_price_snapshot: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(20), index=True, nullable=False, default="PENDING")
    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    item: Mapped[RentalItem] = relationship(back_populates="bookings")  # noqa: F821
    customer: Mapped[User] = relationship(  # noqa: F821
        back_populates="customer_bookings", foreign_keys=[customer_id]
    )
    owner: Mapped[User] = relationship(back_populates="owner_bookings", foreign_keys=[owner_id])  # noqa: F821
