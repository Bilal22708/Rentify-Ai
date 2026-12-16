import Link from "next/link";
import { Icon } from "@/components/icons";

async function CopyrightYear() {
  "use cache";
  return new Date().getFullYear();
}

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/browse", label: "Browse rentals" },
      { href: "/browse?category=CAMERAS", label: "Cameras & lenses" },
      { href: "/browse?category=TOOLS", label: "Tools & equipment" },
      { href: "/browse?category=VEHICLES", label: "Vehicles" },
    ],
  },
  {
    title: "Assistant",
    links: [
      { href: "/assistant", label: "Ask Rentify AI" },
      { href: "/items/new", label: "List an item" },
      { href: "/dashboard", label: "Your dashboard" },
      { href: "/register", label: "Create an account" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-forest text-cream/75">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Link href="/" className="flex items-center gap-2.5 text-cream">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-lime text-forest">
                <Icon name="sparkle" className="h-5 w-5" />
              </span>
              <span className="font-display text-[1.6rem] leading-none tracking-tight">
                Rentify <span className="text-cream/55">AI</span>
              </span>
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-cream/60">
              An AI-native rental marketplace for the things you need once in a while — and the
              things someone else already owns.
            </p>
            <div className="mt-6 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cream/40">
              <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              Built with Next.js + FastAPI
            </div>
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-cream/45">
                {column.title}
              </h3>
              <ul className="mt-5 space-y-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-cream/70 transition hover:text-lime">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-cream/10 pt-6 text-xs text-cream/45 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> Rentify AI. Rent smarter, own less.
          </p>
          <p>Bookings, listings and the assistant — all in one place.</p>
        </div>
      </div>
    </footer>
  );
}
