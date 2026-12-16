"""Chat orchestration: graph execution, persistence and follow-up context."""

from __future__ import annotations

import json
from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from sqlalchemy.orm import Session

from app.agents.assistant import message_text
from app.agents.prompts import RENTAL_ONLY_RESPONSE
from app.core.errors import NotFoundError
from app.graph.orchestrator import run_graph
from app.models.conversation import Conversation
from app.models.user import User
from app.repositories.chat_repo import ChatRepository
from app.schemas.chat import ChatResponse
from app.tools.context import ToolContext

NON_CONTINUATION_INTENTS = {"off_topic", "greeting", "platform_info"}


class ChatService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.conversations = ChatRepository(db)

    def create_conversation(self, user: User, title: str = "New conversation") -> Conversation:
        conversation = self.conversations.create(user.id, title=title[:200])
        self.db.commit()
        return conversation

    def list_conversations(self, user: User) -> list[Conversation]:
        return self.conversations.list_for_user(user.id)

    def get_conversation(self, user: User, conversation_id: str) -> Conversation:
        conversation = self.conversations.get(conversation_id, user.id)
        if conversation is None:
            raise NotFoundError("Conversation not found.")
        return conversation

    def delete_conversation(self, user: User, conversation_id: str) -> None:
        self.conversations.delete(self.get_conversation(user, conversation_id))
        self.db.commit()

    @staticmethod
    def _derive_context(active: dict[str, Any], result: dict) -> dict[str, Any]:
        context = dict(active)
        requirements = result.get("requirements") or {}
        for key in ("item", "category", "location", "start_date", "end_date", "max_daily_price", "item_id", "booking_id"):
            if requirements.get(key) is not None:
                context[key] = requirements[key]

        intent = result.get("intent")
        if intent not in NON_CONTINUATION_INTENTS:
            context["continuation_intent"] = intent

        for message in reversed(result.get("messages", [])):
            if isinstance(message, HumanMessage):
                break
            if not isinstance(message, ToolMessage):
                continue
            try:
                payload = json.loads(str(message.content))
            except (TypeError, ValueError):
                continue
            if not isinstance(payload, dict) or not payload.get("ok"):
                continue
            items = payload.get("items") or payload.get("alternatives") or []
            if items:
                context["last_seen_items"] = [
                    {
                        "id": item.get("id"),
                        "name": item.get("name"),
                        "daily_price": item.get("daily_price"),
                    }
                    for item in items[:8]
                ]
                context["last_item_id"] = items[0].get("id")
                prices = [item["daily_price"] for item in items if isinstance(item.get("daily_price"), (int, float))]
                if prices:
                    context["last_seen_min_price"] = min(prices)
                break
            bookings = payload.get("bookings") or []
            if bookings:
                context["last_booking_id"] = bookings[0].get("id")
            elif payload.get("booking"):
                context["last_booking_id"] = payload["booking"].get("id")

        return context

    def send_message(self, user: User, conversation_id: str, message: str) -> tuple[Conversation, ChatResponse]:
        conversation = self.get_conversation(user, conversation_id)
        active = dict(conversation.active_context or {})
        tool_context = ToolContext(self.db, user.id, conversation.id)

        result = run_graph(tool_context, message, active)
        answer = result.get("final_answer")
        if not answer:
            for msg in reversed(result.get("messages", [])):
                if isinstance(msg, AIMessage) and msg.content:
                    answer = message_text(msg)
                    break
        answer = answer or RENTAL_ONLY_RESPONSE

        self.conversations.add_message(conversation, role="user", content=message)
        self.conversations.add_message(
            conversation,
            role="assistant",
            content=answer,
            tool_calls=list(tool_context.used_tools) or None,
            intent=result.get("intent"),
        )
        if conversation.title == "New conversation":
            conversation.title = message[:60]
        updated_context = self._derive_context(active, result)
        self.conversations.set_context(conversation, updated_context)
        self.db.commit()

        response = ChatResponse(
            conversation_id=conversation.id,
            reply=answer,
            intent=result.get("intent") or "unknown",
            tools_used=list(tool_context.used_tools),
            data=updated_context or None,
        )
        return conversation, response
