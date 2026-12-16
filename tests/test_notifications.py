"""Notification endpoints."""

from __future__ import annotations


def test_notification_read_flow(client, owner, customer, item_id):
    from datetime import date, timedelta

    start = date.today() + timedelta(days=2)
    client.post(
        "/api/v1/bookings",
        headers=customer,
        json={"item_id": item_id, "start_date": start.isoformat(), "end_date": (start + timedelta(days=1)).isoformat()},
    )
    notifications = client.get("/api/v1/notifications", headers=owner).json()["data"]
    assert len(notifications) == 1

    read = client.patch(f"/api/v1/notifications/{notifications[0]['id']}/read", headers=owner)
    assert read.status_code == 200
    assert read.json()["data"]["is_read"] is True

    assert client.get("/api/v1/notifications?unread_only=true", headers=owner).json()["meta"]["total"] == 0
