"""Scripted LLM stub: tool_calls are LLM-generated, tools themselves are real."""

from __future__ import annotations

from collections import deque
from typing import Any

from langchain_core.messages import AIMessage

from app.agents.models import IntentClassification, RentalRequirements


class FakeStructured:
    def __init__(self, value: Any) -> None:
        self.value = value

    def invoke(self, _messages, **_kwargs):
        return self.value


class FakeChat:
    def __init__(self, replies: list[AIMessage]) -> None:
        self.replies = deque(replies)

    def invoke(self, _messages, **_kwargs) -> AIMessage:
        if self.replies:
            return self.replies.popleft()
        return AIMessage(content="Agent finished.")


class LLMStub:
    def __init__(self) -> None:
        self.intents: deque[dict] = deque()
        self.requirements: deque[dict] = deque()
        self.agent_script: dict[str, list[AIMessage]] = {}
        self.text_replies: deque[str] = deque()
        self.calls: list[str] = []

    def queue_intent(self, intent: str, reason: str = "test", injection: bool = False) -> None:
        self.intents.append({"intent": intent, "reason": reason, "is_prompt_injection": injection})

    def queue_requirements(self, **fields) -> None:
        self.requirements.append(fields)

    def _classify(self, _schema, **_kwargs) -> FakeStructured:
        self.calls.append("classify")
        data = self.intents.popleft() if self.intents else {"intent": "rental_search", "reason": "test"}
        return FakeStructured(IntentClassification(**data))

    def _extract(self, _schema, **_kwargs) -> FakeStructured:
        self.calls.append("extract")
        data = self.requirements.popleft() if self.requirements else {}
        return FakeStructured(RentalRequirements(**data))

    def _chat(self, *, tools=None, run_name=None, **_kwargs) -> FakeChat:
        self.calls.append(str(run_name))
        if run_name in {"synthesize", "clarify", "info"}:
            text = self.text_replies.popleft() if self.text_replies else "Assistant reply."
            return FakeChat([AIMessage(content=text)])
        return FakeChat(list(self.agent_script.get(str(run_name), [])))

    def install(self, monkeypatch) -> LLMStub:
        monkeypatch.setattr("app.agents.classifier.get_structured_model", self._classify)
        monkeypatch.setattr("app.agents.assistant.get_structured_model", self._extract)
        monkeypatch.setattr("app.agents.assistant.get_chat_model", self._chat)
        monkeypatch.setattr("app.agents.specialists.get_chat_model", self._chat)
        return self


def tool_call(name: str, args: dict, call_id: str) -> AIMessage:
    return AIMessage(content="", tool_calls=[{"name": name, "args": args, "id": call_id}])
