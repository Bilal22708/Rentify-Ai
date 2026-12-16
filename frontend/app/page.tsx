import Image from "next/image";
import Link from "next/link";
import { CATEGORY_ICON, Icon } from "@/components/icons";
import { CATEGORIES, CATEGORY_BLURB, CATEGORY_LABEL } from "@/lib/format";

const STEPS = [
  {
    icon: "search" as const,
    title: "Search or just ask",
    body: "Filter by category, price and location — or tell the assistant what you need in plain language.",
  },
  {
    icon: "calendar" as const,
    title: "Request your dates",
    body: "Pick a window, see the full price upfront, and send a request. Owners approve in a tap.",
  },
  {
    icon: "check" as const,
    title: "Pick up and go",
    body: "Coordinate with the owner, use the gear, and track every booking from your dashboard.",
  },
];

const ASSISTANT_POINTS = [
  { icon: "sparkle" as const, title: "Intent-first search", body: "“A camera for a wedding under $60 a day” becomes a real filtered search." },
  { icon: "zap" as const, title: "Real tool calling", body: "The agent searches listings, checks dates and drafts booking requests for you." },
  { icon: "shield" as const, title: "Owner-aware", body: "Ask about your own listings, incoming requests and what needs a reply." },
];

export default function HomePage() {
  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative">
        <div className="dot-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(70%_60%_at_50%_20%,black,transparent)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:pb-28 lg:pt-20">
          <div className="relative z-10 animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-forest/15 bg-paper px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest">
              <span className="h-1.5 w-1.5 rounded-full bg-forest" />
              Agentic rental marketplace
            </span>

            <h1 className="mt-6 font-display text-[clamp(3rem,6.4vw,5.2rem)] leading-[0.92] tracking-tight text-ink">
              Rent the gear
              <br />
              you need.{" "}
              <span className="relative inline-block italic text-forest">
                List what
                <br />
                you don&apos;t.
                <span className="absolute -bottom-2 left-0 h-3 w-full -rotate-1 rounded-full bg-lime/70" />
              </span>
            </h1>

            <p className="mt-7 max-w-lg text-base leading-relaxed text-moss sm:text-lg">
              Cameras, tools, vehicles, event kit — borrow it from someone nearby instead of buying
              it. Rentify AI helps you find the right item and book it in minutes.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/browse"
                className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3.5 text-sm font-semibold text-cream transition hover:bg-forest-soft"
              >
                Browse rentals
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link
                href="/assistant"
                className="inline-flex items-center gap-2 rounded-full border border-forest/20 bg-paper px-6 py-3.5 text-sm font-semibold text-forest transition hover:border-forest/40"
              >
                <Icon name="sparkle" className="h-4 w-4" />
                Ask Rentify AI
              </Link>
            </div>

            <dl className="mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6">
              {[
                { value: "8", label: "Categories" },
                { value: "< 24h", label: "Owner replies" },
                { value: "0", label: "Hidden fees" },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="font-display text-3xl text-forest">{stat.value}</dt>
                  <dd className="mt-1 text-xs uppercase tracking-[0.12em] text-moss">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative animate-rise [animation-delay:120ms]">
            <div className="soft-glow absolute -inset-10 -z-10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[2.2rem] border border-white/60 bg-paper shadow-[0_50px_90px_-60px_rgba(11,47,37,0.7)]">
              <Image
                src="/hero-gear.jpg"
                alt="A flat lay of rental gear: camera, drone, drill, lantern and helmet"
                width={1392}
                height={752}
                priority
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-forest/40 to-transparent" />
            </div>

            <div className="animate-float absolute -left-4 top-8 w-max rounded-2xl border border-line bg-paper/95 px-4 py-3 shadow-xl backdrop-blur sm:-left-8">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-lime text-forest">
                  <Icon name="sparkle" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-moss">Rentify AI</p>
                  <p className="text-sm font-semibold text-ink">12 matches near you</p>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-6 right-2 w-max rounded-2xl border border-line bg-paper px-4 py-3 shadow-xl sm:right-6">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-700">
                  <Icon name="check" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Booking confirmed</p>
                  <p className="text-xs text-moss">Sat 14 → Sun 15 · $48</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">The catalogue</p>
            <h2 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">
              Browse by category
            </h2>
          </div>
          <Link
            href="/browse"
            className="group inline-flex items-center gap-1.5 text-sm font-semibold text-forest"
          >
            See everything
            <Icon name="arrow-right" className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {CATEGORIES.map((category) => (
            <Link
              key={category}
              href={`/browse?category=${category}`}
              className="group flex flex-col justify-between rounded-[1.4rem] border border-line bg-paper p-5 transition duration-300 hover:-translate-y-1 hover:border-forest/25 hover:shadow-[0_20px_40px_-30px_rgba(11,47,37,0.6)]"
            >
              <div className="flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-forest/6 text-forest transition group-hover:bg-lime group-hover:text-forest">
                  <Icon name={CATEGORY_ICON[category]} className="h-5 w-5" />
                </span>
                <Icon
                  name="arrow-up-right"
                  className="h-4 w-4 -translate-y-1 text-moss/50 opacity-0 transition group-hover:translate-y-0 group-hover:text-forest group-hover:opacity-100"
                />
              </div>
              <div className="mt-8">
                <h3 className="font-display text-xl text-ink">{CATEGORY_LABEL[category]}</h3>
                <p className="mt-1 text-xs leading-relaxed text-moss">{CATEGORY_BLURB[category]}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto mt-16 max-w-7xl px-5 sm:px-8">
        <div className="rounded-[2.2rem] border border-line bg-paper/70 px-6 py-12 sm:px-12">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">How it works</p>
            <h2 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">
              Three steps, no store queues
            </h2>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-forest text-lime">
                    <Icon name={step.icon} className="h-5 w-5" />
                  </span>
                  <span className="font-display text-3xl text-forest/15">0{index + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-2xl text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-moss">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Assistant */}
      <section className="mx-auto mt-20 max-w-7xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[2.4rem] bg-forest px-6 py-14 text-cream sm:px-12 lg:py-16">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/15 blur-3xl" />
          <div className="relative grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-cream/20 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-lime">
                <Icon name="sparkle" className="h-3.5 w-3.5" />
                The assistant
              </span>
              <h2 className="mt-6 max-w-md font-display text-4xl leading-[1.02] tracking-tight sm:text-5xl">
                Describe the job. <span className="italic text-lime">Get the gear.</span>
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-cream/65 sm:text-base">
                Rentify AI is not a search box with a chat skin. It searches real listings, checks
                availability windows, and helps you move from “I need this” to a booking request.
              </p>

              <ul className="mt-8 space-y-5">
                {ASSISTANT_POINTS.map((point) => (
                  <li key={point.title} className="flex gap-4">
                    <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-cream/8 text-lime">
                      <Icon name={point.icon} className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-cream">{point.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-cream/55">{point.body}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <Link
                href="/assistant"
                className="mt-9 inline-flex items-center gap-2 rounded-full bg-lime px-6 py-3.5 text-sm font-semibold text-forest transition hover:bg-[#e4fa86]"
              >
                Open the assistant
                <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-[1.8rem] border border-cream/12 bg-cream/[0.06] p-3 backdrop-blur">
              <div className="rounded-[1.4rem] bg-paper p-5 text-ink shadow-2xl">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-forest text-lime">
                      <Icon name="sparkle" className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-semibold">Rentify assistant</span>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
                    Online
                  </span>
                </div>

                <div className="space-y-3 pt-4">
                  <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-forest px-4 py-3 text-sm text-cream">
                    I need a camera for a wedding this Saturday, under $60 a day.
                  </div>
                  <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-cream px-4 py-3 text-sm leading-relaxed">
                    Found 4 matches in your area. The Sony A7 III is $54/day and free Saturday.
                    Want me to draft the request?
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {["search_items", "check_availability"].map((tool) => (
                      <span
                        key={tool}
                        className="rounded-full border border-forest/15 bg-forest/5 px-2.5 py-1 font-mono text-[10px] text-forest"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 rounded-full border border-line bg-cream/60 px-4 py-2.5">
                  <span className="flex-1 text-xs text-moss/70">Ask about gear, dates, or prices…</span>
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-lime">
                    <Icon name="send" className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Owner CTA */}
      <section className="mx-auto mt-20 max-w-7xl px-5 sm:px-8">
        <div className="grid items-center gap-8 overflow-hidden rounded-[2.2rem] border border-line bg-lime px-6 py-12 sm:px-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest/60">For owners</p>
            <h2 className="mt-3 max-w-xl font-display text-4xl leading-tight tracking-tight text-forest sm:text-5xl">
              Your gear is already a side income.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-forest/70 sm:text-base">
              List what sits in the closet or the garage. You set the daily price, you approve the
              dates, and Rentify keeps the paperwork straight.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link
              href="/items/new"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-forest px-6 py-3.5 text-sm font-semibold text-cream transition hover:bg-forest-soft"
            >
              List an item
              <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-forest/25 bg-transparent px-6 py-3.5 text-sm font-semibold text-forest transition hover:bg-forest/5"
            >
              Your dashboard
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
