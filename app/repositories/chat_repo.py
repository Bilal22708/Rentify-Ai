"""Conversation persistence."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.conversation import ChatMessage, Conversation


class ChatRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, user_id: str, title: str = "New conversation") -> Conversation:
        conversation = Conversation(user_id=user_id, title=title, active_context={})
        self.db.add(conversation)
        self.db.flush()
        return conversation

    def get(self, conversation_id: str, user_id: str) -> Conversation | None:
        return self.db.scalar(
            select(Conversation)
            .options(selectinload(Conversation.messages))
            .where(Conversation.id == conversation_id, Conversation.user_id == user_id)
        )

    def list_for_user(self, user_id: str, limit: int = 50, offset: int = 0) -> list[Conversation]:
        return list(
            self.db.scalars(
                select(Conversation)
                .where(Conversation.user_id == user_id)
                .order_by(Conversation.updated_at.desc())
                .limit(limit)
                .offset(offset)
            )
        )

    def delete(self, conversation: Conversation) -> None:
        self.db.delete(conversation)
        self.db.flush()

    def add_message(
        self,
        conversation: Conversation,
        *,
        role: str,
        content: str,
        tool_calls: list | None = None,
        intent: str | None = None,
    ) -> ChatMessage:
        message = ChatMessage(
            conversation_id=conversation.id,
            role=role,
            content=content,
            tool_calls=tool_calls,
            intent=intent,
        )
        self.db.add(message)
        self.db.flush()
        return message

    def set_context(self, conversation: Conversation, context: dict) -> None:
        conversation.active_context = context
        self.db.flush()
