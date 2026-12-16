"""Aggregate /api/v1 router."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1 import admin, auth, bookings, chat, images, items, notifications, users

router = APIRouter(prefix="/api/v1")
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(users.router, prefix="/users", tags=["users"])
router.include_router(items.router, prefix="/items", tags=["items"])
router.include_router(images.router, prefix="/images", tags=["images"])
router.include_router(chat.router, prefix="/chat", tags=["chat"])
router.include_router(bookings.router, prefix="/bookings", tags=["bookings"])
router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
router.include_router(admin.router, prefix="/admin", tags=["admin"])
