"""User schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import ItemCondition, RentalCategory, UserRole


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    full_name: str
    is_active: bool
    role: UserRole
    created_at: datetime


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)


class PublicOwner(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str


class PreferencesOut(BaseModel):
    default_category: RentalCategory | None = None
    default_condition: ItemCondition | None = None
