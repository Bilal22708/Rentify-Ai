import type { BookingStatus, ItemCondition, RentalCategory } from "./types";

export const CATEGORIES: RentalCategory[] = [
  "ELECTRONICS",
  "CAMERAS",
  "TOOLS",
  "VEHICLES",
  "FURNITURE",
  "SPORTS",
  "CLOTHING",
  "OTHER",
];

export const CONDITIONS: ItemCondition[] = ["NEW", "LIKE_NEW", "GOOD", "FAIR"];

export const CATEGORY_LABEL: Record<RentalCategory, string> = {
  ELECTRONICS: "Electronics",
  CAMERAS: "Cameras",
  TOOLS: "Tools",
  VEHICLES: "Vehicles",
  FURNITURE: "Furniture",
  SPORTS: "Sports",
  CLOTHING: "Clothing",
  OTHER: "Other",
};

export const CATEGORY_BLURB: Record<RentalCategory, string> = {
  ELECTRONICS: "Laptops, consoles, audio",
  CAMERAS: "Bodies, lenses, lighting",
  TOOLS: "Drills, saws, garden kit",
  VEHICLES: "Bikes, scooters, vans",
  FURNITURE: "Desks, chairs, event kit",
  SPORTS: "Camping, boards, fitness",
  CLOTHING: "Formalwear, costumes",
  OTHER: "Everything else",
};

export const CONDITION_LABEL: Record<ItemCondition, string> = {
  NEW: "New",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
};

export const STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900 ring-amber-200",
  APPROVED: "bg-sky-100 text-sky-900 ring-sky-200",
  CONFIRMED: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  ACTIVE: "bg-indigo-100 text-indigo-900 ring-indigo-200",
  COMPLETED: "bg-stone-100 text-stone-700 ring-stone-200",
  REJECTED: "bg-rose-100 text-rose-900 ring-rose-200",
  CANCELLED: "bg-stone-100 text-stone-600 ring-stone-200",
};

export function money(amount: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value.length <= 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateRange(start: string, end: string) {
  return `${formatDate(start)} → ${formatDate(end)}`;
}

export function daysBetween(start: string, end: string) {
  if (!start || !end) return 0;
  const a = new Date(`${start}T00:00:00`).getTime();
  const b = new Date(`${end}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

export function todayISO(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export function relativeTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
