"""Item CRUD, database search and availability-window tests."""

from __future__ import annotations

from datetime import date, timedelta


def _create_item(client, headers, name, category, location, price, start=None):
    start = start or date.today() + timedelta(days=1)
    response = client.post(
        "/api/v1/items",
        headers=headers,
        json={
            "name": name,
            "category": category,
            "description": "Test listing",
            "daily_price": price,
            "location": location,
            "condition": "GOOD",
            "availability": [
                {"start_date": start.isoformat(), "end_date": (start + timedelta(days=20)).isoformat()}
            ],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["data"]


def test_item_crud(client, owner, item_id):
    assert client.get(f"/api/v1/items/{item_id}", headers=owner).status_code == 200
    updated = client.patch(
        f"/api/v1/items/{item_id}", headers=owner, json={"daily_price": 125, "location": "Karachi"}
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["daily_price"] == 125
    assert updated.json()["data"]["location"] == "Karachi"
    deleted = client.delete(f"/api/v1/items/{item_id}", headers=owner)
    assert deleted.status_code == 200
    assert client.get(f"/api/v1/items/{item_id}", headers=owner).status_code == 404


def test_database_search_filters(client, owner, item_id):
    _create_item(client, owner, "Canvas Tent", "SPORTS", "Karachi", 40)
    cameras = client.get("/api/v1/items?category=CAMERAS", headers=owner)
    assert cameras.status_code == 200
    assert all(item["category"] == "CAMERAS" for item in cameras.json()["data"])

    cheap = client.get("/api/v1/items?max_price=50", headers=owner)
    assert all(item["daily_price"] <= 50 for item in cheap.json()["data"])
    assert cheap.json()["meta"]["total"] >= 1

    located = client.get("/api/v1/items?location=lah", headers=owner)
    assert any(item["id"] == item_id for item in located.json()["data"])


def test_availability_date_search_excludes_booked_item(client, owner, customer, item_id):
    start = date.today() + timedelta(days=3)
    booking = client.post(
        "/api/v1/bookings",
        headers=customer,
        json={"item_id": item_id, "start_date": start.isoformat(), "end_date": (start + timedelta(days=2)).isoformat()},
    )
    assert booking.status_code == 201, booking.text

    free = client.get(
        f"/api/v1/items?available_from={(start + timedelta(days=10)).isoformat()}&available_to={(start + timedelta(days=11)).isoformat()}",
        headers=customer,
    )
    assert any(item["id"] == item_id for item in free.json()["data"])

    blocked = client.get(
        f"/api/v1/items?available_from={start.isoformat()}&available_to={(start + timedelta(days=2)).isoformat()}",
        headers=customer,
    )
    assert all(item["id"] != item_id for item in blocked.json()["data"])


def test_item_payload_reports_booking_and_next_available_date(client, owner, customer, db):
    from app.repositories.item_repo import ItemRepository
    from app.tools.helpers import item_payload

    today = date.today()
    item = _create_item(client, owner, "Sahiwal Camera", "CAMERAS", "Sahiwal", 80, start=today)
    end = today + timedelta(days=2)
    booking = client.post(
        "/api/v1/bookings",
        headers=customer,
        json={"item_id": item["id"], "start_date": today.isoformat(), "end_date": end.isoformat()},
    )
    assert booking.status_code == 201, booking.text

    loaded_item = ItemRepository(db).get(item["id"])
    payload = item_payload(loaded_item)

    assert payload["availability"]["available_today"] is False
    assert payload["availability"]["busy_periods"] == [
        {"start_date": today.isoformat(), "end_date": end.isoformat(), "status": "PENDING"}
    ]
    assert payload["availability"]["next_available_date"] == (end + timedelta(days=1)).isoformat()


def test_overlapping_availability_windows_rejected(client, owner, item_id):
    start = date.today() + timedelta(days=2)
    response = client.post(
        f"/api/v1/items/{item_id}/availability",
        headers=owner,
        json={"start_date": start.isoformat(), "end_date": (start + timedelta(days=5)).isoformat()},
    )
    assert response.status_code == 409
