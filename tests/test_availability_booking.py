"""Availability, conflicts and booking lifecycle tests."""

from __future__ import annotations

from datetime import date, timedelta


def _request(client, customer, item_id, offset=2, days=2):
    start = date.today() + timedelta(days=offset)
    return client.post(
        "/api/v1/bookings",
        headers=customer,
        json={
            "item_id": item_id,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=days)).isoformat(),
        },
    )


def test_booking_request_approval_and_notification(client, owner, customer, item_id):
    created = _request(client, customer, item_id)
    assert created.status_code == 201, created.text
    booking = created.json()["data"]
    assert booking["status"] == "PENDING"
    assert booking["days"] == 3

    owner_notifications = client.get("/api/v1/notifications", headers=owner)
    assert owner_notifications.json()["meta"]["total"] == 1
    assert owner_notifications.json()["data"][0]["type"] == "BOOKING_REQUEST"

    approved = client.post(f"/api/v1/bookings/{booking['id']}/approve", headers=owner)
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["status"] == "CONFIRMED"
    assert approved.json()["data"]["confirmed_at"] is not None

    customer_notifications = client.get("/api/v1/notifications", headers=customer)
    assert customer_notifications.json()["data"][0]["type"] == "BOOKING_CONFIRMED"


def test_duplicate_and_overlapping_requests_blocked(client, customer, item_id):
    first = _request(client, customer, item_id)
    assert first.status_code == 201
    duplicate = _request(client, customer, item_id)
    assert duplicate.status_code == 409

    overlapping = _request(client, customer, item_id, offset=3)
    assert overlapping.status_code == 409


def test_permissions_and_rejection(client, owner, customer, other_customer, item_id):
    booking = _request(client, customer, item_id).json()["data"]
    forbidden = client.post(f"/api/v1/bookings/{booking['id']}/approve", headers=other_customer)
    assert forbidden.status_code == 403
    rejected = client.post(f"/api/v1/bookings/{booking['id']}/reject", headers=owner)
    assert rejected.status_code == 200
    assert rejected.json()["data"]["status"] == "REJECTED"


def test_approval_revalidates_availability(client, owner, customer, item_id, db):
    from app.models.item import RentalItem

    booking = _request(client, customer, item_id).json()["data"]
    item = db.get(RentalItem, item_id)
    item.is_available = False
    db.commit()

    response = client.post(f"/api/v1/bookings/{booking['id']}/approve", headers=owner)
    assert response.status_code == 409
    assert client.get(f"/api/v1/bookings/{booking['id']}", headers=customer).json()["data"]["status"] == "PENDING"


def test_cancel_and_date_driven_transitions(client, owner, customer, item_id, db):
    from app.models.booking import Booking

    cancelled = _request(client, customer, item_id).json()["data"]
    response = client.post(f"/api/v1/bookings/{cancelled['id']}/cancel", headers=customer)
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "CANCELLED"

    booking = _request(client, customer, item_id, offset=6).json()["data"]
    client.post(f"/api/v1/bookings/{booking['id']}/approve", headers=owner)

    row = db.get(Booking, booking["id"])
    row.start_date = date.today() - timedelta(days=2)
    row.end_date = date.today() - timedelta(days=1)
    db.commit()

    assert client.post("/api/v1/bookings/sync-status", headers=customer).json()["data"]["updated"] >= 1
    active = client.get(f"/api/v1/bookings/{booking['id']}", headers=customer).json()["data"]
    assert active["status"] in {"ACTIVE", "COMPLETED"}
