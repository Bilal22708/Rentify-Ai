"""Cloudinary-backed image workflow tests (external SDK mocked)."""

from __future__ import annotations


def test_upload_list_delete_and_reorder(client, owner, item_id, png_bytes, fake_cloudinary):
    uploaded = client.post(
        f"/api/v1/images/items/{item_id}",
        headers=owner,
        files=[("files", ("one.png", png_bytes, "image/png")), ("files", ("two.png", png_bytes, "image/png"))],
    )
    assert uploaded.status_code == 201, uploaded.text
    images = uploaded.json()["data"]
    assert len(images) == 2
    assert all(image["url"].startswith("https://") for image in images)

    item = client.get(f"/api/v1/items/{item_id}", headers=owner).json()["data"]
    assert len(item["images"]) == 2

    reordered = client.put(
        f"/api/v1/images/items/{item_id}/reorder",
        headers=owner,
        json={"image_ids": [images[1]["id"], images[0]["id"]]},
    )
    assert reordered.status_code == 200
    assert reordered.json()["data"][0]["id"] == images[1]["id"]

    deleted = client.delete(f"/api/v1/images/{images[0]['id']}", headers=owner)
    assert deleted.status_code == 200
    assert fake_cloudinary.deleted == [images[0]["public_id"]]


def test_replace_images(client, owner, item_id, png_bytes, fake_cloudinary):
    first = client.post(
        f"/api/v1/images/items/{item_id}",
        headers=owner,
        files=[("files", ("old.png", png_bytes, "image/png"))],
    )
    assert first.status_code == 201
    old_public_id = first.json()["data"][0]["public_id"]

    replaced = client.put(
        f"/api/v1/images/items/{item_id}",
        headers=owner,
        files=[("files", ("new.png", png_bytes, "image/png"))],
    )
    assert replaced.status_code == 200, replaced.text
    images = replaced.json()["data"]
    assert len(images) == 1
    assert images[0]["public_id"] != old_public_id
    assert old_public_id in fake_cloudinary.deleted
    assert len(client.get(f"/api/v1/items/{item_id}", headers=owner).json()["data"]["images"]) == 1


def test_invalid_image_type_rejected(client, owner, item_id, png_bytes, fake_cloudinary):
    response = client.post(
        f"/api/v1/images/items/{item_id}",
        headers=owner,
        files=[("files", ("bad.txt", b"not an image", "text/plain"))],
    )
    assert response.status_code == 422
    assert fake_cloudinary.uploaded == []


def test_cloudinary_not_configured_returns_clear_error(client, owner, item_id, png_bytes, monkeypatch):
    from app.core.errors import ConfigurationError
    from app.services import image_service

    def fail(*args, **kwargs):
        raise ConfigurationError("Cloudinary is not configured.")

    monkeypatch.setattr(image_service, "cloudinary_gateway", type("GW", (), {"upload": staticmethod(fail)})())
    response = client.post(
        f"/api/v1/images/items/{item_id}",
        headers=owner,
        files=[("files", ("one.png", png_bytes, "image/png"))],
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "configuration_error"
