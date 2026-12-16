"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { inputClass, labelClass } from "@/components/ui";
import { CATEGORIES, CATEGORY_LABEL, CONDITIONS, CONDITION_LABEL } from "@/lib/format";
import type { ItemCondition, ItemInput, RentalCategory } from "@/lib/types";

export function ItemFormFields({
  draft,
  onChange,
}: {
  draft: ItemInput;
  onChange: (draft: ItemInput) => void;
}) {
  const [priceText, setPriceText] = useState(draft.daily_price ? String(draft.daily_price) : "");

  function set<K extends keyof ItemInput>(key: K, value: ItemInput[K]) {
    onChange({ ...draft, [key]: value });
  }

  return (
    <div className="space-y-5">
      <div>
        <label className={labelClass} htmlFor="item-name">
          Item name
        </label>
        <input
          id="item-name"
          required
          maxLength={200}
          value={draft.name}
          onChange={(event) => set("name", event.target.value)}
          placeholder="Canon EOS R6 with 24–105mm lens"
          className={inputClass}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="item-category">
            Category
          </label>
          <select
            id="item-category"
            value={draft.category}
            onChange={(event) => set("category", event.target.value as RentalCategory)}
            className={inputClass}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABEL[category]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="item-condition">
            Condition
          </label>
          <select
            id="item-condition"
            value={draft.condition}
            onChange={(event) => set("condition", event.target.value as ItemCondition)}
            className={inputClass}
          >
            {CONDITIONS.map((condition) => (
              <option key={condition} value={condition}>
                {CONDITION_LABEL[condition]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="item-price">
            Daily price (USD)
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-moss">$</span>
            <input
              id="item-price"
              required
              inputMode="decimal"
              value={priceText}
              onChange={(event) => {
                const cleaned = event.target.value.replace(/[^\d.]/g, "");
                setPriceText(cleaned);
                set("daily_price", cleaned === "" || cleaned === "." ? 0 : Number(cleaned));
              }}
              placeholder="45"
              className={`${inputClass} pl-8`}
            />
          </div>
        </div>
        <div>
          <label className={labelClass} htmlFor="item-location">
            Location
          </label>
          <div className="relative">
            <Icon name="map-pin" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
            <input
              id="item-location"
              required
              maxLength={160}
              value={draft.location}
              onChange={(event) => set("location", event.target.value)}
              placeholder="City or area"
              className={`${inputClass} pl-11`}
            />
          </div>
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="item-description">
          Description <span className="font-normal normal-case tracking-normal text-moss/60">(optional)</span>
        </label>
        <textarea
          id="item-description"
          rows={4}
          maxLength={5000}
          value={draft.description}
          onChange={(event) => set("description", event.target.value)}
          placeholder="What's included, pickup details, anything renters should know…"
          className={inputClass}
        />
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line bg-cream px-4 py-3.5">
        <span>
          <span className="block text-sm font-semibold text-ink">Accept booking requests</span>
          <span className="mt-0.5 block text-xs text-moss">
            Turn this off to pause the listing without deleting it.
          </span>
        </span>
        <input
          type="checkbox"
          checked={draft.is_available}
          onChange={(event) => set("is_available", event.target.checked)}
          className="h-5 w-5 accent-[#0b2f25]"
        />
      </label>
    </div>
  );
}
