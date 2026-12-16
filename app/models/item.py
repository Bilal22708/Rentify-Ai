"""Rental item, image and availability-window models."""

from __future__ import annotations

from datetime import date

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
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


class RentalItem(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "rental_items"
    __table_args__ = (
        CheckConstraint("daily_price > 0", name="daily_price_positive"),
        Index("ix_rental_items_category_location_available", "category", "location", "is_available"),
    )

    owner_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    daily_price: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    location: Mapped[str] = mapped_column(String(160), index=True, nullable=False)
    condition: Mapped[str] = mapped_column(String(20), nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    owner: Mapped[User] = relationship(back_populates="owned_items")  # noqa: F821
    images: Mapped[list[ItemImage]] = relationship(
        back_populates="item", cascade="all, delete-orphan", order_by="ItemImage.sort_order"
    )
    availability_windows: Mapped[list[ItemAvailability]] = relationship(
        back_populates="item", cascade="all, delete-orphan", order_by="ItemAvailability.start_date"
    )
    bookings: Mapped[list[Booking]] = relationship(back_populates="item")  # noqa: F821


class ItemImage(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "item_images"
    __table_args__ = (UniqueConstraint("item_id", "public_id", name="uq_item_images_item_public_id"),)

    item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("rental_items.id", ondelete="CASCADE"), index=True, nullable=False
    )
    url: Mapped[str] = mapped_column(String(1024), nullable=False)
    public_id: Mapped[str] = mapped_column(String(255), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    item: Mapped[RentalItem] = relationship(back_populates="images")


class ItemAvailability(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "item_availability"
    __table_args__ = (
        CheckConstraint("start_date <= end_date", name="availability_dates_valid"),
        UniqueConstraint("item_id", "start_date", "end_date", name="uq_item_availability_window"),
    )

    item_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("rental_items.id", ondelete="CASCADE"), index=True, nullable=False
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    note: Mapped[str | None] = mapped_column(String(255), nullable=True)

    item: Mapped[RentalItem] = relationship(back_populates="availability_windows")
