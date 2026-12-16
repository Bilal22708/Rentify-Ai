"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { DashboardBookings } from "@/components/dashboard-bookings";
import { DashboardListings } from "@/components/dashboard-listings";
import { DashboardNotifications } from "@/components/dashboard-notifications";
import { DashboardProfile } from "@/components/dashboard-profile";
import { Icon, type IconName } from "@/components/icons";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";

const TABS = [
  { key: "listings", label: "My listings", icon: "package" as IconName },
  { key: "bookings", label: "My rentals", icon: "calendar" as IconName },
  { key: "requests", label: "Requests", icon: "zap" as IconName },
  { key: "notifications", label: "Notifications", icon: "bell" as IconName },
  { key: "profile", label: "Profile", icon: "user" as IconName },
] as const;

type TabKey = (typeof TABS)[number]["key"];

type Stats = { listings: number; rentals: number; requests: number; unread: number };

function isTab(value: string | null): value is TabKey {
  return TABS.some((tab) => tab.key === value);
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const tabParam = searchParams.get("tab");
  const tab: TabKey = isTab(tabParam) ? tabParam : "listings";
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent("/dashboard")}`);
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.allSettled([
      api.listItems({ mine: true, include_unavailable: true, page_size: 1 }),
      api.listBookings({ role: "customer", page_size: 1 }),
      api.listBookings({ role: "owner", status: "PENDING", page_size: 1 }),
      api.listNotifications({ unread_only: true, page_size: 1 }),
    ]).then(([listings, rentals, requests, unread]) => {
      if (cancelled) return;
      const total = (result: PromiseSettledResult<{ meta: { total: number } | null; data: unknown[] }>) =>
        result.status === "fulfilled" ? (result.value.meta?.total ?? result.value.data.length) : 0;
      setStats({
        listings: total(listings),
        rentals: total(rentals),
        requests: total(requests),
        unread: total(unread),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [user, tab]);

  function switchTab(next: TabKey) {
    router.replace(next === "listings" ? "/dashboard" : `/dashboard?tab=${next}`, { scroll: false });
  }

  if (authLoading || !user) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Checking your session…
      </div>
    );
  }

  const statCards: { key: TabKey; label: string; value: number | undefined; icon: IconName; accent?: boolean }[] = [
    { key: "listings", label: "Listings", value: stats?.listings, icon: "package" },
    { key: "bookings", label: "My rentals", value: stats?.rentals, icon: "calendar" },
    { key: "requests", label: "Pending requests", value: stats?.requests, icon: "zap", accent: (stats?.requests ?? 0) > 0 },
    { key: "notifications", label: "Unread", value: stats?.unread, icon: "bell", accent: (stats?.unread ?? 0) > 0 },
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Your workspace</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">
        Hey, {user.full_name.split(" ")[0]}
      </h1>

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => switchTab(card.key)}
            className={`rounded-[1.4rem] border p-4 text-left transition hover:-translate-y-0.5 ${
              card.accent ? "border-forest/25 bg-forest text-cream" : "border-line bg-paper hover:border-forest/20"
            }`}
          >
            <span className={`flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${card.accent ? "text-lime" : "text-moss"}`}>
              <Icon name={card.icon} className="h-3.5 w-3.5" />
              {card.label}
            </span>
            <span className="mt-2 block font-display text-3xl">
              {card.value === undefined ? <span className="inline-block h-7 w-10 animate-pulse rounded-lg bg-current opacity-15" /> : card.value}
            </span>
          </button>
        ))}
      </div>

      <div className="no-scrollbar mt-9 flex gap-1.5 overflow-x-auto border-b border-line pb-px">
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => switchTab(entry.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-t-2xl border-b-2 px-4 py-3 text-sm font-medium transition ${
              tab === entry.key
                ? "border-forest text-forest"
                : "border-transparent text-moss hover:text-ink"
            }`}
            aria-current={tab === entry.key ? "page" : undefined}
          >
            <Icon name={entry.icon} className="h-4 w-4" />
            {entry.label}
          </button>
        ))}
      </div>

      <div className="mt-7">
        {tab === "listings" ? <DashboardListings /> : null}
        {tab === "bookings" ? <DashboardBookings role="customer" /> : null}
        {tab === "requests" ? <DashboardBookings role="owner" /> : null}
        {tab === "notifications" ? <DashboardNotifications /> : null}
        {tab === "profile" ? <DashboardProfile /> : null}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
          <Spinner /> Loading dashboard…
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
