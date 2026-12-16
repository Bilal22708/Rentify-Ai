"""Notification endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.notification import NotificationOut
from app.services.notification_service import NotificationService

router = APIRouter()


@router.get("", response_model=ApiResponse[list[NotificationOut]])
def list_notifications(
    db: DbSession,
    current_user: CurrentUser,
    unread_only: bool = False,
    page: int = 1,
    page_size: int = 20,
):
    notifications, total = NotificationService(db).list(
        current_user.id, unread_only=unread_only, page=page, page_size=page_size
    )
    return ok(
        [NotificationOut.model_validate(item) for item in notifications],
        meta={"page": page, "page_size": page_size, "total": total},
    )


@router.patch("/{notification_id}/read", response_model=ApiResponse[NotificationOut])
def mark_read(db: DbSession, current_user: CurrentUser, notification_id: str):
    notification = NotificationService(db).mark_read(notification_id, current_user.id)
    return ok(NotificationOut.model_validate(notification))


@router.post("/read-all", response_model=ApiResponse[dict])
def mark_all_read(db: DbSession, current_user: CurrentUser):
    count = NotificationService(db).mark_all_read(current_user.id)
    return ok({"updated": count}, "Notifications marked as read.")
