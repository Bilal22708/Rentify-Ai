"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import { ListingImage } from "@/components/listing-image";
import { EmptyState, Notice, Spinner, limeButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, money, relativeTime } from "@/lib/format";
import type { Item } from "@/lib/types";

export function DashboardListings() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .listItems({ mine: true, include_unavailable: true, sort_by: "newest", page_size: 100 })
      .then((result) => {
        if (!cancelled) setItems(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load your listings.");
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
        <Spinner /> Loading your listings…
      </div>
    );
  }

  if (error) return <Notice>{error}</Notice>;

  if (items.length === 0) {
    return (
      <EmptyState
        icon="package"
        title="Nothing listed yet"
        body="That camera, drill or bike gathering dust? List it and let it earn for you."
        action={
          <Link href="/items/new" className={limeButton}>
            <Icon name="plus" className="h-4 w-4" /> List your first item
          </Link>
        }
      />
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-moss">
          {items.length} listing{items.length === 1 ? "" : "s"}
        </p>
        <Link href="/items/new" className={limeButton}>
          <Icon name="plus" className="h-4 w-4" /> New listing
        </Link>
      </div>

      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-4 rounded-[1.4rem] border border-line bg-paper p-4 transition hover:border-forest/20"
          >
            <Link href={`/items/${item.id}`} className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-line">
              <ListingImage src={item.images[0]?.url} alt="" category={item.category} sizes="80px" />
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/items/${item.id}`} className="truncate font-display text-lg text-ink hover:text-forest">
                  {item.name}
                </Link>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                    item.is_available ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {item.is_available ? "Live" : "Paused"}
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-moss">
                <span className="inline-flex items-center gap-1">
                  <Icon name={CATEGORY_ICON[item.category]} className="h-3.5 w-3.5" />
                  {CATEGORY_LABEL[item.category]}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="map-pin" className="h-3.5 w-3.5" />
                  {item.location}
                </span>
                <span>Updated {relativeTime(item.updated_at)}</span>
              </p>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-base font-semibold text-ink">{money(item.daily_price, item.currency)}</p>
              <p className="text-[11px] text-moss">per day</p>
            </div>

            <Link
              href={`/items/${item.id}/edit`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink transition hover:border-forest/40"
            >
              <Icon name="edit" className="h-3.5 w-3.5" /> Manage
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
