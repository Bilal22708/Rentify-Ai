"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import { ItemCard } from "@/components/item-card";
import { EmptyState, Notice, Spinner, ghostButton, inputClass, limeButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/format";
import type { Item } from "@/lib/types";

const SORTS = [
  { value: "relevance", label: "Best match" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "newest", label: "Newest first" },
  { value: "name", label: "Name A–Z" },
];

const PAGE_SIZE = 12;

function BrowseContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get("q") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [location, setLocation] = useState(searchParams.get("location") ?? "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("relevance");

  const [items, setItems] = useState<Item[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent("/browse")}`);
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // Reset the view when filters change; the request below resolves the new state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError("");

    api
      .listItems({
        q: debouncedSearch || undefined,
        category: category || undefined,
        location: location.trim() || undefined,
        min_price: minPrice || undefined,
        max_price: maxPrice || undefined,
        sort_by: sort,
        page,
        page_size: PAGE_SIZE,
      })
      .then((result) => {
        if (cancelled) return;
        setItems((previous) => (page === 1 ? result.data : [...previous, ...result.data]));
        setTotal(result.meta?.total ?? result.data.length);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Could not load listings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, debouncedSearch, category, location, minPrice, maxPrice, sort, page]);

  function updateFilter(setter: (value: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  const hasFilters = Boolean(search || category || location || minPrice || maxPrice || sort !== "relevance");

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Checking your session…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">The catalogue</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">Find your next rental</h1>
          <p className="mt-2 text-sm text-moss">
            {total > 0 ? `${total} listing${total === 1 ? "" : "s"} available` : "Search across every category"}
          </p>
        </div>
        <Link href="/assistant" className="inline-flex items-center gap-2 rounded-full border border-forest/20 bg-paper px-5 py-2.5 text-sm font-semibold text-forest transition hover:border-forest/40">
          <Icon name="sparkle" className="h-4 w-4" />
          Ask the assistant instead
        </Link>
      </div>

      <div className="mt-8 rounded-[1.6rem] border border-line bg-paper p-4 sm:p-5">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-moss/60" />
          <input
            value={search}
            onChange={(event) => updateFilter(setSearch)(event.target.value)}
            placeholder="Search cameras, drills, bikes, projectors…"
            className={`${inputClass} bg-white/60 py-3.5 pl-12 text-base`}
            aria-label="Search listings"
          />
        </div>

        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => updateFilter(setCategory)("")}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
              category === "" ? "bg-forest text-cream" : "border border-line bg-paper text-moss hover:text-ink"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => updateFilter(setCategory)(item === category ? "" : item)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
                category === item ? "bg-forest text-cream" : "border border-line bg-paper text-moss hover:text-ink"
              }`}
            >
              <Icon name={CATEGORY_ICON[item]} className="h-4 w-4" />
              {CATEGORY_LABEL[item]}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Icon name="map-pin" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
            <input
              value={location}
              onChange={(event) => updateFilter(setLocation)(event.target.value)}
              placeholder="City or area"
              className={`${inputClass} pl-11`}
              aria-label="Location"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              value={minPrice}
              onChange={(event) => updateFilter(setMinPrice)(event.target.value.replace(/[^\d.]/g, ""))}
              inputMode="decimal"
              placeholder="Min $"
              className={inputClass}
              aria-label="Minimum price"
            />
            <span className="text-moss">–</span>
            <input
              value={maxPrice}
              onChange={(event) => updateFilter(setMaxPrice)(event.target.value.replace(/[^\d.]/g, ""))}
              inputMode="decimal"
              placeholder="Max $"
              className={inputClass}
              aria-label="Maximum price"
            />
          </div>
          <select value={sort} onChange={(event) => updateFilter(setSort)(event.target.value)} className={inputClass} aria-label="Sort listings">
            {SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between gap-2">
            <span className="hidden text-xs text-moss lg:block">Prices are per day</span>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setCategory("");
                  setLocation("");
                  setMinPrice("");
                  setMaxPrice("");
                  setSort("relevance");
                  setPage(1);
                }}
                className="shrink-0 text-xs font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-10">
        {error ? <Notice>{error}</Notice> : null}

        {loading && page === 1 ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-[1.6rem] border border-line bg-paper">
                <div className="aspect-[4/3] animate-pulse bg-forest/5" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-24 animate-pulse rounded-full bg-forest/10" />
                  <div className="h-5 w-3/4 animate-pulse rounded-full bg-forest/10" />
                  <div className="h-3 w-full animate-pulse rounded-full bg-forest/5" />
                </div>
              </div>
            ))}
          </div>
        ) : items.length === 0 && !error ? (
          <EmptyState
            icon="search"
            title="Nothing matches those filters"
            body="Try a wider price range, a different category, or let the assistant interpret what you need."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setDebouncedSearch("");
                    setCategory("");
                    setLocation("");
                    setMinPrice("");
                    setMaxPrice("");
                    setPage(1);
                  }}
                  className={ghostButton}
                >
                  Reset filters
                </button>
                <Link href="/assistant" className={limeButton}>
                  <Icon name="sparkle" className="h-4 w-4" /> Ask the assistant
                </Link>
              </div>
            }
          />
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>

            {items.length < total ? (
              <div className="mt-10 flex justify-center">
                <button type="button" onClick={() => setPage((current) => current + 1)} disabled={loading} className={ghostButton}>
                  {loading ? <Spinner /> : null}
                  {loading ? "Loading…" : `Load more (${total - items.length} left)`}
                </button>
              </div>
            ) : (
              <p className="mt-12 text-center text-xs uppercase tracking-[0.16em] text-moss/60">
                That&apos;s everything for this search
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
          <Spinner /> Loading listings…
        </div>
      }
    >
      <BrowseContent />
    </Suspense>
  );
}
