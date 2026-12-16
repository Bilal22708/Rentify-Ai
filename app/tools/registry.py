"""Tool registry grouped by specialist agent.

Each group is bound only to the LLM node that is allowed to use it.
"""

from __future__ import annotations

from langchain_core.tools import BaseTool

from app.tools.availability_tools import build_availability_tools
from app.tools.booking_tools import build_booking_tools
from app.tools.context import ToolContext
from app.tools.recommendation_tools import build_recommendation_tools
from app.tools.search_tools import build_search_tools

ALL_TOOL_NAMES = [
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
]


def build_tool_groups(context: ToolContext) -> dict[str, list[BaseTool]]:
    return {
        "search": build_search_tools(context),
        "availability": build_availability_tools(context),
        "recommendation": build_recommendation_tools(context),
        "booking": build_booking_tools(context),
    }
