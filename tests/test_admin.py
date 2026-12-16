"""Role separation and administrator endpoints."""

from __future__ import annotations

from sqlalchemy import select

from app.models.enums import UserRole
from app.models.user import User
from tests.conftest import auth_headers


def _promote(db, email: str) -> None:
    user = db.scalar(select(User).where(User.email == email))
    assert user is not None
    user.role = UserRole.ADMIN.value
    db.add(user)
    db.commit()


def test_regular_user_cannot_access_admin_routes(client, owner):
    response = client.get("/api/v1/admin/users", headers=owner)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"


def test_admin_sees_stats_and_users(client, db, customer):
    headers = auth_headers(client, "admin-user@example.com", full_name="Boss")
    _promote(db, "admin-user@example.com")

    stats = client.get("/api/v1/admin/stats", headers=headers)
    assert stats.status_code == 200, stats.text
    assert stats.json()["data"]["admins"] == 1
    assert stats.json()["data"]["users"] == 2

    users = client.get("/api/v1/admin/users", headers=headers)
    assert users.status_code == 200, users.text
    roles = {entry["email"]: entry["role"] for entry in users.json()["data"]}
    assert roles["admin-user@example.com"] == "ADMIN"
    assert roles["customer@example.com"] == "USER"


def test_admin_can_change_role_and_deactivate(client, db, customer):
    headers = auth_headers(client, "admin-2@example.com", full_name="Boss Two")
    _promote(db, "admin-2@example.com")

    user_id = db.scalar(select(User.id).where(User.email == "customer@example.com"))
    patched = client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers=headers,
        json={"role": "ADMIN"},
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["data"]["role"] == "ADMIN"

    deactivated = client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers=headers,
        json={"is_active": False},
    )
    assert deactivated.status_code == 200, deactivated.text
    assert deactivated.json()["data"]["is_active"] is False

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "customer@example.com", "password": "Password123!"},
    )
    assert login.status_code == 401


def test_admin_cannot_demote_the_last_admin(client, db):
    headers = auth_headers(client, "only-admin@example.com", full_name="Only Boss")
    admin_id = db.scalar(select(User.id).where(User.email == "only-admin@example.com"))
    _promote(db, "only-admin@example.com")

    response = client.patch(
        f"/api/v1/admin/users/{admin_id}",
        headers=headers,
        json={"role": "USER"},
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "conflict"


def test_admin_can_see_all_listings_and_bookings(client, db, item_id, customer, owner):
    from datetime import date, timedelta

    start = date.today() + timedelta(days=3)
    client.post(
        "/api/v1/bookings",
        headers=customer,
        json={
            "item_id": item_id,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=2)).isoformat(),
        },
    )
    headers = auth_headers(client, "overseer@example.com", full_name="Overseer")
    _promote(db, "overseer@example.com")

    items = client.get("/api/v1/admin/items", headers=headers)
    assert items.status_code == 200, items.text
    assert items.json()["meta"]["total"] >= 1

    bookings = client.get("/api/v1/admin/bookings", headers=headers)
    assert bookings.status_code == 200, bookings.text
    assert bookings.json()["meta"]["total"] >= 1
