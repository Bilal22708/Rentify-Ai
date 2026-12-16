"""Shared tool serialisation helpers."""

from __future__ import annotations

import json
from datetime import date, timedelta
from typing import Any

from app.core.errors import AppError
from app.models.enums import BLOCKING_BOOKING_STATUSES
from app.models.item import RentalItem


def item_payload(item: RentalItem) -> dict[str, Any]:
    today = date.today()
    blocking_statuses = {status.value for status in BLOCKING_BOOKING_STATUSES}
    busy_bookings = sorted(
        (
            booking
            for booking in item.bookings
            if booking.status in blocking_statuses and booking.end_date >= today
        ),
        key=lambda booking: (booking.start_date, booking.end_date),
    )
    available_today = item.is_available and any(
        window.start_date <= today <= window.end_date for window in item.availability_windows
    ) and not any(booking.start_date <= today <= booking.end_date for booking in busy_bookings)

    next_available_date = None
    if item.is_available:
        for window in item.availability_windows:
            candidate = max(today, window.start_date)
            while candidate <= window.end_date:
                booking = next(
                    (entry for entry in busy_bookings if entry.start_date <= candidate <= entry.end_date),
                    None,
                )
                if booking is None:
                    next_available_date = candidate.isoformat()
                    break
                candidate = booking.end_date + timedelta(days=1)
            if next_available_date:
                break

    return {
        "id": item.id,
        "name": item.name,
        "category": item.category,
        "description": item.description,
        "daily_price": float(item.daily_price),
        "currency": item.currency,
        "location": item.location,
        "condition": item.condition,
        "is_available": item.is_available,
        "owner_id": item.owner_id,
        "image_urls": [image.url for image in item.images],
        "availability_windows": [
            {"start_date": window.start_date.isoformat(), "end_date": window.end_date.isoformat()}
            for window in item.availability_windows
        ],
        "availability": {
            "available_today": available_today,
            "next_available_date": next_available_date,
            "busy_periods": [
                {
                    "start_date": booking.start_date.isoformat(),
                    "end_date": booking.end_date.isoformat(),
                    "status": booking.status,
                }
                for booking in busy_bookings
            ],
        },
    }


def parse_date(value: str | None) -> date | None:
    if not value:
        return None
    return date.fromisoformat(value)


def as_json(data: Any) -> str:
    return json.dumps(data, default=str, ensure_ascii=False)


def tool_error(exc: Exception) -> str:
    if isinstance(exc, AppError):
        return as_json({"ok": False, "error_code": exc.code, "error": exc.message})
    return as_json({"ok": False, "error_code": "tool_error", "error": "The operation could not be completed."})
