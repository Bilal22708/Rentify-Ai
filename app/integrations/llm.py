"""OpenAI chat model factory with LangSmith tracing enabled at module import."""

from __future__ import annotations

from collections.abc import Sequence
from typing import TypeVar

from langchain_core.runnables import Runnable
from langchain_core.tools import BaseTool
from langchain_openai import ChatOpenAI
from pydantic import BaseModel

from app.core.config import settings

T = TypeVar("T", bound=BaseModel)


def get_chat_model(
    *,
    tools: Sequence[BaseTool] | None = None,
    temperature: float | None = None,
    run_name: str | None = None,
) -> Runnable:
    """Build an OpenAI chat runnable, optionally bound to this specialist's tools.

    ``run_name`` is applied through LangChain runnable config so it appears in
    LangSmith traces. It must NOT be passed to the ChatOpenAI constructor: some
    versions forward unknown constructor kwargs to the OpenAI SDK, where e.g.
    ``parse()`` rejects them.
    """
    model = ChatOpenAI(
        model=settings.openai_model,
        temperature=settings.openai_temperature if temperature is None else temperature,
        api_key=settings.openai_api_key,
        max_retries=2,
        tags=["rentify-ai", "agentic"],
        metadata={"environment": settings.environment, "project": settings.langsmith_project},
    )
    runnable: Runnable = model.bind_tools(list(tools), tool_choice="auto") if tools else model
    return runnable.with_config(run_name=run_name) if run_name else runnable


def get_structured_model(schema: type[T], *, run_name: str | None = None) -> Runnable:
    """OpenAI structured output used for intent classification and extraction."""
    structured = get_chat_model(temperature=0).with_structured_output(schema)
    return structured.with_config(run_name=run_name) if run_name else structured
