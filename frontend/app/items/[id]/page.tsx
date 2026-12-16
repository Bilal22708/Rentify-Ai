"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import { ListingImage } from "@/components/listing-image";
import { EmptyState, Notice, Spinner, StatusPill, ghostButton, inputClass, labelClass, limeButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import {
  CATEGORY_LABEL,
  CONDITION_LABEL,
  daysBetween,
  formatDate,
  formatDateRange,
  money,
  todayISO,
} from "@/lib/format";
import type { Booking, Item } from "@/lib/types";

function ItemDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeImage, setActiveImage] = useState(0);

  const [startDate, setStartDate] = useState(todayISO(1));
  const [endDate, setEndDate] = useState(todayISO(3));
  const [note, setNote] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/items/${params.id}`)}`);
    }
  }, [authLoading, user, router, params.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api
      .getItem(params.id)
      .then((result) => {
        if (!cancelled) setItem(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load this listing.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, params.id]);

  const days = useMemo(() => daysBetween(startDate, endDate), [startDate, endDate]);
  const total = item ? days * item.daily_price : 0;
  const isOwner = Boolean(item && user && item.owner_id === user.id);

  async function submitBooking(event: FormEvent) {
    event.preventDefault();
    if (!item) return;
    setBookingError("");
    if (days <= 0) {
      setBookingError("Choose an end date on or after the start date.");
      return;
    }
    setBookingBusy(true);
    try {
      const result = await api.createBooking({
        item_id: item.id,
        start_date: startDate,
        end_date: endDate,
        note: note.trim() || undefined,
      });
      setBooking(result.data);
    } catch (err) {
      setBookingError(err instanceof ApiError ? err.message : "Could not send the booking request.");
    } finally {
      setBookingBusy(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Loading listing…
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <EmptyState
          icon="package"
          title="Listing not found"
          body={error || "This item may have been removed."}
          action={
            <Link href="/browse" className={ghostButton}>
              Back to browse
            </Link>
          }
        />
      </div>
    );
  }

  const images = item.images;

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <Link href="/browse" className="inline-flex items-center gap-1.5 text-sm font-medium text-moss transition hover:text-ink">
        <Icon name="chevron-left" className="h-4 w-4" />
        All rentals
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[1.8rem] border border-line bg-paper">
            <ListingImage
              src={images[activeImage]?.url}
              alt={item.name}
              category={item.category}
              sizes="(max-width: 1024px) 100vw, 60vw"
              priority
            />
            {!item.is_available ? (
              <span className="absolute left-4 top-4 rounded-full bg-ink/85 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream">
                Paused by owner
              </span>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  className={`relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border transition ${
                    index === activeImage ? "border-forest ring-2 ring-forest/15" : "border-line opacity-70 hover:opacity-100"
                  }`}
                  aria-label={`Show image ${index + 1}`}
                >
                  <ListingImage src={image.url} alt="" category={item.category} sizes="112px" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-9">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-forest/6 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-forest">
                <Icon name={CATEGORY_ICON[item.category]} className="h-3.5 w-3.5" />
                {CATEGORY_LABEL[item.category]}
              </span>
              <span className="rounded-full border border-line bg-paper px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-moss">
                {CONDITION_LABEL[item.condition]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[11px] font-semibold text-moss">
                <Icon name="map-pin" className="h-3.5 w-3.5" />
                {item.location}
              </span>
            </div>

            <h1 className="mt-5 font-display text-4xl leading-tight tracking-tight text-ink sm:text-5xl">
              {item.name}
            </h1>
            <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-moss">
              {item.description || "The owner hasn't added a description yet."}
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                { icon: "tag" as const, label: "Daily price", value: money(item.daily_price, item.currency) },
                { icon: "calendar" as const, label: "Available windows", value: String(item.availability_windows.length) },
                { icon: "clock" as const, label: "Listed", value: formatDate(item.created_at) },
              ].map((detail) => (
                <div key={detail.label} className="rounded-2xl border border-line bg-paper px-4 py-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
                    <Icon name={detail.icon} className="h-3.5 w-3.5" />
                    {detail.label}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-ink">{detail.value}</p>
                </div>
              ))}
            </div>

            {item.availability_windows.length > 0 ? (
              <div className="mt-8">
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-moss">Owner availability</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {item.availability_windows.map((window) => (
                    <li key={window.id} className="rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink">
                      {formatDateRange(window.start_date, window.end_date)}
                      {window.note ? <span className="text-moss"> · {window.note}</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[1.8rem] border border-line bg-paper p-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-moss">Daily rate</p>
                <p className="mt-1 font-display text-4xl text-ink">
                  {money(item.daily_price, item.currency)}
                  <span className="ml-1 font-sans text-sm font-normal text-moss">/day</span>
                </p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                <span className={`h-1.5 w-1.5 rounded-full ${item.is_available ? "bg-emerald-500" : "bg-stone-400"}`} />
                {item.is_available ? "Bookable" : "Paused"}
              </span>
            </div>

            {isOwner ? (
              <div className="mt-6 rounded-2xl bg-cream p-4">
                <p className="text-sm font-semibold text-ink">This is your listing</p>
                <p className="mt-1 text-xs leading-relaxed text-moss">
                  Manage photos, prices and availability from your dashboard.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link href={`/items/${item.id}/edit`} className={`${ghostButton} w-full`}>
                    <Icon name="edit" className="h-4 w-4" /> Edit listing
                  </Link>
                  <Link href="/dashboard" className={`${limeButton} w-full`}>
                    View bookings
                  </Link>
                </div>
              </div>
            ) : booking ? (
              <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-600 text-white">
                  <Icon name="check" className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-semibold text-emerald-900">Request sent</p>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  {formatDateRange(booking.start_date, booking.end_date)} · {booking.days} day
                  {booking.days === 1 ? "" : "s"} · {money(booking.total_price_snapshot, item.currency)}
                </p>
                <div className="mt-3">
                  <StatusPill status={booking.status} />
                </div>
                <Link href="/dashboard?tab=bookings" className="mt-4 inline-flex text-xs font-semibold text-emerald-900 underline decoration-emerald-300 underline-offset-4">
                  Track it in your dashboard
                </Link>
              </div>
            ) : (
              <form onSubmit={submitBooking} className="mt-5 space-y-4">
                {bookingError ? <Notice>{bookingError}</Notice> : null}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass} htmlFor="start-date">
                      From
                    </label>
                    <input
                      id="start-date"
                      type="date"
                      required
                      min={todayISO()}
                      value={startDate}
                      onChange={(event) => {
                        setStartDate(event.target.value);
                        if (event.target.value > endDate) setEndDate(event.target.value);
                      }}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="end-date">
                      To
                    </label>
                    <input
                      id="end-date"
                      type="date"
                      required
                      min={startDate || todayISO()}
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass} htmlFor="note">
                    Note for the owner <span className="font-normal normal-case tracking-normal text-moss/60">(optional)</span>
                  </label>
                  <textarea
                    id="note"
                    rows={3}
                    value={note}
                    maxLength={1000}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Pickup time, what you'll use it for…"
                    className={inputClass}
                  />
                </div>

                <div className="rounded-2xl bg-cream p-4 text-sm">
                  <div className="flex items-center justify-between text-moss">
                    <span>
                      {money(item.daily_price, item.currency)} × {days || 0} day{days === 1 ? "" : "s"}
                    </span>
                    <span>{money(total, item.currency)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-line pt-2 font-semibold text-ink">
                    <span>Total</span>
                    <span>{money(total, item.currency)}</span>
                  </div>
                </div>

                <button type="submit" disabled={bookingBusy || !item.is_available} className={`${limeButton} w-full`}>
                  {bookingBusy ? <Spinner /> : <Icon name="calendar" className="h-4 w-4" />}
                  {bookingBusy ? "Sending request…" : "Request booking"}
                </button>
                <p className="text-center text-[11px] leading-relaxed text-moss">
                  The owner reviews every request. You won&apos;t be charged here.
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function ItemDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
          <Spinner /> Loading listing…
        </div>
      }
    >
      <ItemDetailContent />
    </Suspense>
  );
}
