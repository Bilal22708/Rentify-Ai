"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon } from "@/components/icons";
import { api } from "@/lib/api";
import { initials } from "@/lib/format";
import type { UserRole } from "@/lib/types";

function RoleBadge({ role, className = "" }: { role: UserRole; className?: string }) {
  const admin = role === "ADMIN";
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] ${
        admin ? "bg-forest text-lime" : "bg-forest/5 text-moss"
      } ${className}`}
    >
      {admin ? "Admin" : "Customer"}
    </span>
  );
}

const NAV = [
  { href: "/browse", label: "Browse" },
  { href: "/assistant", label: "Assistant" },
  { href: "/dashboard", label: "Dashboard" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const navItems =
    user?.role === "ADMIN" ? [...NAV, { href: "/admin", label: "Admin" }] : NAV;
  // Keying the open panels to the pathname closes them on navigation without an effect.
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [openAccountPath, setOpenAccountPath] = useState<string | null>(null);
  const menuOpen = openMenuPath === pathname;
  const accountOpen = openAccountPath === pathname;
  const [unread, setUnread] = useState(0);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .listNotifications({ unread_only: true, page_size: 1 })
      .then((result) => {
        if (active) setUnread(result.meta?.total ?? result.data.length);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setOpenAccountPath(null);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function handleSignOut() {
    await signOut();
    setOpenAccountPath(null);
    router.push("/");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-line/70 bg-cream/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Rentify AI home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-lime">
            <Icon name="sparkle" className="h-5 w-5" />
          </span>
          <span className="font-display text-[1.6rem] leading-none tracking-tight text-ink">
            Rentify <span className="text-moss">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  active ? "bg-forest/8 text-forest" : "text-moss hover:bg-forest/5 hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <Link
              href="/dashboard?tab=notifications"
              className="relative hidden h-10 w-10 place-items-center rounded-full border border-line bg-paper text-moss transition hover:text-ink sm:grid"
              aria-label="Notifications"
            >
              <Icon name="bell" className="h-[18px] w-[18px]" />
              {unread > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-[10px] font-bold text-lime">
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </Link>
          ) : null}

          <Link
            href="/items/new"
            className="hidden items-center gap-1.5 rounded-full bg-lime px-4 py-2.5 text-sm font-semibold text-forest transition hover:bg-[#e4fa86] sm:inline-flex"
          >
            <Icon name="plus" className="h-4 w-4" />
            List an item
          </Link>

          {loading ? (
            <span className="h-9 w-20 animate-pulse rounded-full bg-forest/10" />
          ) : user ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() =>
                  setOpenAccountPath((current) => (current === pathname ? null : pathname))
                }
                className="flex items-center gap-2 rounded-full border border-line bg-paper p-1 pr-2.5 transition hover:border-forest/30"
                aria-expanded={accountOpen}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-xs font-bold text-lime">
                  {initials(user.full_name)}
                </span>
                <span className="hidden max-w-24 truncate text-sm font-medium lg:block">
                  {user.full_name.split(" ")[0]}
                </span>
                <RoleBadge role={user.role} className="hidden lg:inline-block" />
                <Icon name="chevron-down" className="h-3.5 w-3.5 text-moss" />
              </button>

              {accountOpen ? (
                <div className="absolute right-0 top-12 w-60 overflow-hidden rounded-2xl border border-line bg-paper p-2 shadow-[0_20px_60px_-30px_rgba(11,47,37,0.5)]">
                  <div className="px-3 py-2">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-ink">
                      {user.full_name}
                      <RoleBadge role={user.role} />
                    </p>
                    <p className="truncate text-xs text-moss">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <Link
                    href="/dashboard"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink transition hover:bg-cream"
                  >
                    <Icon name="sliders" className="h-4 w-4" /> Dashboard
                  </Link>
                  {user.role === "ADMIN" ? (
                    <Link
                      href="/admin"
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-forest transition hover:bg-cream"
                    >
                      <Icon name="shield" className="h-4 w-4" /> Admin panel
                    </Link>
                  ) : null}
                  <Link
                    href="/items/new"
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink transition hover:bg-cream"
                  >
                    <Icon name="plus" className="h-4 w-4" /> New listing
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-rose-700 transition hover:bg-rose-50"
                  >
                    <Icon name="logout" className="h-4 w-4" /> Sign out
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-medium text-moss transition hover:text-ink sm:block">
                Log in
              </Link>
              <Link
                href="/register"
                className="hidden rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-cream transition hover:bg-forest-soft sm:block"
              >
                Get started
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpenMenuPath((current) => (current === pathname ? null : pathname))}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-paper text-ink md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
          >
            <Icon name={menuOpen ? "close" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-line bg-cream px-5 pb-6 pt-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-xl px-3 py-3 text-base font-medium text-ink transition hover:bg-paper"
              >
                {item.label}
              </Link>
            ))}
            <Link href="/items/new" className="rounded-xl px-3 py-3 text-base font-medium text-ink transition hover:bg-paper">
              List an item
            </Link>
            <div className="my-2 h-px bg-line" />
            {user ? (
              <>
                <p className="px-3 pb-2 text-xs text-moss">
                  Signed in as <span className="font-semibold text-ink">{user.email}</span>{" "}
                  <RoleBadge role={user.role} />
                </p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-xl px-3 py-3 text-left text-base font-medium text-rose-700"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 p-1">
                <Link href="/login" className="rounded-full border border-line bg-paper px-4 py-2.5 text-center text-sm font-semibold">
                  Log in
                </Link>
                <Link href="/register" className="rounded-full bg-forest px-4 py-2.5 text-center text-sm font-semibold text-cream">
                  Get started
                </Link>
              </div>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
