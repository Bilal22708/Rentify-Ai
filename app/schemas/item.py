"""Rental item schemas."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.enums import ItemCondition, RentalCategory
from app.schemas.image import ImageOut


class AvailabilityWindowBase(BaseModel):
    start_date: date
    end_date: date
    note: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def _validate_dates(self) -> AvailabilityWindowBase:
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class AvailabilityWindowCreate(AvailabilityWindowBase):
    pass


class AvailabilityWindowOut(AvailabilityWindowBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    created_at: datetime


class ItemBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    category: RentalCategory
    description: str = Field(default="", max_length=5000)
    daily_price: float = Field(gt=0, le=1_000_000)
    location: str = Field(min_length=1, max_length=160)
    condition: ItemCondition
    is_available: bool = True

    @field_validator("name", "location", "description")
    @classmethod
    def _strip(cls, value: str) -> str:
        return value.strip()


class ItemCreate(ItemBase):
    availability: list[AvailabilityWindowCreate] = Field(default_factory=list)


class ItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    category: RentalCategory | None = None
    description: str | None = Field(default=None, max_length=5000)
    daily_price: float | None = Field(default=None, gt=0, le=1_000_000)
    location: str | None = Field(default=None, min_length=1, max_length=160)
    condition: ItemCondition | None = None
    is_available: bool | None = None


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    owner_id: str
    name: str
    category: str
    description: str
    daily_price: float
    currency: str
    location: str
    condition: str
    is_available: bool
    images: list[ImageOut] = Field(default_factory=list)
    availability_windows: list[AvailabilityWindowOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ItemSearchParams(BaseModel):
    q: str | None = Field(default=None, max_length=200)
    category: RentalCategory | None = None
    location: str | None = Field(default=None, max_length=160)
    min_price: float | None = Field(default=None, ge=0)
    max_price: float | None = Field(default=None, ge=0)
    available_from: date | None = None
    available_to: date | None = None
    sort_by: Literal["relevance", "price_asc", "price_desc", "newest", "name"] = "relevance"
    mine: bool = False
    include_unavailable: bool = False
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)

    @model_validator(mode="after")
    def _validate_date_pair(self) -> ItemSearchParams:
        if bool(self.available_from) != bool(self.available_to):
            raise ValueError("available_from and available_to must be provided together")
        if self.available_from and self.available_to < self.available_from:
            raise ValueError("available_to must be on or after available_from")
        if self.min_price is not None and self.max_price is not None and self.max_price < self.min_price:
            raise ValueError("max_price must be greater than or equal to min_price")
        return self
