"""Contact details are released only after the owner accepts a request."""

from __future__ import annotations

from datetime import date, timedelta

from app.models.booking import Booking
from app.services.booking_service import BookingService


def _request(client, customer: dict, item_id: str) -> str:
    start = date.today() + timedelta(days=4)
    response = client.post(
        "/api/v1/bookings",
        headers=customer,
        json={
            "item_id": item_id,
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=2)).isoformat(),
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["data"]["id"]


def test_contact_revealed_only_after_approval(client, db, owner, customer, item_id):
    booking_id = _request(client, customer, item_id)

    pending = client.get(f"/api/v1/bookings/{booking_id}", headers=owner)
    assert pending.status_code == 200, pending.text
    assert pending.json()["data"]["customer_email"] is None
    assert pending.json()["data"]["owner_email"] is None

    approved = client.post(f"/api/v1/bookings/{booking_id}/approve", headers=owner)
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["customer_email"] == "customer@example.com"

    customer_view = client.get(f"/api/v1/bookings/{booking_id}", headers=customer)
    assert customer_view.status_code == 200, customer_view.text
    assert customer_view.json()["data"]["owner_email"] == "owner@example.com"
    assert customer_view.json()["data"]["customer_email"] is None

    # The AI assistant serialization never exposes contact details.
    ai_view = BookingService.to_out(db.get(Booking, booking_id))
    assert ai_view.customer_email is None
    assert ai_view.owner_email is None


def test_approval_notifies_both_parties_with_contact_email(client, owner, customer, item_id):
    booking_id = _request(client, customer, item_id)
    assert client.post(f"/api/v1/bookings/{booking_id}/approve", headers=owner).status_code == 200

    owner_notes = client.get("/api/v1/notifications", headers=owner).json()["data"]
    customer_notes = client.get("/api/v1/notifications", headers=customer).json()["data"]

    assert any(
        note["payload"].get("contact_email") == "customer@example.com" for note in owner_notes
    )
    assert any(note["payload"].get("contact_email") == "owner@example.com" for note in customer_notes)


def test_non_participant_cannot_read_booking(client, other_customer, customer, item_id):
    booking_id = _request(client, customer, item_id)
    response = client.get(f"/api/v1/bookings/{booking_id}", headers=other_customer)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "forbidden"
    assert "customer_email" not in response.text
