"""Image schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    item_id: str
    url: str
    public_id: str
    sort_order: int
    created_at: datetime


class ImageReorderRequest(BaseModel):
    image_ids: list[str]
