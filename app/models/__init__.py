"""Import all models so SQLAlchemy metadata is complete for Alembic."""

from app.models.booking import Booking
from app.models.conversation import ChatMessage, Conversation
from app.models.enums import (
    ACTIVE_BOOKING_STATUSES,
    ALLOWED_TRANSITIONS,
    BLOCKING_BOOKING_STATUSES,
    BookingStatus,
    ChatRole,
    ItemCondition,
    NotificationType,
    RentalCategory,
    UserRole,
)
from app.models.item import ItemAvailability, ItemImage, RentalItem
from app.models.notification import Notification
from app.models.user import RefreshToken, User

__all__ = [
    "ACTIVE_BOOKING_STATUSES",
    "ALLOWED_TRANSITIONS",
    "BLOCKING_BOOKING_STATUSES",
    "Booking",
    "BookingStatus",
    "ChatMessage",
    "ChatRole",
    "Conversation",
    "ItemAvailability",
    "ItemCondition",
    "ItemImage",
    "Notification",
    "NotificationType",
    "RefreshToken",
    "RentalCategory",
    "RentalItem",
    "User",
    "UserRole",
]
