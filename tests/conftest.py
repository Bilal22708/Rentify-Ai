"""Shared pytest fixtures. External APIs are mocked; internal logic is not."""

from __future__ import annotations

import io
import os
from collections.abc import Generator
from datetime import date, timedelta

os.environ.setdefault("JWT_SECRET_KEY", "test-only-jwt-secret-not-used-in-production")

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import *  # noqa: F401,F403 - register tables


@pytest.fixture()
def db_engine():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(engine)
    yield engine
    engine.dispose()


@pytest.fixture()
def db(db_engine) -> Generator:
    session = sessionmaker(bind=db_engine, autoflush=False, expire_on_commit=False, future=True)()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db) -> Generator[TestClient, None, None]:
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def auth_headers(client: TestClient, email: str, password: str = "Password123!", full_name: str = "Test User") -> dict:
    response = client.post(
        "/api/v1/auth/register", json={"email": email, "password": password, "full_name": full_name}
    )
    assert response.status_code == 201, response.text
    token = response.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def owner(client) -> dict:
    return auth_headers(client, "owner@example.com", full_name="Owner One")


@pytest.fixture()
def customer(client) -> dict:
    return auth_headers(client, "customer@example.com", full_name="Customer One")


@pytest.fixture()
def other_customer(client) -> dict:
    return auth_headers(client, "other@example.com", full_name="Other Customer")


@pytest.fixture()
def item_id(client, owner) -> str:
    start = date.today() + timedelta(days=2)
    response = client.post(
        "/api/v1/items",
        headers=owner,
        json={
            "name": "Sony A7 Camera",
            "category": "CAMERAS",
            "description": "Mirrorless camera with two lenses",
            "daily_price": 100,
            "location": "Lahore",
            "condition": "GOOD",
            "availability": [{"start_date": start.isoformat(), "end_date": (start + timedelta(days=30)).isoformat()}],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["data"]["id"]


@pytest.fixture()
def png_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10), color=(120, 120, 120)).save(buffer, format="PNG")
    return buffer.getvalue()


class FakeCloudinary:
    configured = True

    def __init__(self) -> None:
        self.uploaded: list[str] = []
        self.deleted: list[str] = []

    def upload(self, data: bytes, *, folder: str = "rentify-ai/items", public_id: str | None = None) -> tuple[str, str]:
        pid = public_id or f"rentify-items/fake-{len(self.uploaded)}"
        self.uploaded.append(pid)
        return f"https://res.cloudinary.com/test/image/upload/{pid}.png", pid

    def delete(self, public_id: str) -> None:
        self.deleted.append(public_id)


@pytest.fixture()
def fake_cloudinary(monkeypatch) -> FakeCloudinary:
    gateway = FakeCloudinary()
    monkeypatch.setattr("app.integrations.cloudinary_client.cloudinary_gateway", gateway)
    monkeypatch.setattr("app.services.image_service.cloudinary_gateway", gateway)
    return gateway
