"""LangGraph shared state."""

from __future__ import annotations

from typing import Annotated, Any, TypedDict

from langchain_core.messages import AnyMessage, ToolMessage
from langgraph.graph.message import add_messages


class AgentState(TypedDict, total=False):
    messages: Annotated[list[AnyMessage], add_messages]
    user_id: str
    conversation_id: str
    intent: str
    requirements: dict[str, Any]
    missing: list[str]
    needs_clarification: bool
    active_context: dict[str, Any]
    chain_to_recommendation: bool
    chain_to_booking: bool
    tool_rounds: int
    final_answer: str | None
    off_topic_reason: str | None


def recent_messages(messages: list[AnyMessage], limit: int) -> list[AnyMessage]:
    if limit <= 0:
        return []

    start = max(0, len(messages) - limit)
    while start > 0 and isinstance(messages[start], ToolMessage):
        start -= 1
    return messages[start:]
