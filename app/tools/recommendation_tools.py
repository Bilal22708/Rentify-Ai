"""Recommendation and comparison tools."""

from __future__ import annotations

from langchain_core.tools import BaseTool, tool

from app.core.errors import NotFoundError, ValidationAppError
from app.repositories.item_repo import ItemRepository
from app.tools.context import ToolContext
from app.tools.helpers import as_json, item_payload, tool_error


def build_recommendation_tools(context: ToolContext) -> list[BaseTool]:
    repo = ItemRepository(context.db)

    @tool("find_similar_items")
    def find_similar_items(item_id: str, limit: int = 5) -> str:
        """Find verified alternatives in the same category and a similar price range."""
        context.record("find_similar_items")
        try:
            reference = repo.get(item_id)
            if reference is None:
                raise NotFoundError("Rental item not found.")
            if limit < 1 or limit > 10:
                raise ValidationAppError("limit must be between 1 and 10.")
            items, _ = repo.search(
                category=reference.category,
                min_price=float(reference.daily_price) * 0.7,
                max_price=float(reference.daily_price) * 1.3,
                sort_by="price_asc",
                page_size=limit + 1,
            )
            alternatives = [item for item in items if item.id != reference.id][:limit]
            return as_json(
                {
                    "ok": True,
                    "reference_item_id": reference.id,
                    "alternatives": [item_payload(item) for item in alternatives],
                }
            )
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    @tool("compare_rental_items")
    def compare_rental_items(item_ids: list[str]) -> str:
        """Compare real listings by id: price, condition, location and availability."""
        context.record("compare_rental_items")
        try:
            if not item_ids or len(item_ids) > 8:
                raise ValidationAppError("Provide between 1 and 8 item ids.")
            items = []
            for item_id in item_ids:
                item = repo.get(item_id)
                if item is None:
                    raise NotFoundError(f"Rental item not found: {item_id}")
                items.append(item_payload(item))
            prices = [item["daily_price"] for item in items]
            return as_json(
                {
                    "ok": True,
                    "items": items,
                    "cheapest_item_id": min(items, key=lambda item: item["daily_price"])["id"] if items else None,
                    "most_expensive_item_id": max(items, key=lambda item: item["daily_price"])["id"] if items else None,
                    "price_difference": max(prices) - min(prices) if prices else 0,
                }
            )
        except Exception as exc:  # noqa: BLE001
            return tool_error(exc)

    return [find_similar_items, compare_rental_items]
