"""Booking schemas."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.enums import BookingStatus


class BookingCreate(BaseModel):
    item_id: str = Field(min_length=1)
    start_date: date
    end_date: date
    note: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def _validate_dates(self) -> BookingCreate:
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class BookingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    item_name: str | None = None
    item_image_url: str | None = None
    customer_id: str
    customer_name: str | None = None
    customer_email: str | None = None
    owner_id: str
    owner_email: str | None = None
    start_date: date
    end_date: date
    days: int
    daily_price_snapshot: float
    total_price_snapshot: float
    status: BookingStatus
    note: str | None = None
    created_at: datetime
    updated_at: datetime
    decided_at: datetime | None = None
    confirmed_at: datetime | None = None
    cancelled_at: datetime | None = None


class BookingStatusUpdate(BaseModel):
    status: BookingStatus


class BookingListParams(BaseModel):
    role: Literal["owner", "customer", "all"] = "all"
    status: BookingStatus | None = None
    item_id: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
