"""LangGraph routing and structure tests."""

from __future__ import annotations

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from app.agents.state import recent_messages
from app.graph.orchestrator import (
    build_graph,
    route_after_extraction,
    route_availability,
    route_booking,
    route_intent,
    route_recommendation,
    route_search,
)
from app.tools.context import ToolContext
from tests.llm_stub import tool_call


def test_graph_has_all_specialists_and_tool_nodes():
    graph = build_graph(ToolContext(db=None, user_id="u", conversation_id="c"))
    nodes = set(graph.get_graph().nodes)
    required = {
        "classify_intent",
        "extract_requirements",
        "clarify",
        "info",
        "refuse",
        "synthesize",
        "search_agent",
        "search_tools",
        "availability_agent",
        "availability_tools",
        "recommendation_agent",
        "recommendation_tools",
        "booking_agent",
        "booking_tools",
    }
    assert required.issubset(nodes)
    assert graph.checkpointer is not None
    assert len(graph.get_graph().edges) >= 15


def test_intent_routing():
    assert route_intent({"intent": "off_topic"}) == "refuse"
    assert route_intent({"intent": "greeting"}) == "info"
    assert route_intent({"intent": "platform_info"}) == "info"
    assert route_intent({"intent": "rental_search"}) == "extract"


def test_extraction_routing():
    assert route_after_extraction({"needs_clarification": True}) == "clarify"
    assert route_after_extraction({"intent": "availability_check"}) == "availability_agent"
    assert route_after_extraction({"intent": "comparison"}) == "recommendation_agent"
    assert route_after_extraction({"intent": "booking_create"}) == "availability_agent"
    assert route_after_extraction({"intent": "booking_status"}) == "booking_agent"
    assert route_after_extraction({"intent": "rental_search"}) == "search_agent"


def test_specialist_chaining_routes():
    state = {"messages": [], "tool_rounds": 0}
    assert route_search({**state, "requirements": {}}) == "synthesize"
    assert route_search({**state, "messages": [tool_call("search_items", {}, "call_search")]}) == "search_tools"
    assert route_availability({**state, "chain_to_booking": True}) == "booking_agent"
    assert route_availability({**state, "chain_to_recommendation": True}) == "recommendation_agent"
    assert route_availability(state) == "synthesize"
    assert route_recommendation(state) == "synthesize"
    assert route_booking(state) == "synthesize"


def test_recent_messages_preserves_tool_call_before_tool_result():
    messages = [
        HumanMessage(content="Earlier message"),
        AIMessage(content="Earlier response"),
        tool_call("search_items", {}, "call_search"),
        ToolMessage(content="Search result", tool_call_id="call_search"),
        AIMessage(content="Current response"),
    ]

    assert recent_messages(messages, 2) == messages[2:]
