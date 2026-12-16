"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { EmptyState, Notice, Spinner, StatusPill, ghostButton, inputClass, limeButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatDateRange, money, relativeTime } from "@/lib/format";
import type { Booking, BookingStatus } from "@/lib/types";

const STATUS_OPTIONS: { value: BookingStatus | ""; label: string }[] = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "ACTIVE", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

const CANCELLABLE: BookingStatus[] = ["PENDING", "APPROVED", "CONFIRMED"];
const CONTACT_STATUSES: BookingStatus[] = ["APPROVED", "CONFIRMED", "ACTIVE", "COMPLETED"];

export function DashboardBookings({ role }: { role: "customer" | "owner" }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [status, setStatus] = useState<BookingStatus | "">(role === "owner" ? "PENDING" : "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const load = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setError("");
      try {
        // Reconcile date-driven statuses (CONFIRMED → ACTIVE → COMPLETED) first.
        await api.syncBookingStatuses().catch(() => undefined);
        const result = await api.listBookings({ role, status, page_size: 100 });
        setBookings(result.data);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Could not load bookings.");
      } finally {
        setLoading(false);
      }
    },
    [role, status],
  );

  useEffect(() => {
    // Booking rows come from the API; load() resolves into state asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function act(bookingId: string, action: "approve" | "reject" | "cancel") {
    setBusyId(bookingId);
    setActionError("");
    try {
      const fn =
        action === "approve" ? api.approveBooking : action === "reject" ? api.rejectBooking : api.cancelBooking;
      const result = await fn(bookingId);
      setBookings((previous) => {
        const next = previous.map((booking) => (booking.id === bookingId ? result.data : booking));
        // If a status filter is active, drop rows that no longer match it.
        return status ? next.filter((booking) => booking.status === status) : next;
      });
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : `Could not ${action} the booking.`);
    } finally {
      setBusyId(null);
    }
  }

  async function copyEmail(bookingId: string, email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(bookingId);
      window.setTimeout(() => setCopiedId((current) => (current === bookingId ? null : current)), 2000);
    } catch {
      setActionError("Could not copy the email address. Select and copy it manually.");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-moss">
          {role === "owner"
            ? "Requests from renters for your items. Approve to confirm instantly."
            : "Every request you've sent, newest first."}
        </p>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as BookingStatus | "")}
            className={`${inputClass} w-auto py-2.5`}
            aria-label="Filter by status"
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => load(false)} className={ghostButton} aria-label="Refresh">
            <Icon name="clock" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {actionError ? <div className="mt-4"><Notice>{actionError}</Notice></div> : null}
      {error ? <div className="mt-4"><Notice>{error}</Notice></div> : null}

      {loading ? (
        <div className="flex items-center gap-3 py-16 text-sm text-moss">
          <Spinner /> Loading bookings…
        </div>
      ) : bookings.length === 0 && !error ? (
        <EmptyState
          icon="calendar"
          title={role === "owner" ? "No requests here" : "No bookings yet"}
          body={
            role === "owner"
              ? "When someone requests one of your items, it shows up here for a one-tap decision."
              : "Find something you need and send your first booking request."
          }
          action={
            role === "customer" ? (
              <Link href="/browse" className={limeButton}>
                <Icon name="search" className="h-4 w-4" /> Browse rentals
              </Link>
            ) : undefined
          }
        />
      ) : (
        <ul className="mt-5 space-y-3">
          {bookings.map((booking) => {
            const busy = busyId === booking.id;
            return (
              <li key={booking.id} className="rounded-[1.4rem] border border-line bg-paper p-4 sm:p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <Link
                    href={`/items/${booking.item_id}`}
                    className="relative grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-cream"
                  >
                    {booking.item_image_url ? (
                      <Image src={booking.item_image_url} alt="" fill sizes="80px" className="object-cover" />
                    ) : (
                      <Icon name="package" className="h-6 w-6 text-forest/30" />
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/items/${booking.item_id}`}
                        className="truncate font-display text-lg text-ink hover:text-forest"
                      >
                        {booking.item_name ?? "Removed listing"}
                      </Link>
                      <StatusPill status={booking.status} />
                    </div>
                    <p className="mt-1 text-sm text-ink">
                      {formatDateRange(booking.start_date, booking.end_date)}
                      <span className="text-moss">
                        {" "}· {booking.days} day{booking.days === 1 ? "" : "s"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-moss">
                      {role === "owner"
                        ? `From ${booking.customer_name ?? "a renter"}`
                        : `Requested ${relativeTime(booking.created_at)}`}
                      {role === "owner" ? ` · ${relativeTime(booking.created_at)}` : ""}
                    </p>
                    {booking.note ? (
                      <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-xs italic leading-relaxed text-moss">
                        “{booking.note}”
                      </p>
                    ) : null}
                    {CONTACT_STATUSES.includes(booking.status) ? (
                      (() => {
                        const email = role === "owner" ? booking.customer_email : booking.owner_email;
                        if (!email) return null;
                        return (
                          <div className="mt-3 rounded-xl border border-forest/15 bg-forest/5 p-3">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
                              {role === "owner" ? "Renter contact" : "Owner contact"}
                            </p>
                            <a
                              href={`mailto:${email}`}
                              className="block truncate text-sm font-semibold text-forest hover:underline"
                            >
                              {email}
                            </a>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <a
                                href={`mailto:${email}`}
                                className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-cream transition hover:bg-forest-soft"
                              >
                                <Icon name="mail" className="h-3.5 w-3.5" /> Send email
                              </a>
                              <button
                                type="button"
                                onClick={() => copyEmail(booking.id, email)}
                                className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-paper px-4 py-2 text-xs font-semibold text-forest transition hover:border-forest/40"
                              >
                                <Icon name={copiedId === booking.id ? "check" : "mail"} className="h-3.5 w-3.5" />
                                {copiedId === booking.id ? "Copied" : "Copy"}
                              </button>
                            </div>
                          </div>
                        );
                      })()
                    ) : null}
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-lg font-semibold text-ink">{money(booking.total_price_snapshot)}</p>
                    <p className="text-[11px] text-moss">{money(booking.daily_price_snapshot)}/day</p>
                  </div>
                </div>

                {(role === "owner" && booking.status === "PENDING") || CANCELLABLE.includes(booking.status) ? (
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
                    {CANCELLABLE.includes(booking.status) ? (
                      <button
                        type="button"
                        onClick={() => act(booking.id, "cancel")}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="close" className="h-3.5 w-3.5" />}
                        Cancel
                      </button>
                    ) : null}
                    {role === "owner" && booking.status === "PENDING" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => act(booking.id, "reject")}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-50"
                        >
                          <Icon name="close" className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => act(booking.id, "approve")}
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 rounded-full bg-lime px-5 py-2 text-xs font-semibold text-forest transition hover:bg-[#e4fa86] disabled:opacity-50"
                        >
                          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="check" className="h-3.5 w-3.5" />}
                          Approve
                        </button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
