"""Notification persistence."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.notification import Notification


class NotificationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(
        self,
        *,
        user_id: str,
        type: str,
        title: str,
        body: str,
        payload: dict | None = None,
        related_booking_id: str | None = None,
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            type=type,
            title=title,
            body=body,
            payload=payload or {},
            related_booking_id=related_booking_id,
        )
        self.db.add(notification)
        self.db.flush()
        return notification

    def get(self, notification_id: str, user_id: str) -> Notification | None:
        return self.db.scalar(
            select(Notification).where(Notification.id == notification_id, Notification.user_id == user_id)
        )

    def list(self, user_id: str, *, unread_only: bool = False, page: int = 1, page_size: int = 20) -> tuple[list[Notification], int]:
        stmt = select(Notification).where(Notification.user_id == user_id)
        if unread_only:
            stmt = stmt.where(Notification.is_read.is_(False))
        stmt = stmt.order_by(Notification.created_at.desc())
        total = self.db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        rows = list(self.db.scalars(stmt.limit(page_size).offset((page - 1) * page_size)))
        return rows, total

    def mark_read(self, notification: Notification) -> Notification:
        notification.is_read = True
        self.db.flush()
        return notification

    def mark_all_read(self, user_id: str) -> int:
        rows = list(self.db.scalars(select(Notification).where(Notification.user_id == user_id, Notification.is_read.is_(False))))
        for row in rows:
            row.is_read = True
        self.db.flush()
        return len(rows)
