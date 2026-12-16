"""Specialist LangGraph nodes that perform real OpenAI tool calling."""

from __future__ import annotations

from collections.abc import Callable

from langchain_core.messages import AIMessage, SystemMessage, ToolMessage
from langchain_core.tools import BaseTool
from langgraph.prebuilt import ToolNode

from app.agents.state import AgentState, recent_messages
from app.integrations.llm import get_chat_model


def has_tool_calls(state: AgentState) -> bool:
    messages = state.get("messages") or []
    if not messages:
        return False
    last = messages[-1]
    return isinstance(last, AIMessage) and bool(last.tool_calls)


def make_agent_node(name: str, system_prompt: str, tools: list[BaseTool]) -> Callable[[AgentState], dict]:
    """Create an LLM node bound *only* to this specialist's registered tools."""

    def node(state: AgentState) -> dict:
        model = get_chat_model(tools=tools, run_name=name)
        response = model.invoke(
            [SystemMessage(content=system_prompt)] + recent_messages(state.get("messages") or [], 10)
        )
        return {"messages": [response]}

    return node


def make_tool_executor(tools: list[BaseTool]) -> Callable[[AgentState], dict]:
    """Execute LLM-selected tool calls with LangGraph's ToolNode.

    Unknown tool names are replaced with a refusal ToolMessage so an LLM cannot
    reach tools that were not registered for its node.
    """
    tool_node = ToolNode(tools)
    allowed = {item.name for item in tools}

    def node(state: AgentState) -> dict:
        messages = state.get("messages") or []
        last = messages[-1]
        if not isinstance(last, AIMessage) or not last.tool_calls:
            return {"tool_rounds": state.get("tool_rounds", 0) + 1}

        permitted = [call for call in last.tool_calls if call.get("name") in allowed]
        rejected = [call for call in last.tool_calls if call.get("name") not in allowed]
        outputs: list[ToolMessage] = []
        for call in rejected:
            outputs.append(
                ToolMessage(
                    content="This tool is not permitted for this agent.",
                    tool_call_id=call["id"],
                    name=str(call.get("name", "unknown")),
                )
            )
        if permitted:
            sanitized = AIMessage(
                content=last.content or "",
                tool_calls=permitted,
                id=last.id,
                additional_kwargs=last.additional_kwargs,
            )
            result = tool_node.invoke({"messages": [sanitized]})
            outputs.extend(result["messages"])
        return {"messages": outputs, "tool_rounds": state.get("tool_rounds", 0) + 1}

    return node
