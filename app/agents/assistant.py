"""Rental Assistant Agent: requirement extraction, clarification and final response."""

from __future__ import annotations

import re

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from app.agents.models import RentalRequirements
from app.agents.prompts import (
    CLARIFY_SYSTEM,
    EXTRACTOR_SYSTEM,
    INFO_SYSTEM,
    SYNTHESIS_SYSTEM,
)
from app.agents.state import AgentState, recent_messages
from app.integrations.llm import get_chat_model, get_structured_model

CHEAPER_WORDS = ("cheaper", "sasta", "kam price", "low budget", "affordable")
THIS_ITEM_WORDS = ("this item", "ye item", "this one", "yeh wala", "same item")
CAMERA_WORDS = re.compile(r"\b(?:camera|cameras|cam)\b", re.IGNORECASE)
ROMAN_URDU_LOCATION = re.compile(r"\b([a-z][a-z'-]*)\s+(?:ma|mein|me)\b", re.IGNORECASE)
PREPOSITION_LOCATION = re.compile(r"\b(?:in|near|at|around)\s+([a-z][a-z'-]*)\b", re.IGNORECASE)


def latest_user_text(state: AgentState) -> str:
    for message in reversed(state["messages"]):
        if isinstance(message, HumanMessage):
            return str(message.content)
    return ""


def _history(state: AgentState, limit: int = 6) -> list:
    return recent_messages(state.get("messages") or [], limit)


def message_text(message: AIMessage) -> str:
    content = message.content
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text", "")))
            elif isinstance(block, str):
                parts.append(block)
        return "".join(parts)
    return str(content)


def extract_requirements(state: AgentState) -> dict:
    active = dict(state.get("active_context") or {})
    text = latest_user_text(state)
    classification = get_structured_model(RentalRequirements, run_name="extract_requirements").invoke(
        [
            SystemMessage(content=EXTRACTOR_SYSTEM),
            HumanMessage(
                content=(
                    f"User message: {text}\n"
                    f"Intent: {state.get('intent')}\n"
                    f"Conversation: {[message_text(m) if isinstance(m, AIMessage) else str(m.content) for m in _history(state)]}\n"
                    f"Active context: {active}"
                )
            ),
        ]
    )
    extracted = {
        key: value
        for key, value in classification.model_dump().items()
        if value not in (None, "", [])
    }

    lower_text = text.lower()
    if "category" not in extracted and CAMERA_WORDS.search(text):
        extracted["category"] = "CAMERAS"
    if "location" not in extracted:
        location_match = ROMAN_URDU_LOCATION.search(text) or PREPOSITION_LOCATION.search(text)
        if location_match:
            extracted["location"] = location_match.group(1).strip().title()

    if any(word in lower_text for word in CHEAPER_WORDS) and "max_daily_price" not in extracted:
        if active.get("last_seen_min_price") is not None:
            extracted["max_daily_price"] = active["last_seen_min_price"]
    if any(word in lower_text for word in THIS_ITEM_WORDS) and "item_id" not in extracted:
        if active.get("last_item_id"):
            extracted["item_id"] = active["last_item_id"]
    if "booking_id" not in extracted and active.get("last_booking_id"):
        extracted["booking_id"] = active["last_booking_id"]

    merged = {**active, **extracted}
    if merged.get("item") and not merged.get("item_id"):
        for known in active.get("last_seen_items", []):
            if str(known.get("name", "")).lower() == str(merged["item"]).lower():
                merged["item_id"] = known.get("id")
                break

    intent = state.get("intent")
    action = merged.get("booking_action")
    if intent == "booking_create":
        if action in {"approve", "reject", "cancel"}:
            intent = "booking_update"
        elif action == "status":
            intent = "booking_status"
    elif intent == "availability_check" and not merged.get("item_id"):
        has_search_details = any(merged.get(key) for key in ("item", "category", "location"))
        has_partial_dates = bool(merged.get("start_date")) != bool(merged.get("end_date"))
        if has_search_details and not has_partial_dates:
            intent = "rental_search"

    missing: list[str] = []
    if intent in {"availability_check", "booking_create"}:
        if not any(merged.get(key) for key in ("item_id", "item", "category", "location")):
            missing.append("item")
        if not (merged.get("start_date") and merged.get("end_date")):
            missing.append("dates")
    elif intent == "rental_search":
        if not any(merged.get(key) for key in ("item", "category", "location", "item_id")):
            missing.append("item, category or location")
    elif intent in {"comparison", "recommendation"}:
        if not merged.get("item_id") and len(active.get("last_seen_items", [])) < 1:
            missing.append("item")
    elif intent == "booking_update":
        if not merged.get("booking_id"):
            missing.append("booking_id")

    return {
        "intent": intent,
        "requirements": merged,
        "missing": missing,
        "needs_clarification": bool(missing),
        "chain_to_recommendation": intent == "rental_search",
        "chain_to_booking": intent == "booking_create" and not missing,
        "final_answer": None,
    }


def clarify(state: AgentState) -> dict:
    missing = ", ".join(state.get("missing") or [])
    response = get_chat_model(run_name="clarify").invoke(
        [
            SystemMessage(content=CLARIFY_SYSTEM),
            HumanMessage(
                content=f"Missing details: {missing}. User message: {latest_user_text(state)}"
            ),
        ]
    )
    return {"final_answer": message_text(response)}


def info_response(state: AgentState) -> dict:
    response = get_chat_model(run_name="platform_info").invoke(
        [SystemMessage(content=INFO_SYSTEM)] + _history(state)
    )
    return {"final_answer": message_text(response)}


def synthesize(state: AgentState) -> dict:
    response = get_chat_model(run_name="synthesize").invoke(
        [SystemMessage(content=SYNTHESIS_SYSTEM)] + _history(state, limit=10)
    )
    return {"final_answer": message_text(response)}
