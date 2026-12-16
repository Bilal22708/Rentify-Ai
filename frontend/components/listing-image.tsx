import Image from "next/image";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import type { RentalCategory } from "@/lib/types";

export function ListingImage({
  src,
  alt,
  category,
  className = "",
  sizes = "(max-width: 768px) 100vw, 33vw",
  priority = false,
}: {
  src?: string | null;
  alt: string;
  category: RentalCategory;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-[radial-gradient(120%_120%_at_10%_10%,#e9f2c8_0%,#d9e8d9_45%,#c9d8cf_100%)] ${className}`}
      >
        <Icon name={CATEGORY_ICON[category]} className="h-12 w-12 text-forest/35" strokeWidth={1.2} />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={`object-cover ${className}`}
    />
  );
}
