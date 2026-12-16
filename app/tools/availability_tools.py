"""Availability and conflict-checking tools."""

from __future__ import annotations

from langchain_core.tools import BaseTool, tool

from app.core.errors import NotFoundError
from app.repositories.item_repo import ItemRepository
from app.services.availability_service import AvailabilityService
from app.tools.context import ToolContext
from app.tools.helpers import as_json, parse_date, tool_error


def build_availability_tools(context: ToolContext) -> list[BaseTool]:
    repo = ItemRepository(context.db)
    availability = AvailabilityService(context.db)

    @tool("check_item_availability")
    def check_item_availability(item_id: str, start_date: str, end_date: str) -> str:
        """Check if an item is free for inclusive YYYY-MM-DD dates, using availability windows and bookings."""
        context.record("check_item_availability")
        try:
            start, end = parse_date(start_date), parse_date(end_date)
            if start is None or end is None:
                raise ValueError("Dates must use YYYY-MM-DD format.")
            item = repo.get(item_id)
            if item is None:
                raise NotFoundError("Rental item not found.")
            return as_json({"ok": True, "result": availability.check(item, start, end)})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("check_booking_conflicts")
    def check_booking_conflicts(item_id: str, start_date: str, end_date: str) -> str:
        """List existing bookings that overlap the requested inclusive dates."""
        context.record("check_booking_conflicts")
        try:
            start, end = parse_date(start_date), parse_date(end_date)
            if start is None or end is None:
                raise ValueError("Dates must use YYYY-MM-DD format.")
            conflicts = availability.conflicts(item_id, start, end)
            return as_json(
                {
                    "ok": True,
                    "item_id": item_id,
                    "conflict_count": len(conflicts),
                    "conflicts": [
                        {
                            "id": booking.id,
                            "start_date": booking.start_date.isoformat(),
                            "end_date": booking.end_date.isoformat(),
                            "status": booking.status,
                        }
                        for booking in conflicts
                    ],
                }
            )
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    return [check_item_availability, check_booking_conflicts]
