"""Rental item CRUD, search and availability-window management."""

from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.core.errors import ConflictError, ForbiddenError, NotFoundError, ValidationAppError
from app.models.item import RentalItem
from app.repositories.item_repo import ItemRepository


class ItemService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.items = ItemRepository(db)

    def _get_owned(self, item_id: str, user_id: str) -> RentalItem:
        item = self.items.get(item_id)
        if item is None:
            raise NotFoundError("Rental item not found.")
        if item.owner_id != user_id:
            raise ForbiddenError("Only the item owner can modify this listing.")
        return item

    @staticmethod
    def _validate_windows(windows: list[tuple[date, date, str | None]]) -> None:
        for start, end, _ in windows:
            if end < start:
                raise ValidationAppError("Window end_date must be on or after start_date.")
        ordered = sorted(windows, key=lambda window: window[0])
        for current, following in zip(ordered, ordered[1:]):
            if following[0] <= current[1]:
                raise ConflictError("Availability windows must not overlap.")

    def create(self, user_id: str, *, payload) -> RentalItem:
        windows = [(w.start_date, w.end_date, w.note) for w in payload.availability]
        self._validate_windows(windows)
        data = payload.model_dump(exclude={"availability"})
        item = self.items.create(owner_id=user_id, currency="USD", **data)
        for start, end, note in windows:
            self.items.add_window(item, start, end, note)
        self.db.commit()
        return self.items.get(item.id)

    def update(self, item_id: str, user_id: str, *, payload) -> RentalItem:
        item = self._get_owned(item_id, user_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(item, field, value)
        self.items.save(item)
        self.db.commit()
        return self.items.get(item.id)

    def delete(self, item_id: str, user_id: str) -> None:
        item = self._get_owned(item_id, user_id)
        public_ids = [image.public_id for image in item.images]
        self.items.delete(item)
        self.db.commit()
        # Best-effort external cleanup; failure must not leave a stuck listing.
        if public_ids:
            from app.integrations.cloudinary_client import cloudinary_gateway

            for public_id in public_ids:
                try:
                    cloudinary_gateway.delete(public_id)
                except Exception:  # noqa: BLE001
                    pass

    def get(self, item_id: str) -> RentalItem:
        item = self.items.get(item_id)
        if item is None:
            raise NotFoundError("Rental item not found.")
        return item

    def search(self, params, *, owner_id: str | None = None) -> tuple[list[RentalItem], int]:
        return self.items.search(
            query=params.q,
            category=params.category.value if params.category else None,
            location=params.location,
            min_price=params.min_price,
            max_price=params.max_price,
            available_from=params.available_from,
            available_to=params.available_to,
            is_available=None if params.include_unavailable else True,
            owner_id=owner_id,
            sort_by=params.sort_by,
            page=params.page,
            page_size=params.page_size,
        )

    def add_window(self, item_id: str, user_id: str, *, window) -> RentalItem:
        item = self._get_owned(item_id, user_id)
        new_start, new_end = window.start_date, window.end_date
        for existing in item.availability_windows:
            if new_start <= existing.end_date and existing.start_date <= new_end:
                raise ConflictError("Availability window overlaps an existing window.")
        self.items.add_window(item, new_start, new_end, window.note)
        self.db.commit()
        return self.items.get(item.id)

    def remove_window(self, item_id: str, window_id: str, user_id: str) -> RentalItem:
        item = self._get_owned(item_id, user_id)
        if not self.items.delete_window(item, window_id):
            raise NotFoundError("Availability window not found.")
        self.db.commit()
        return self.items.get(item.id)

    def replace_windows(self, item_id: str, user_id: str, windows: list) -> RentalItem:
        item = self._get_owned(item_id, user_id)
        triples = [(w.start_date, w.end_date, w.note) for w in windows]
        self._validate_windows(triples)
        self.items.replace_windows(item, triples)
        self.db.commit()
        return self.items.get(item.id)
