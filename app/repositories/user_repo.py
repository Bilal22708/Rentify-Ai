"""User persistence."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, user_id: str) -> User | None:
        return self.db.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email.strip().lower()))

    def create(self, *, email: str, password_hash: str, full_name: str) -> User:
        user = User(email=email.strip().lower(), password_hash=password_hash, full_name=full_name.strip())
        self.db.add(user)
        self.db.flush()
        return user

    def list(self, *, limit: int = 100, offset: int = 0) -> list[User]:
        return list(self.db.scalars(select(User).order_by(User.created_at).limit(limit).offset(offset)))
