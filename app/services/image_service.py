"""Validated image upload/deletion with Cloudinary persistence."""

from __future__ import annotations

import io
import logging
import uuid

from fastapi import UploadFile
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import ForbiddenError, NotFoundError, ValidationAppError
from app.integrations.cloudinary_client import cloudinary_gateway
from app.models.item import ItemImage, RentalItem
from app.repositories.item_repo import ItemRepository

logger = logging.getLogger(__name__)

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
MAX_FILE_BYTES = int(settings.max_upload_mb * 1024 * 1024)
MAX_FILES_PER_ITEM = 10


class ImageService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.items = ItemRepository(db)

    def _get_owned(self, item_id: str, user_id: str) -> RentalItem:
        item = self.items.get(item_id)
        if item is None:
            raise NotFoundError("Rental item not found.")
        if item.owner_id != user_id:
            raise ForbiddenError("Only the item owner can manage images.")
        return item

    @staticmethod
    async def _read_validated(upload: UploadFile) -> bytes:
        if upload.content_type not in ALLOWED_CONTENT_TYPES:
            raise ValidationAppError(f"Unsupported image type: {upload.content_type}")
        data = await upload.read()
        if not data:
            raise ValidationAppError("Uploaded image is empty.")
        if len(data) > MAX_FILE_BYTES:
            raise ValidationAppError(f"Image exceeds the {settings.max_upload_mb:g} MB limit.")
        try:
            with Image.open(io.BytesIO(data)) as image:
                image.verify()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise ValidationAppError("Uploaded file is not a valid image.") from exc
        return data

    async def upload(self, item_id: str, user_id: str, uploads: list[UploadFile]) -> list[ItemImage]:
        item = self._get_owned(item_id, user_id)
        if not uploads:
            raise ValidationAppError("At least one image is required.")
        if len(item.images) + len(uploads) > MAX_FILES_PER_ITEM:
            raise ValidationAppError(f"An item can have at most {MAX_FILES_PER_ITEM} images.")
        created = []
        for upload in uploads:
            data = await self._read_validated(upload)
            public_id = f"rentify-items/{item.id}/{uuid.uuid4().hex}"
            url, stored_public_id = cloudinary_gateway.upload(data, public_id=public_id)
            image = self.items.add_image(item, url=url, public_id=stored_public_id, sort_order=len(item.images))
            created.append(image)
        self.db.commit()
        return created

    async def replace(self, item_id: str, user_id: str, uploads: list[UploadFile]) -> list[ItemImage]:
        item = self._get_owned(item_id, user_id)
        if not uploads:
            raise ValidationAppError("At least one image is required.")
        for image in list(item.images):
            cloudinary_gateway.delete(image.public_id)
        # Removing from the relationship lets delete-orphan cascade clean up the rows
        # and keeps the loaded collection accurate for the subsequent upload.
        item.images.clear()
        self.db.flush()
        return await self.upload(item_id, user_id, uploads)

    def delete(self, image_id: str, user_id: str) -> None:
        image = self.items.get_image(image_id)
        if image is None:
            raise NotFoundError("Image not found.")
        item = self.items.get(image.item_id)
        if item is None or item.owner_id != user_id:
            raise ForbiddenError("Only the item owner can delete images.")
        cloudinary_gateway.delete(image.public_id)
        self.items.delete_image(image)
        self.db.commit()

    def reorder(self, item_id: str, user_id: str, image_ids: list[str]) -> list[ItemImage]:
        item = self._get_owned(item_id, user_id)
        try:
            images = self.items.reorder_images(item, image_ids)
        except ValueError as exc:
            raise ValidationAppError(str(exc)) from exc
        self.db.commit()
        return images
