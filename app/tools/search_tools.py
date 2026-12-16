"""Search and catalogue tools."""

from __future__ import annotations

from langchain_core.tools import BaseTool, tool

from app.core.errors import NotFoundError, ValidationAppError
from app.repositories.item_repo import ItemRepository
from app.tools.context import ToolContext
from app.tools.helpers import as_json, item_payload, parse_date, tool_error


def build_search_tools(context: ToolContext) -> list[BaseTool]:
    repo = ItemRepository(context.db)

    @tool("search_items")
    def search_items(
        query: str = "",
        category: str | None = None,
        location: str | None = None,
        max_daily_price: float | None = None,
        min_daily_price: float | None = None,
        available_from: str | None = None,
        available_to: str | None = None,
        sort_by: str = "relevance",
    ) -> str:
        """Search real rental listings in PostgreSQL. Dates are YYYY-MM-DD and inclusive."""
        context.record("search_items")
        try:
            start, end = parse_date(available_from), parse_date(available_to)
            if bool(start) != bool(end):
                raise ValidationAppError("Provide both available_from and available_to.")
            if max_daily_price is not None and min_daily_price is not None and max_daily_price < min_daily_price:
                raise ValidationAppError("max_daily_price must be >= min_daily_price.")
            items, total = repo.search(
                query=query or None,
                category=category,
                location=location,
                min_price=min_daily_price,
                max_price=max_daily_price,
                available_from=start,
                available_to=end,
                sort_by=sort_by if sort_by in {"relevance", "price_asc", "price_desc", "newest", "name"} else "relevance",
                page_size=12,
            )
            return as_json({"ok": True, "total": total, "items": [item_payload(item) for item in items]})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("filter_items_by_category")
    def filter_items_by_category(category: str) -> str:
        """Filter active rental listings by one category, e.g. CAMERAS or TOOLS."""
        context.record("filter_items_by_category")
        try:
            items, total = repo.search(category=category, page_size=12)
            return as_json({"ok": True, "total": total, "items": [item_payload(item) for item in items]})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("filter_items_by_location")
    def filter_items_by_location(location: str) -> str:
        """Filter active rental listings by a location substring."""
        context.record("filter_items_by_location")
        try:
            items, total = repo.search(location=location, page_size=12)
            return as_json({"ok": True, "total": total, "items": [item_payload(item) for item in items]})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("get_item_details")
    def get_item_details(item_id: str) -> str:
        """Get full verified details, image URLs and availability windows for one item."""
        context.record("get_item_details")
        try:
            item = repo.get(item_id)
            if item is None:
                raise NotFoundError("Rental item not found.")
            return as_json({"ok": True, "item": item_payload(item)})
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    return [search_items, filter_items_by_category, filter_items_by_location, get_item_details]
