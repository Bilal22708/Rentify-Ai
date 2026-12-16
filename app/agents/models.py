"""Structured outputs used by the LLM-driven nodes."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

Intent = Literal[
    "rental_search",
    "availability_check",
    "comparison",
    "recommendation",
    "booking_create",
    "booking_status",
    "booking_update",
    "platform_info",
    "greeting",
    "off_topic",
]


class IntentClassification(BaseModel):
    intent: Intent
    reason: str = Field(max_length=300)
    is_prompt_injection: bool = False


class RentalRequirements(BaseModel):
    item: str | None = None
    category: str | None = None
    location: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    max_daily_price: float | None = None
    item_id: str | None = None
    booking_id: str | None = None
    booking_action: Literal["create", "status", "approve", "reject", "cancel"] | None = None
    missing: list[str] = Field(default_factory=list)
