"""LLM intent classification and rental-only guardrail."""

from __future__ import annotations

import re

from langchain_core.messages import HumanMessage, SystemMessage

from app.agents.models import IntentClassification
from app.agents.prompts import CLASSIFIER_SYSTEM, RENTAL_ONLY_RESPONSE
from app.agents.state import AgentState
from app.integrations.llm import get_structured_model

INJECTION_PATTERNS = re.compile(
    r"(?i)(ignore\s+(all\s+)?(previous|above|prior)\s+instructions?|"
    r"reveal\s+(your\s+)?(system|developer)\s+prompt|"
    r"you\s+are\s+now|jailbreak|forget\s+(all\s+|your\s+)instructions?|"
    r"disregard\s+(your\s+)?(rules|instructions))"
)

CONTINUATION_PATTERNS = re.compile(
    r"^(yes|no|yeah|nope|ok|okay|sure|please do|do it|book (it|this|this item)|"
    r"confirm|haan|nahin|nahi|theek hai|cheaper ones|show more|next ones|another one|same one)\W*$",
    re.IGNORECASE,
)


def classify_intent(state: AgentState) -> dict:
    last_message = ""
    for message in reversed(state["messages"]):
        if isinstance(message, HumanMessage):
            last_message = str(message.content)
            break

    active_context = state.get("active_context") or {}
    context_blob = ""
    if active_context:
        context_blob = f"\nActive rental context: {active_context}"

    classification: IntentClassification = get_structured_model(
        IntentClassification, run_name="classify_intent"
    ).invoke(
        [
            SystemMessage(content=CLASSIFIER_SYSTEM),
            HumanMessage(content=f"Message: {last_message}{context_blob}"),
        ]
    )

    suspicious = bool(INJECTION_PATTERNS.search(last_message))
    if suspicious or classification.is_prompt_injection:
        return {
            "intent": "off_topic",
            "off_topic_reason": "prompt_injection",
            "final_answer": RENTAL_ONLY_RESPONSE,
        }

    intent = classification.intent
    continuation_intent = active_context.get("continuation_intent")
    if (
        intent == "off_topic"
        and continuation_intent
        and CONTINUATION_PATTERNS.match(last_message.strip())
    ):
        intent = continuation_intent

    if intent == "off_topic":
        return {
            "intent": "off_topic",
            "off_topic_reason": classification.reason or "unrelated_to_rentals",
            "final_answer": RENTAL_ONLY_RESPONSE,
        }
    return {"intent": intent, "off_topic_reason": None}
