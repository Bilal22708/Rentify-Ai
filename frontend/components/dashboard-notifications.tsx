"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { EmptyState, Notice, Spinner, ghostButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import type { AppNotification } from "@/lib/types";

const TYPE_ICON: Record<string, IconName> = {
  BOOKING_REQUEST: "calendar",
  BOOKING_APPROVED: "check",
  BOOKING_CONFIRMED: "check",
  BOOKING_REJECTED: "close",
  BOOKING_CANCELLED: "close",
  BOOKING_STATUS: "clock",
};

export function DashboardNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listNotifications({ page_size: 50 })
      .then((result) => {
        if (!cancelled) setNotifications(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load notifications.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const unread = notifications.filter((notification) => !notification.is_read).length;

  async function markRead(notification: AppNotification) {
    if (notification.is_read) return;
    try {
      await api.markNotificationRead(notification.id);
      setNotifications((previous) =>
        previous.map((entry) => (entry.id === notification.id ? { ...entry, is_read: true } : entry)),
      );
    } catch {
      // Non-critical; leave the unread dot in place.
    }
  }

  async function markAllRead() {
    setBusy(true);
    setError("");
    try {
      await api.markAllNotificationsRead();
      setNotifications((previous) => previous.map((entry) => ({ ...entry, is_read: true })));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not mark notifications as read.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-moss">
        <Spinner /> Loading notifications…
      </div>
    );
  }

  if (error && notifications.length === 0) return <Notice>{error}</Notice>;

  if (notifications.length === 0) {
    return (
      <EmptyState
        icon="bell"
        title="All quiet"
        body="Booking requests, approvals and cancellations will show up here."
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-moss">
          {unread > 0 ? `${unread} unread` : "You're all caught up"}
        </p>
        {unread > 0 ? (
          <button type="button" onClick={markAllRead} disabled={busy} className={ghostButton}>
            {busy ? <Spinner /> : <Icon name="check" className="h-4 w-4" />}
            Mark all read
          </button>
        ) : null}
      </div>

      {error ? <div className="mt-4"><Notice>{error}</Notice></div> : null}

      <ul className="mt-5 space-y-2">
        {notifications.map((notification) => (
          <li
            key={notification.id}
            className={`flex items-start gap-3.5 rounded-[1.4rem] border p-4 transition ${
              notification.is_read ? "border-line bg-paper/60" : "border-forest/15 bg-paper"
            }`}
          >
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                notification.is_read ? "bg-forest/5 text-moss" : "bg-forest text-lime"
              }`}
            >
              <Icon name={TYPE_ICON[notification.type] ?? "bell"} className="h-[18px] w-[18px]" />
            </span>
            <button
              type="button"
              onClick={() => markRead(notification)}
              className="min-w-0 flex-1 text-left"
              aria-label={notification.is_read ? notification.title : `Mark "${notification.title}" as read`}
            >
              <span className="flex items-center gap-2">
                <span className={`truncate text-sm ${notification.is_read ? "font-medium text-moss" : "font-semibold text-ink"}`}>
                  {notification.title}
                </span>
                {!notification.is_read ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime ring-1 ring-forest/30" /> : null}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-moss">{notification.body}</span>
              <span className="mt-1 block text-[11px] text-moss/70">{relativeTime(notification.created_at)}</span>
            </button>
            {notification.related_booking_id ? (
              <Link
                href="/dashboard?tab=requests"
                className="shrink-0 text-xs font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4"
              >
                View
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
