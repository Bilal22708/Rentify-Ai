"""Item image endpoints."""

from __future__ import annotations

from fastapi import APIRouter, File, UploadFile, status

from app.core.deps import CurrentUser, DbSession
from app.core.responses import ApiResponse, ok
from app.schemas.image import ImageOut, ImageReorderRequest
from app.services.image_service import ImageService

router = APIRouter()


@router.post(
    "/items/{item_id}",
    response_model=ApiResponse[list[ImageOut]],
    status_code=status.HTTP_201_CREATED,
)
async def upload_images(
    db: DbSession,
    current_user: CurrentUser,
    item_id: str,
    files: list[UploadFile] = File(...),
):
    created = await ImageService(db).upload(item_id, current_user.id, files)
    return ok([ImageOut.model_validate(image) for image in created], "Images uploaded.")


@router.put("/items/{item_id}", response_model=ApiResponse[list[ImageOut]])
async def replace_images(
    db: DbSession,
    current_user: CurrentUser,
    item_id: str,
    files: list[UploadFile] = File(...),
):
    images = await ImageService(db).replace(item_id, current_user.id, files)
    return ok([ImageOut.model_validate(image) for image in images], "Images replaced.")


@router.put("/items/{item_id}/reorder", response_model=ApiResponse[list[ImageOut]])
def reorder_images(db: DbSession, current_user: CurrentUser, item_id: str, payload: ImageReorderRequest):
    images = ImageService(db).reorder(item_id, current_user.id, payload.image_ids)
    return ok([ImageOut.model_validate(image) for image in images])


@router.delete("/{image_id}", response_model=ApiResponse[dict])
def delete_image(db: DbSession, current_user: CurrentUser, image_id: str):
    ImageService(db).delete(image_id, current_user.id)
    return ok({"deleted": True}, "Image deleted.")
