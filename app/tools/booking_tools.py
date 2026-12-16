"""Booking tools. The acting user is always the authenticated context user."""

from __future__ import annotations

from langchain_core.tools import BaseTool, tool

from app.core.errors import ValidationAppError
from app.schemas.booking import BookingCreate, BookingListParams
from app.services.booking_service import BookingService
from app.tools.context import ToolContext
from app.tools.helpers import as_json, tool_error


def build_booking_tools(context: ToolContext) -> list[BaseTool]:
    service = BookingService(context.db)

    @tool("create_booking_request")
    def create_booking_request(item_id: str, start_date: str, end_date: str, note: str = "") -> str:
        """Create a PENDING booking request for the authenticated customer after backend validation."""
        context.record("create_booking_request")
        try:
            booking = service.create_request(
                context.user_id,
                payload=BookingCreate(item_id=item_id, start_date=start_date, end_date=end_date, note=note or None),
            )
            return as_json({"ok": True, "booking": BookingService.to_out(booking).model_dump(mode="json")})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("get_booking_status")
    def get_booking_status(booking_id: str = "") -> str:
        """Get one booking or list all bookings involving the authenticated user."""
        context.record("get_booking_status")
        try:
            if booking_id:
                booking = service.get(booking_id, context.user_id)
                return as_json({"ok": True, "bookings": [BookingService.to_out(booking).model_dump(mode="json")]})
            bookings, total = service.list(context.user_id, params=BookingListParams())
            return as_json(
                {
                    "ok": True,
                    "total": total,
                    "bookings": [BookingService.to_out(booking).model_dump(mode="json") for booking in bookings],
                }
            )
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("update_booking_status")
    def update_booking_status(booking_id: str, status: str) -> str:
        """Approve, reject or cancel a booking. Owner-only for approve/reject; participant for cancel."""
        context.record("update_booking_status")
        try:
            action = status.strip().upper()
            if action in {"APPROVE", "APPROVED"}:
                booking = service.approve(booking_id, context.user_id)
            elif action in {"REJECT", "REJECTED"}:
                booking = service.reject(booking_id, context.user_id)
            elif action in {"CANCEL", "CANCELLED"}:
                booking = service.cancel(booking_id, context.user_id)
            else:
                raise ValidationAppError("Supported actions are APPROVE, REJECT and CANCEL.")
            return as_json({"ok": True, "booking": BookingService.to_out(booking).model_dump(mode="json")})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    return [create_booking_request, get_booking_status, update_booking_status]
