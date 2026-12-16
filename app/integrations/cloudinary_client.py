"""Cloudinary image storage gateway.

Secrets come from the existing .env value and are never logged.
"""

from __future__ import annotations

import io
import logging

import cloudinary
import cloudinary.uploader

from app.core.config import settings
from app.core.errors import ConfigurationError, ExternalServiceError

logger = logging.getLogger(__name__)


class CloudinaryGateway:
    def __init__(self) -> None:
        config = settings.cloudinary
        self._configured = config is not None
        if config is not None:
            cloudinary.config(
                cloud_name=config.cloud_name,
                api_key=config.api_key,
                api_secret=config.api_secret,
                secure=True,
            )

    @property
    def configured(self) -> bool:
        return self._configured

    def _require_config(self) -> None:
        if not self._configured:
            raise ConfigurationError(
                "Cloudinary is not configured. Set CLOUDINARY_URL with real cloud_name, api_key and api_secret."
            )

    def upload(
        self,
        data: bytes,
        *,
        folder: str = "rentify-ai/items",
        public_id: str | None = None,
    ) -> tuple[str, str]:
        self._require_config()
        try:
            result = cloudinary.uploader.upload(
                io.BytesIO(data),
                folder=folder,
                public_id=public_id,
                resource_type="image",
                overwrite=public_id is not None,
                unique_filename=public_id is None,
            )
        except Exception as exc:  # noqa: BLE001 - external SDK errors vary
            logger.exception("Cloudinary upload failed")
            raise ExternalServiceError("Image upload failed.") from exc
        return result["secure_url"], result["public_id"]

    def delete(self, public_id: str) -> None:
        self._require_config()
        try:
            cloudinary.uploader.destroy(public_id, resource_type="image", invalidate=True)
        except Exception as exc:  # noqa: BLE001
            logger.exception("Cloudinary deletion failed for public_id %s", public_id)
            raise ExternalServiceError("Image deletion failed.") from exc


cloudinary_gateway = CloudinaryGateway()
