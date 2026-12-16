import Link from "next/link";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import { ListingImage } from "@/components/listing-image";
import { CATEGORY_LABEL, CONDITION_LABEL, money } from "@/lib/format";
import type { Item } from "@/lib/types";

export function ItemCard({ item }: { item: Item }) {
  return (
    <Link
      href={`/items/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-[1.6rem] border border-line bg-paper transition duration-300 hover:-translate-y-1 hover:border-forest/20 hover:shadow-[0_24px_50px_-30px_rgba(11,47,37,0.5)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <ListingImage
          src={item.images[0]?.url}
          alt={item.name}
          category={item.category}
          className="transition duration-500 group-hover:scale-[1.04]"
        />
        <span className="absolute left-3 top-3 rounded-full bg-paper/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-forest backdrop-blur">
          {CONDITION_LABEL[item.condition]}
        </span>
        {!item.is_available ? (
          <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-cream">
            Paused
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-moss">
          <Icon name={CATEGORY_ICON[item.category]} className="h-3.5 w-3.5" />
          {CATEGORY_LABEL[item.category]}
        </div>
        <h3 className="font-display text-[1.35rem] leading-snug text-ink">{item.name}</h3>
        <p className="line-clamp-2 text-sm leading-relaxed text-moss">
          {item.description || "No description yet."}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-moss">
            <Icon name="map-pin" className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.location}</span>
          </span>
          <span className="shrink-0 text-right">
            <span className="text-lg font-semibold text-ink">{money(item.daily_price, item.currency)}</span>
            <span className="text-xs text-moss"> /day</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
