"""End-to-end LangGraph tests proving real tool calls reach PostgreSQL."""

from __future__ import annotations

import json
import os
from datetime import date, timedelta
from uuid import uuid4

import pytest
from langchain_core.messages import ToolMessage

from app.graph.orchestrator import run_graph
from app.tools.context import ToolContext
from tests.llm_stub import LLMStub, tool_call


def _user_id(client, headers) -> str:
    return client.get("/api/v1/auth/me", headers=headers).json()["data"]["id"]


def _booking_dates(offset=3):
    start = date.today() + timedelta(days=offset)
    return start.isoformat(), (start + timedelta(days=2)).isoformat()


def test_llm_selected_search_tool_queries_database(client, customer, item_id, monkeypatch):
    stub = LLMStub().install(monkeypatch)
    stub.queue_intent("rental_search")
    stub.queue_requirements(category="CAMERAS", location="Lahore")
    from langchain_core.messages import AIMessage

    stub.agent_script["search_agent"] = [
        tool_call("search_items", {"category": "CAMERAS", "location": "Lahore"}, "call_search"),
        AIMessage(content="Found listings."),
    ]
    stub.agent_script["recommendation_agent"] = [
        tool_call("find_similar_items", {"item_id": item_id}, "call_similar"),
        AIMessage(content="Alternatives found."),
    ]
    stub.text_replies.append("Here are the cameras I found.")

    response = client.post(
        "/api/v1/chat/messages", headers=customer, json={"message": "show cameras in Lahore"}
    )
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["reply"] == "Here are the cameras I found."
    assert data["tools_used"] == ["search_items"]
    assert data["data"]["last_seen_items"][0]["name"] == "Sony A7 Camera"
    assert data["intent"] == "rental_search"


def test_general_camera_availability_question_searches_city_inventory(client, owner, customer, monkeypatch):
    start = date.today() + timedelta(days=1)
    created = client.post(
        "/api/v1/items",
        headers=owner,
        json={
            "name": "Sahiwal Camera",
            "category": "CAMERAS",
            "description": "Camera for rent in Sahiwal",
            "daily_price": 80,
            "location": "Sahiwal",
            "condition": "GOOD",
            "availability": [
                {"start_date": start.isoformat(), "end_date": (start + timedelta(days=20)).isoformat()}
            ],
        },
    )
    assert created.status_code == 201, created.text

    stub = LLMStub().install(monkeypatch)
    stub.queue_intent("availability_check")
    stub.queue_requirements()
    from langchain_core.messages import AIMessage

    stub.agent_script["search_agent"] = [
        tool_call("search_items", {"category": "CAMERAS", "location": "Sahiwal"}, "call_sahiwal"),
        AIMessage(content="I found a camera listing in Sahiwal."),
    ]
    stub.text_replies.append("A camera is listed in Sahiwal.")

    response = client.post(
        "/api/v1/chat/messages",
        headers=customer,
        json={"message": "muja just ya bytao ka sahiwal ma koi camera rent ka lia avilabe ha"},
    )

    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["intent"] == "rental_search"
    assert data["tools_used"] == ["search_items"]
    assert data["data"]["last_seen_items"][0]["name"] == "Sahiwal Camera"


def test_availability_agent_uses_real_conflict_data(client, customer, item_id, db, monkeypatch):
    start, end = _booking_dates()
    created = client.post(
        "/api/v1/bookings",
        headers=customer,
        json={"item_id": item_id, "start_date": start, "end_date": end},
    )
    assert created.status_code == 201

    stub = LLMStub().install(monkeypatch)
    stub.queue_intent("availability_check")
    stub.queue_requirements(item_id=item_id, start_date=start, end_date=end)
    stub.agent_script["availability_agent"] = [
        tool_call(
            "check_item_availability",
            {"item_id": item_id, "start_date": start, "end_date": end},
            "call_avail",
        )
    ]
    stub.text_replies.append("Those dates are taken.")

    result = run_graph(
        ToolContext(db, _user_id(client, customer), f"conv-{uuid4()}"),
        f"is it free from {start} to {end}?",
        {},
    )
    tool_messages = [m for m in result["messages"] if isinstance(m, ToolMessage)]
    assert tool_messages
    payload = json.loads(tool_messages[0].content)
    assert payload["ok"] is True
    assert payload["result"]["available"] is False
    assert payload["result"]["item_id"] == item_id
    assert payload["result"]["conflicting_booking_ids"]


def test_booking_tool_uses_authenticated_user_not_llm_argument(client, customer, item_id, monkeypatch):
    start, end = _booking_dates(offset=5)
    stub = LLMStub().install(monkeypatch)
    stub.queue_intent("booking_create")
    stub.queue_requirements(item_id=item_id, start_date=start, end_date=end)
    stub.agent_script["booking_agent"] = [
        tool_call(
            "create_booking_request",
            {"item_id": item_id, "start_date": start, "end_date": end, "customer_id": "spoofed-user-id"},
            "call_book",
        )
    ]
    stub.text_replies.append("Your booking request was sent.")

    response = client.post(
        "/api/v1/chat/messages", headers=customer, json={"message": f"book it from {start} to {end}"}
    )
    assert response.status_code == 200, response.text
    bookings = client.get("/api/v1/bookings", headers=customer).json()["data"]
    assert len(bookings) == 1
    assert bookings[0]["customer_id"] == _user_id(client, customer)
    assert bookings[0]["status"] == "PENDING"
    assert response.json()["data"]["tools_used"] == ["create_booking_request"]


def test_unauthorized_update_tool_cannot_approve(client, customer, owner, item_id, monkeypatch):
    start, end = _booking_dates(offset=8)
    booking = client.post(
        "/api/v1/bookings",
        headers=customer,
        json={"item_id": item_id, "start_date": start, "end_date": end},
    ).json()["data"]

    stub = LLMStub().install(monkeypatch)
    stub.queue_intent("booking_update")
    stub.queue_requirements(booking_id=booking["id"], booking_action="approve")
    stub.agent_script["booking_agent"] = [
        tool_call("update_booking_status", {"booking_id": booking["id"], "status": "APPROVE"}, "call_approve")
    ]
    stub.text_replies.append("I could not approve that booking.")

    response = client.post("/api/v1/chat/messages", headers=customer, json={"message": "approve my booking"})
    assert response.status_code == 200
    assert client.get(f"/api/v1/bookings/{booking['id']}", headers=owner).json()["data"]["status"] == "PENDING"


def test_tool_registry_exposes_all_required_tools():
    from app.tools.registry import ALL_TOOL_NAMES

    required = {
        "search_items",
        "filter_items_by_category",
        "filter_items_by_location",
        "get_item_details",
        "check_item_availability",
        "check_booking_conflicts",
        "find_similar_items",
        "compare_rental_items",
        "create_booking_request",
        "get_booking_status",
        "update_booking_status",
    }
    assert required.issubset(set(ALL_TOOL_NAMES))


@pytest.mark.integration
@pytest.mark.skipif(os.getenv("RUN_LIVE_LLM_TESTS") != "1", reason="set RUN_LIVE_LLM_TESTS=1 to call OpenAI")
def test_live_llm_really_calls_tool(client, customer, item_id):
    if os.getenv("RUN_LIVE_LLM_TESTS") != "1":
        pytest.skip("live LLM test disabled")
    response = client.post(
        "/api/v1/chat/messages", headers=customer, json={"message": "Find camera rentals in Lahore under 150 per day"}
    )
    assert response.status_code == 200, response.text
    assert response.json()["data"]["tools_used"], "Live LLM did not select a registered tool"
