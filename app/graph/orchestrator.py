"""Central LangGraph orchestrator with specialist agents and checkpointing."""

from __future__ import annotations

from langchain_core.messages import HumanMessage
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from app.agents.assistant import clarify, extract_requirements, info_response, synthesize
from app.agents.classifier import classify_intent
from app.agents.prompts import (
    AVAILABILITY_AGENT_SYSTEM,
    BOOKING_AGENT_SYSTEM,
    RECOMMENDATION_AGENT_SYSTEM,
    SEARCH_AGENT_SYSTEM,
)
from app.agents.specialists import has_tool_calls, make_agent_node, make_tool_executor
from app.agents.state import AgentState
from app.core.config import settings
from app.tools.context import ToolContext
from app.tools.registry import build_tool_groups

checkpointer = MemorySaver()

AGENT_SYSTEM_PROMPTS = {
    "search": SEARCH_AGENT_SYSTEM,
    "availability": AVAILABILITY_AGENT_SYSTEM,
    "recommendation": RECOMMENDATION_AGENT_SYSTEM,
    "booking": BOOKING_AGENT_SYSTEM,
}


def _terminal(state: AgentState) -> dict:
    return {}


def _can_call_tools(state: AgentState) -> bool:
    return has_tool_calls(state) and state.get("tool_rounds", 0) < settings.max_tool_rounds


def route_intent(state: AgentState) -> str:
    intent = state.get("intent")
    if intent == "off_topic":
        return "refuse"
    if intent in {"greeting", "platform_info"}:
        return "info"
    return "extract"


def route_after_extraction(state: AgentState) -> str:
    if state.get("needs_clarification"):
        return "clarify"
    return {
        "availability_check": "availability_agent",
        "comparison": "recommendation_agent",
        "recommendation": "recommendation_agent",
        "booking_create": "availability_agent",
        "booking_status": "booking_agent",
        "booking_update": "booking_agent",
    }.get(state.get("intent"), "search_agent")


def route_search(state: AgentState) -> str:
    if _can_call_tools(state):
        return "search_tools"
    return "synthesize"


def route_availability(state: AgentState) -> str:
    if _can_call_tools(state):
        return "availability_tools"
    if state.get("chain_to_booking"):
        return "booking_agent"
    if state.get("chain_to_recommendation"):
        return "recommendation_agent"
    return "synthesize"


def route_recommendation(state: AgentState) -> str:
    return "recommendation_tools" if _can_call_tools(state) else "synthesize"


def route_booking(state: AgentState) -> str:
    return "booking_tools" if _can_call_tools(state) else "synthesize"


def build_graph(context: ToolContext):
    """Compile a per-request graph whose tools are scoped to this user."""
    tools = build_tool_groups(context)
    builder = StateGraph(AgentState)

    builder.add_node("classify_intent", classify_intent)
    builder.add_node("extract_requirements", extract_requirements)
    builder.add_node("refuse", _terminal)
    builder.add_node("info", info_response)
    builder.add_node("clarify", clarify)
    builder.add_node("synthesize", synthesize)

    for group in ("search", "availability", "recommendation", "booking"):
        builder.add_node(
            f"{group}_agent",
            make_agent_node(f"{group}_agent", AGENT_SYSTEM_PROMPTS[group], tools[group]),
        )
        builder.add_node(f"{group}_tools", make_tool_executor(tools[group]))
        builder.add_edge(f"{group}_tools", f"{group}_agent")

    builder.add_edge(START, "classify_intent")
    builder.add_conditional_edges(
        "classify_intent",
        route_intent,
        {"refuse": "refuse", "info": "info", "extract": "extract_requirements"},
    )
    builder.add_edge("refuse", END)
    builder.add_edge("info", END)
    builder.add_conditional_edges(
        "extract_requirements",
        route_after_extraction,
        {
            "clarify": "clarify",
            "availability_agent": "availability_agent",
            "recommendation_agent": "recommendation_agent",
            "booking_agent": "booking_agent",
            "search_agent": "search_agent",
        },
    )
    builder.add_edge("clarify", END)

    builder.add_conditional_edges(
        "search_agent",
        route_search,
        {"search_tools": "search_tools", "synthesize": "synthesize"},
    )
    builder.add_conditional_edges(
        "availability_agent",
        route_availability,
        {
            "availability_tools": "availability_tools",
            "booking_agent": "booking_agent",
            "recommendation_agent": "recommendation_agent",
            "synthesize": "synthesize",
        },
    )
    builder.add_conditional_edges(
        "recommendation_agent",
        route_recommendation,
        {"recommendation_tools": "recommendation_tools", "synthesize": "synthesize"},
    )
    builder.add_conditional_edges(
        "booking_agent",
        route_booking,
        {"booking_tools": "booking_tools", "synthesize": "synthesize"},
    )
    builder.add_edge("synthesize", END)

    return builder.compile(checkpointer=checkpointer)


def run_graph(context: ToolContext, message: str, active_context: dict | None = None) -> dict:
    graph = build_graph(context)
    config = {
        "configurable": {"thread_id": context.conversation_id},
        "recursion_limit": 60,
        "tags": ["rentify-ai", "langgraph", "orchestrator"],
        "metadata": {"user_id": context.user_id, "conversation_id": context.conversation_id},
    }
    return graph.invoke(
        {
            "messages": [HumanMessage(content=message)],
            "user_id": context.user_id,
            "conversation_id": context.conversation_id,
            "active_context": active_context or {},
            "requirements": {},
            "missing": [],
            "needs_clarification": False,
            "chain_to_recommendation": False,
            "chain_to_booking": False,
            "tool_rounds": 0,
            "final_answer": None,
            "off_topic_reason": None,
        },
        config,
    )
