"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon } from "@/components/icons";
import { ItemFormFields } from "@/components/item-form-fields";
import { Notice, Spinner, ghostButton, inputClass, labelClass, limeButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { daysBetween, todayISO } from "@/lib/format";
import type { AvailabilityInput, ItemInput } from "@/lib/types";

const MAX_IMAGES = 10;

const EMPTY_DRAFT: ItemInput = {
  name: "",
  category: "ELECTRONICS",
  description: "",
  daily_price: 0,
  location: "",
  condition: "GOOD",
  is_available: true,
};

type Photo = { file: File; preview: string };

export default function NewItemPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [draft, setDraft] = useState<ItemInput>(EMPTY_DRAFT);
  const [windows, setWindows] = useState<AvailabilityInput[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent("/items/new")}`);
    }
  }, [authLoading, user, router]);

  const photosRef = useRef<Photo[]>([]);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    return () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
  }, []);

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).filter((file) => file.type.startsWith("image/"));
    setPhotos((previous) => {
      const room = MAX_IMAGES - previous.length;
      return [
        ...previous,
        ...incoming.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) })),
      ];
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((previous) => {
      URL.revokeObjectURL(previous[index].preview);
      return previous.filter((_, i) => i !== index);
    });
  }

  function setWindow(index: number, patch: Partial<AvailabilityInput>) {
    setWindows((previous) => previous.map((window, i) => (i === index ? { ...window, ...patch } : window)));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!draft.name.trim() || !draft.location.trim()) {
      setError("Give the listing a name and a location.");
      return;
    }
    if (!(draft.daily_price > 0)) {
      setError("Set a daily price greater than zero.");
      return;
    }
    for (const window of windows) {
      if (!window.start_date || !window.end_date) {
        setError("Every availability window needs both dates — or remove the empty row.");
        return;
      }
      if (daysBetween(window.start_date, window.end_date) <= 0) {
        setError("Availability windows must end on or after they start.");
        return;
      }
    }

    setBusy(true);
    try {
      const result = await api.createItem({
        ...draft,
        name: draft.name.trim(),
        location: draft.location.trim(),
        description: draft.description.trim(),
        availability: windows.map((window) => ({ ...window, note: window.note?.trim() || null })),
      });
      const itemId = result.data.id;

      if (photos.length > 0) {
        try {
          await api.uploadImages(itemId, photos.map((photo) => photo.file));
        } catch {
          router.push(`/items/${itemId}/edit?upload_error=1`);
          return;
        }
      }
      router.push(`/items/${itemId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the listing.");
      setBusy(false);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Checking your session…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-moss transition hover:text-ink">
        <Icon name="chevron-left" className="h-4 w-4" />
        Dashboard
      </Link>

      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Earn from what you own</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight text-ink sm:text-5xl">List an item</h1>
      <p className="mt-2 text-sm text-moss">
        Photos and availability are optional — you can always add them later from the edit page.
      </p>

      <form onSubmit={onSubmit} className="mt-9 space-y-6">
        {error ? <Notice>{error}</Notice> : null}

        <section className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <h2 className="font-display text-2xl text-ink">The basics</h2>
          <p className="mt-1 text-xs text-moss">This is what renters see first in search results.</p>
          <div className="mt-6">
            <ItemFormFields draft={draft} onChange={setDraft} />
          </div>
        </section>

        <section className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-ink">Photos</h2>
              <p className="mt-1 text-xs text-moss">Up to {MAX_IMAGES} images. The first one becomes the cover.</p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photos.length >= MAX_IMAGES}
              className={ghostButton}
            >
              <Icon name="image" className="h-4 w-4" /> Add photos
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => addPhotos(event.target.files)}
          />

          {photos.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-cream/60 px-6 py-10 text-sm text-moss transition hover:border-forest/30 hover:text-ink"
            >
              <Icon name="image" className="h-7 w-7 text-forest/40" />
              Click to choose photos
            </button>
          ) : (
            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {photos.map((photo, index) => (
                <div key={photo.preview} className="group relative aspect-square overflow-hidden rounded-xl border border-line">
                  <Image src={photo.preview} alt="" fill unoptimized className="object-cover" sizes="160px" />
                  {index === 0 ? (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-forest px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-lime">
                      Cover
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-cream opacity-0 transition group-hover:opacity-100"
                    aria-label={`Remove photo ${index + 1}`}
                  >
                    <Icon name="close" className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-ink">Availability</h2>
              <p className="mt-1 text-xs text-moss">
                Optional windows when the item can be picked up. No windows means always available.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setWindows((previous) => [
                  ...previous,
                  { start_date: todayISO(1), end_date: todayISO(7), note: "" },
                ])
              }
              className={ghostButton}
            >
              <Icon name="plus" className="h-4 w-4" /> Add window
            </button>
          </div>

          {windows.length > 0 ? (
            <div className="mt-5 space-y-3">
              {windows.map((window, index) => (
                <div key={index} className="rounded-2xl border border-line bg-cream/50 p-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <div>
                      <label className={labelClass} htmlFor={`window-start-${index}`}>
                        From
                      </label>
                      <input
                        id={`window-start-${index}`}
                        type="date"
                        value={window.start_date}
                        min={todayISO()}
                        onChange={(event) => {
                          setWindow(index, {
                            start_date: event.target.value,
                            end_date:
                              event.target.value > window.end_date ? event.target.value : window.end_date,
                          });
                        }}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor={`window-end-${index}`}>
                        To
                      </label>
                      <input
                        id={`window-end-${index}`}
                        type="date"
                        value={window.end_date}
                        min={window.start_date || todayISO()}
                        onChange={(event) => setWindow(index, { end_date: event.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => setWindows((previous) => previous.filter((_, i) => i !== index))}
                        className="grid h-[46px] w-11 place-items-center rounded-2xl border border-line bg-paper text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
                        aria-label={`Remove window ${index + 1}`}
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    value={window.note ?? ""}
                    maxLength={255}
                    onChange={(event) => setWindow(index, { note: event.target.value })}
                    placeholder="Note (optional) — e.g. weekends only"
                    className={`${inputClass} mt-3`}
                    aria-label={`Window ${index + 1} note`}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.6rem] border border-line bg-paper p-5">
          <p className="text-xs leading-relaxed text-moss">
            Your listing goes live immediately.
            <br className="hidden sm:block" /> You can pause or delete it anytime.
          </p>
          <button type="submit" disabled={busy} className={limeButton}>
            {busy ? <Spinner /> : <Icon name="plus" className="h-4 w-4" />}
            {busy ? "Publishing…" : "Publish listing"}
          </button>
        </div>
      </form>
    </div>
  );
}
