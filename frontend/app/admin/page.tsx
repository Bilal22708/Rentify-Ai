"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon, type IconName } from "@/components/icons";
import { EmptyState, Notice, Spinner, StatusPill } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, formatDate, formatDateRange, initials, money, relativeTime } from "@/lib/format";
import type { AdminStats, Booking, Item, User } from "@/lib/types";

const TABS = [
  { key: "overview", label: "Overview", icon: "shield" as IconName },
  { key: "users", label: "Users", icon: "user" as IconName },
  { key: "listings", label: "Listings", icon: "package" as IconName },
  { key: "bookings", label: "Bookings", icon: "calendar" as IconName },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function isTab(value: string | null): value is TabKey {
  return TABS.some((tab) => tab.key === value);
}

function errorText(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .adminStats()
      .then((result) => {
        if (!cancelled) setStats(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load platform stats."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <Notice>{error}</Notice>;

  const cards: { label: string; value: number | undefined; icon: IconName; hint: string }[] = [
    { label: "Total users", value: stats?.users, icon: "user", hint: `${stats?.admins ?? 0} admin(s)` },
    { label: "Listings", value: stats?.items, icon: "package", hint: `${stats?.active_items ?? 0} live` },
    { label: "Bookings", value: stats?.bookings, icon: "calendar", hint: "all time" },
    {
      label: "Pending approvals",
      value: stats?.pending_bookings,
      icon: "zap",
      hint: "need owner action",
    },
  ];

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-[1.4rem] border border-line bg-paper p-5">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
              <Icon name={card.icon} className="h-3.5 w-3.5" />
              {card.label}
            </span>
            <p className="mt-3 font-display text-4xl text-ink">
              {card.value === undefined ? <span className="inline-block h-8 w-12 animate-pulse rounded-lg bg-forest/10" /> : card.value}
            </p>
            <p className="mt-1 text-xs text-moss">{card.hint}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-[1.4rem] border border-line bg-paper p-6">
        <h2 className="font-display text-2xl text-ink">Platform control</h2>
        <p className="mt-1 text-sm text-moss">
          As an administrator you can review every account, listing and booking on Rentify AI.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/admin?tab=users" className="ghostButton">
            <Icon name="user" className="h-4 w-4" /> Manage users
          </Link>
          <Link href="/admin?tab=bookings" className="ghostButton">
            <Icon name="calendar" className="h-4 w-4" /> Review bookings
          </Link>
        </div>
      </div>
    </div>
  );
}

function AdminUsers({ currentUserId }: { currentUserId: string }) {
  const { reload } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;
    api
      .adminListUsers({ page_size: 100 })
      .then((result) => {
        if (!cancelled) setUsers(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load users."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load]);

  async function update(user: User, payload: { role?: "USER" | "ADMIN"; is_active?: boolean }) {
    setBusyId(user.id);
    setError("");
    try {
      const result = await api.adminUpdateUser(user.id, payload);
      setUsers((previous) => previous.map((entry) => (entry.id === result.data.id ? result.data : entry)));
      if (user.id === currentUserId) await reload();
    } catch (err) {
      setError(errorText(err, "Could not update the user."));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-moss">
        <Spinner /> Loading users…
      </div>
    );
  }
  if (error && users.length === 0) return <Notice>{error}</Notice>;
  if (users.length === 0) {
    return <EmptyState icon="user" title="No users" body="Registered accounts will appear here." />;
  }

  return (
    <div>
      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      <p className="text-sm text-moss">{users.length} registered account{users.length === 1 ? "" : "s"}</p>
      <div className="mt-4 overflow-x-auto rounded-[1.4rem] border border-line bg-paper">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
            <tr>
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Joined</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((user) => {
              const busy = busyId === user.id;
              return (
                <tr key={user.id}>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-forest text-xs font-bold text-lime">
                        {initials(user.full_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {user.full_name}
                          {user.id === currentUserId ? <span className="ml-1.5 text-xs font-normal text-moss">(you)</span> : null}
                        </p>
                        <p className="truncate text-xs text-moss">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                        user.role === "ADMIN" ? "bg-forest text-lime" : "bg-forest/5 text-moss"
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                        user.is_active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {user.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs text-moss">{formatDate(user.created_at)}</td>
                  <td className="px-5 py-4">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => update(user, { role: user.role === "ADMIN" ? "USER" : "ADMIN" })}
                        className="rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-forest/40 disabled:opacity-50"
                      >
                        Make {user.role === "ADMIN" ? "user" : "admin"}
                      </button>
                      <button
                        type="button"
                        disabled={busy || user.id === currentUserId}
                        onClick={() => update(user, { is_active: !user.is_active })}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                          user.is_active
                            ? "border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-400"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-400"
                        }`}
                      >
                        {user.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminListings() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .adminListItems({ page_size: 100 })
      .then((result) => {
        if (!cancelled) setItems(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load listings."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-moss">
        <Spinner /> Loading listings…
      </div>
    );
  }
  if (error && items.length === 0) return <Notice>{error}</Notice>;
  if (items.length === 0) {
    return <EmptyState icon="package" title="No listings" body="Listings from all users will appear here." />;
  }

  return (
    <div>
      <p className="text-sm text-moss">{items.length} listing{items.length === 1 ? "" : "s"} on the platform</p>
      <div className="mt-4 overflow-x-auto rounded-[1.4rem] border border-line bg-paper">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
            <tr>
              <th className="px-5 py-3">Item</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Price</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Listed</th>
              <th className="px-5 py-3 text-right">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-5 py-4">
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="truncate text-xs text-moss">
                    {item.location} · owner {item.owner_id.slice(0, 8)}…
                  </p>
                </td>
                <td className="px-5 py-4 text-moss">{CATEGORY_LABEL[item.category] ?? item.category}</td>
                <td className="px-5 py-4 text-ink">{money(item.daily_price, item.currency)}/day</td>
                <td className="px-5 py-4">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                      item.is_available ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {item.is_available ? "Live" : "Paused"}
                  </span>
                </td>
                <td className="px-5 py-4 text-xs text-moss">{relativeTime(item.created_at)}</td>
                <td className="px-5 py-4 text-right">
                  <Link href={`/items/${item.id}`} className="text-xs font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .adminListBookings({ page_size: 100 })
      .then((result) => {
        if (!cancelled) setBookings(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err, "Could not load bookings."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-moss">
        <Spinner /> Loading bookings…
      </div>
    );
  }
  if (error && bookings.length === 0) return <Notice>{error}</Notice>;
  if (bookings.length === 0) {
    return <EmptyState icon="calendar" title="No bookings" body="Bookings from all users will appear here." />;
  }

  return (
    <div>
      <p className="text-sm text-moss">{bookings.length} booking{bookings.length === 1 ? "" : "s"} on the platform</p>
      <div className="mt-4 overflow-x-auto rounded-[1.4rem] border border-line bg-paper">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-[10px] font-semibold uppercase tracking-[0.14em] text-moss">
            <tr>
              <th className="px-5 py-3">Item</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Dates</th>
              <th className="px-5 py-3">Total</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bookings.map((booking) => (
              <tr key={booking.id}>
                <td className="px-5 py-4 font-semibold text-ink">{booking.item_name ?? "Removed listing"}</td>
                <td className="px-5 py-4 text-moss">{booking.customer_name ?? "—"}</td>
                <td className="px-5 py-4 text-xs text-moss">
                  {formatDateRange(booking.start_date, booking.end_date)}
                </td>
                <td className="px-5 py-4 text-ink">{money(booking.total_price_snapshot)}</td>
                <td className="px-5 py-4"><StatusPill status={booking.status} /></td>
                <td className="px-5 py-4 text-right">
                  <Link href={`/items/${booking.item_id}`} className="text-xs font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const tabParam = searchParams.get("tab");
  const tab: TabKey = isTab(tabParam) ? tabParam : "overview";

  useEffect(() => {
    if (!authLoading && user?.role !== "ADMIN") router.replace("/dashboard");
  }, [authLoading, user, router]);

  function switchTab(next: TabKey) {
    router.replace(next === "overview" ? "/admin" : `/admin?tab=${next}`, { scroll: false });
  }

  if (authLoading || user?.role !== "ADMIN") {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Checking administrator access…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Administrator</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">Platform overview</h1>
      <p className="mt-2 text-sm text-moss">Manage accounts and keep an eye on everything happening in Rentify AI.</p>

      <div className="no-scrollbar mt-9 flex gap-1.5 overflow-x-auto border-b border-line pb-px">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => switchTab(entry.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-2xl border-b-2 px-4 py-3 text-sm font-medium transition ${
              tab === entry.key ? "border-forest text-forest" : "border-transparent text-moss hover:text-ink"
            }`}
            aria-current={tab === entry.key ? "page" : undefined}
          >
            <Icon name={entry.icon} className="h-4 w-4" />
            {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-7">
        {tab === "overview" ? <AdminOverview /> : null}
        {tab === "users" ? <AdminUsers currentUserId={user.id} /> : null}
        {tab === "listings" ? <AdminListings /> : null}
        {tab === "bookings" ? <AdminBookings /> : null}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
          <Spinner /> Loading admin panel…
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
