"""Notification creation and reading."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.errors import NotFoundError
from app.models.notification import Notification
from app.repositories.notification_repo import NotificationRepository


class NotificationService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.notifications = NotificationRepository(db)

    def notify(
        self,
        *,
        user_id: str,
        type: str,
        title: str,
        body: str,
        payload: dict | None = None,
        related_booking_id: str | None = None,
        commit: bool = False,
    ) -> Notification:
        notification = self.notifications.create(
            user_id=user_id,
            type=type,
            title=title,
            body=body,
            payload=payload,
            related_booking_id=related_booking_id,
        )
        if commit:
            self.db.commit()
        return notification

    def list(self, user_id: str, *, unread_only: bool = False, page: int = 1, page_size: int = 20):
        return self.notifications.list(user_id, unread_only=unread_only, page=page, page_size=page_size)

    def mark_read(self, notification_id: str, user_id: str) -> Notification:
        notification = self.notifications.get(notification_id, user_id)
        if notification is None:
            raise NotFoundError("Notification not found.")
        self.notifications.mark_read(notification)
        self.db.commit()
        return notification

    def mark_all_read(self, user_id: str) -> int:
        count = self.notifications.mark_all_read(user_id)
        self.db.commit()
        return count
