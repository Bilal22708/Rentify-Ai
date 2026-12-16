"""Rental item persistence and database search."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.booking import Booking
from app.models.enums import BLOCKING_BOOKING_STATUSES
from app.models.item import ItemAvailability, ItemImage, RentalItem


class ItemRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get(self, item_id: str) -> RentalItem | None:
        return self.db.scalar(
            select(RentalItem)
            .options(
                selectinload(RentalItem.images),
                selectinload(RentalItem.availability_windows),
                selectinload(RentalItem.bookings),
            )
            .where(RentalItem.id == item_id)
        )

    def get_locked(self, item_id: str) -> RentalItem | None:
        return self.db.scalar(select(RentalItem).where(RentalItem.id == item_id).with_for_update())

    def create(self, **fields: Any) -> RentalItem:
        item = RentalItem(**fields)
        self.db.add(item)
        self.db.flush()
        return item

    def save(self, item: RentalItem) -> RentalItem:
        self.db.add(item)
        self.db.flush()
        return item

    def delete(self, item: RentalItem) -> None:
        self.db.delete(item)
        self.db.flush()

    def search(
        self,
        *,
        query: str | None = None,
        category: str | None = None,
        location: str | None = None,
        min_price: float | None = None,
        max_price: float | None = None,
        available_from: date | None = None,
        available_to: date | None = None,
        is_available: bool | None = True,
        owner_id: str | None = None,
        sort_by: str = "relevance",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[RentalItem], int]:
        stmt = select(RentalItem)
        if is_available is not None:
            stmt = stmt.where(RentalItem.is_available.is_(is_available))
        if query:
            pattern = f"%{query.strip()}%"
            stmt = stmt.where(
                func.lower(RentalItem.name).like(func.lower(pattern))
                | func.lower(RentalItem.description).like(func.lower(pattern))
            )
        if category:
            stmt = stmt.where(func.upper(RentalItem.category) == category.upper())
        if location:
            stmt = stmt.where(func.lower(RentalItem.location).like(func.lower(f"%{location.strip()}%")))
        if min_price is not None:
            stmt = stmt.where(RentalItem.daily_price >= min_price)
        if max_price is not None:
            stmt = stmt.where(RentalItem.daily_price <= max_price)
        if owner_id:
            stmt = stmt.where(RentalItem.owner_id == owner_id)

        if available_from and available_to:
            window_exists = (
                select(ItemAvailability.id)
                .where(
                    ItemAvailability.item_id == RentalItem.id,
                    ItemAvailability.start_date <= available_from,
                    ItemAvailability.end_date >= available_to,
                )
                .exists()
            )
            booking_conflict = (
                select(Booking.id)
                .where(
                    Booking.item_id == RentalItem.id,
                    Booking.status.in_([status.value for status in BLOCKING_BOOKING_STATUSES]),
                    Booking.start_date <= available_to,
                    Booking.end_date >= available_from,
                )
                .exists()
            )
            stmt = stmt.where(window_exists, ~booking_conflict)

        order = {
            "price_asc": RentalItem.daily_price.asc(),
            "price_desc": RentalItem.daily_price.desc(),
            "newest": RentalItem.created_at.desc(),
            "name": RentalItem.name.asc(),
            "relevance": RentalItem.created_at.desc(),
        }.get(sort_by, RentalItem.created_at.desc())
        stmt = stmt.order_by(order, RentalItem.id)

        total = self.db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
        items = list(
            self.db.scalars(
                stmt.options(
                    selectinload(RentalItem.images),
                    selectinload(RentalItem.availability_windows),
                    selectinload(RentalItem.bookings),
                )
                .limit(page_size)
                .offset((page - 1) * page_size)
            )
        )
        return items, total

    def add_window(self, item: RentalItem, start_date: date, end_date: date, note: str | None = None) -> ItemAvailability:
        window = ItemAvailability(item_id=item.id, start_date=start_date, end_date=end_date, note=note)
        self.db.add(window)
        self.db.flush()
        return window

    def delete_window(self, item: RentalItem, window_id: str) -> bool:
        window = next((w for w in item.availability_windows if w.id == window_id), None)
        if window is None:
            return False
        self.db.delete(window)
        self.db.flush()
        return True

    def replace_windows(self, item: RentalItem, windows: list[tuple[date, date, str | None]]) -> list[ItemAvailability]:
        for existing in list(item.availability_windows):
            self.db.delete(existing)
        self.db.flush()
        item.availability_windows.clear()
        created = [self.add_window(item, start, end, note) for start, end, note in windows]
        self.db.flush()
        return created

    def add_image(self, item: RentalItem, *, url: str, public_id: str, sort_order: int) -> ItemImage:
        image = ItemImage(item_id=item.id, url=url, public_id=public_id, sort_order=sort_order)
        self.db.add(image)
        item.images.append(image)
        self.db.flush()
        return image

    def get_image(self, image_id: str) -> ItemImage | None:
        return self.db.get(ItemImage, image_id)

    def delete_image(self, image: ItemImage) -> None:
        self.db.delete(image)
        self.db.flush()

    def reorder_images(self, item: RentalItem, ordered_ids: list[str]) -> list[ItemImage]:
        by_id = {image.id: image for image in item.images}
        if set(by_id) != set(ordered_ids):
            raise ValueError("image_ids must match the item's images exactly")
        for order, image_id in enumerate(ordered_ids):
            by_id[image_id].sort_order = order
        self.db.flush()
        return sorted(item.images, key=lambda image: image.sort_order)
