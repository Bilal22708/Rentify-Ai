"""Rental item endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query, status

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.item import (
    AvailabilityWindowCreate,
    AvailabilityWindowOut,
    ItemCreate,
    ItemOut,
    ItemSearchParams,
    ItemUpdate,
)
from app.services.item_service import ItemService

router = APIRouter()


@router.post("", response_model=ApiResponse[ItemOut], status_code=status.HTTP_201_CREATED)
def create_item(db: DbSession, current_user: CurrentUser, payload: ItemCreate):
    item = ItemService(db).create(current_user.id, payload=payload)
    return ok(ItemOut.model_validate(item), "Listing created.")


@router.get("", response_model=ApiResponse[list[ItemOut]])
def search_items(
    db: DbSession,
    current_user: CurrentUser,
    q: str | None = Query(default=None),
    category: str | None = None,
    location: str | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    available_from: str | None = None,
    available_to: str | None = None,
    sort_by: str = "relevance",
    mine: bool = False,
    include_unavailable: bool = False,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    from datetime import date

    params = ItemSearchParams(
        q=q,
        category=category,  # type: ignore[arg-type]
        location=location,
        min_price=min_price,
        max_price=max_price,
        available_from=date.fromisoformat(available_from) if available_from else None,
        available_to=date.fromisoformat(available_to) if available_to else None,
        sort_by=sort_by,  # type: ignore[arg-type]
        mine=mine,
        include_unavailable=include_unavailable,
        page=page,
        page_size=page_size,
    )
    items, total = ItemService(db).search(params, owner_id=current_user.id if mine else None)
    return ok(
        [ItemOut.model_validate(item) for item in items],
        meta={"page": page, "page_size": page_size, "total": total},
    )


@router.get("/{item_id}", response_model=ApiResponse[ItemOut])
def get_item(db: DbSession, _current_user: CurrentUser, item_id: str):
    return ok(ItemOut.model_validate(ItemService(db).get(item_id)))


@router.patch("/{item_id}", response_model=ApiResponse[ItemOut])
def update_item(db: DbSession, current_user: CurrentUser, item_id: str, payload: ItemUpdate):
    item = ItemService(db).update(item_id, current_user.id, payload=payload)
    return ok(ItemOut.model_validate(item), "Listing updated.")


@router.delete("/{item_id}", response_model=ApiResponse[dict])
def delete_item(db: DbSession, current_user: CurrentUser, item_id: str):
    ItemService(db).delete(item_id, current_user.id)
    return ok({"deleted": True}, "Listing deleted.")


@router.post(
    "/{item_id}/availability",
    response_model=ApiResponse[list[AvailabilityWindowOut]],
    status_code=status.HTTP_201_CREATED,
)
def add_availability(db: DbSession, current_user: CurrentUser, item_id: str, payload: AvailabilityWindowCreate):
    item = ItemService(db).add_window(item_id, current_user.id, window=payload)
    return ok([AvailabilityWindowOut.model_validate(w) for w in item.availability_windows])


@router.put("/{item_id}/availability", response_model=ApiResponse[list[AvailabilityWindowOut]])
def replace_availability(
    db: DbSession, current_user: CurrentUser, item_id: str, payload: list[AvailabilityWindowCreate]
):
    item = ItemService(db).replace_windows(item_id, current_user.id, payload)
    return ok([AvailabilityWindowOut.model_validate(w) for w in item.availability_windows])


@router.delete("/{item_id}/availability/{window_id}", response_model=ApiResponse[list[AvailabilityWindowOut]])
def remove_availability(db: DbSession, current_user: CurrentUser, item_id: str, window_id: str):
    item = ItemService(db).remove_window(item_id, window_id, current_user.id)
    return ok([AvailabilityWindowOut.model_validate(w) for w in item.availability_windows])
