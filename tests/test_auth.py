"""Authentication and permission tests."""

from __future__ import annotations


def test_register_login_and_me(client):
    registered = client.post(
        "/api/v1/auth/register",
        json={"email": "user1@example.com", "password": "Password123!", "full_name": "User One"},
    )
    assert registered.status_code == 201
    data = registered.json()["data"]
    assert data["access_token"] and data["refresh_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.json()["data"]["email"] == "user1@example.com"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "user1@example.com", "password": "Password123!"},
    )
    assert login.status_code == 200
    assert login.json()["data"]["access_token"]


def test_duplicate_email_and_bad_password(client):
    payload = {"email": "dup@example.com", "password": "Password123!", "full_name": "Dup User"}
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    assert client.post("/api/v1/auth/register", json=payload).status_code == 409
    bad = client.post(
        "/api/v1/auth/login", json={"email": "dup@example.com", "password": "WrongPassword!"}
    )
    assert bad.status_code == 401


def test_refresh_rotation(client):
    registered = client.post(
        "/api/v1/auth/register",
        json={"email": "refresh@example.com", "password": "Password123!", "full_name": "Refresh User"},
    ).json()["data"]
    old_refresh = registered["refresh_token"]
    rotated = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert rotated.status_code == 200
    assert rotated.json()["data"]["refresh_token"] != old_refresh
    reuse = client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh})
    assert reuse.status_code == 401


def test_protected_endpoint_requires_token(client):
    response = client.get("/api/v1/items")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_only_owner_can_update_item(client, owner, customer, item_id):
    payload = {"name": "Hacked name"}
    forbidden = client.patch(f"/api/v1/items/{item_id}", headers=customer, json=payload)
    assert forbidden.status_code == 403
    allowed = client.patch(f"/api/v1/items/{item_id}", headers=owner, json=payload)
    assert allowed.status_code == 200
    assert allowed.json()["data"]["name"] == "Hacked name"
