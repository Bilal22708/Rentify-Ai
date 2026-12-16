import Image from "next/image";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-[calc(100vh-72px)] max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:gap-20 lg:py-16">
      <div className="mx-auto w-full max-w-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">{eyebrow}</p>
        <h1 className="mt-3 font-display text-5xl leading-[0.95] tracking-tight text-ink">{title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-moss">{subtitle}</p>

        <div className="mt-9">{children}</div>

        <div className="mt-7 border-t border-line pt-5 text-sm text-moss">{footer}</div>
      </div>

      <div className="relative hidden h-full min-h-[560px] overflow-hidden rounded-[2rem] border border-line lg:block">
        <Image src="/hero-gear.jpg" alt="" fill priority className="object-cover" sizes="50vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/55 to-forest/5" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-cream">
          <span className="inline-flex items-center gap-2 rounded-full border border-cream/25 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-lime">
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            Rentify AI
          </span>
          <p className="mt-6 max-w-sm font-display text-3xl leading-tight">
            Own less. Do more. Let the neighbor&apos;s camera pay for itself.
          </p>
          <div className="mt-7 flex gap-8 border-t border-cream/15 pt-6 text-xs text-cream/60">
            <div>
              <p className="font-display text-2xl text-cream">8</p>
              <p className="mt-0.5 uppercase tracking-[0.14em]">Categories</p>
            </div>
            <div>
              <p className="font-display text-2xl text-cream">24h</p>
              <p className="mt-0.5 uppercase tracking-[0.14em]">Typical reply</p>
            </div>
            <div>
              <p className="font-display text-2xl text-cream">1 tap</p>
              <p className="mt-0.5 uppercase tracking-[0.14em]">Approvals</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
