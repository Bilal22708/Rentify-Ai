"""Per-request tool execution context.

The user_id comes from the verified JWT, so the LLM can never choose or
override it. Tools are created per request and close over this context.
"""

from __future__ import annotations

from dataclasses import dataclass, field

from sqlalchemy.orm import Session


@dataclass
class ToolContext:
    db: Session
    user_id: str
    conversation_id: str
    used_tools: list[str] = field(default_factory=list)

    def record(self, name: str) -> None:
        if name not in self.used_tools:
            self.used_tools.append(name)
