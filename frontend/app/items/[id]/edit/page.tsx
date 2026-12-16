"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon } from "@/components/icons";
import { ItemFormFields } from "@/components/item-form-fields";
import { ListingImage } from "@/components/listing-image";
import { EmptyState, Notice, Spinner, ghostButton, inputClass, labelClass, limeButton, primaryButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { daysBetween, formatDateRange, todayISO } from "@/lib/format";
import type { Item, ItemInput } from "@/lib/types";

const MAX_IMAGES = 10;

function EditItemContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [draft, setDraft] = useState<ItemInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [saveError, setSaveError] = useState("");

  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState(
    searchParams.get("upload_error") ? "The listing was created, but the photos failed to upload. Try again below." : "",
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [windowStart, setWindowStart] = useState(todayISO(1));
  const [windowEnd, setWindowEnd] = useState(todayISO(7));
  const [windowNote, setWindowNote] = useState("");
  const [windowBusy, setWindowBusy] = useState(false);
  const [windowError, setWindowError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/items/${params.id}/edit`)}`);
    }
  }, [authLoading, user, router, params.id]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    api
      .getItem(params.id)
      .then((result) => {
        if (cancelled) return;
        const loaded = result.data;
        setItem(loaded);
        setDraft({
          name: loaded.name,
          category: loaded.category,
          description: loaded.description,
          daily_price: loaded.daily_price,
          location: loaded.location,
          condition: loaded.condition,
          is_available: loaded.is_available,
        });
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : "Could not load this listing.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, params.id]);

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    if (!item || !draft) return;
    setSaveError("");
    setSaveNotice("");
    if (!draft.name.trim() || !draft.location.trim()) {
      setSaveError("Name and location cannot be empty.");
      return;
    }
    if (!(draft.daily_price > 0)) {
      setSaveError("Set a daily price greater than zero.");
      return;
    }
    setSaving(true);
    try {
      const result = await api.updateItem(item.id, {
        ...draft,
        name: draft.name.trim(),
        location: draft.location.trim(),
        description: draft.description.trim(),
      });
      setItem(result.data);
      setSaveNotice("Listing saved.");
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Could not save the listing.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhotos(files: FileList | null) {
    if (!item || !files || files.length === 0) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const result = await api.uploadImages(
        item.id,
        Array.from(files).filter((file) => file.type.startsWith("image/")),
      );
      setItem((previous) => (previous ? { ...previous, images: [...previous.images, ...result.data] } : previous));
    } catch (err) {
      setPhotoError(err instanceof ApiError ? err.message : "Could not upload the photos.");
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function removePhoto(imageId: string) {
    if (!item) return;
    setPhotoError("");
    setPhotoBusy(true);
    try {
      await api.deleteImage(imageId);
      setItem((previous) =>
        previous ? { ...previous, images: previous.images.filter((image) => image.id !== imageId) } : previous,
      );
    } catch (err) {
      setPhotoError(err instanceof ApiError ? err.message : "Could not delete the photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function addWindow(event: FormEvent) {
    event.preventDefault();
    if (!item) return;
    setWindowError("");
    if (daysBetween(windowStart, windowEnd) <= 0) {
      setWindowError("The window must end on or after it starts.");
      return;
    }
    setWindowBusy(true);
    try {
      const result = await api.addAvailability(item.id, {
        start_date: windowStart,
        end_date: windowEnd,
        note: windowNote.trim() || null,
      });
      setItem((previous) => (previous ? { ...previous, availability_windows: result.data } : previous));
      setWindowNote("");
    } catch (err) {
      setWindowError(err instanceof ApiError ? err.message : "Could not add the window.");
    } finally {
      setWindowBusy(false);
    }
  }

  async function removeWindow(windowId: string) {
    if (!item) return;
    setWindowError("");
    setWindowBusy(true);
    try {
      const result = await api.removeAvailability(item.id, windowId);
      setItem((previous) => (previous ? { ...previous, availability_windows: result.data } : previous));
    } catch (err) {
      setWindowError(err instanceof ApiError ? err.message : "Could not remove the window.");
    } finally {
      setWindowBusy(false);
    }
  }

  async function deleteListing() {
    if (!item) return;
    setDeleteError("");
    setDeleteBusy(true);
    try {
      await api.deleteItem(item.id);
      router.push("/dashboard");
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : "Could not delete the listing.");
      setDeleteBusy(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
        <Spinner /> Loading listing…
      </div>
    );
  }

  if (loadError || !item || !draft) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <EmptyState
          icon="package"
          title="Listing not found"
          body={loadError || "This item may have been removed."}
          action={
            <Link href="/dashboard" className={ghostButton}>
              Back to dashboard
            </Link>
          }
        />
      </div>
    );
  }

  if (user && item.owner_id !== user.id) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <EmptyState
          icon="lock"
          title="Not your listing"
          body="Only the owner can edit this item."
          action={
            <Link href={`/items/${item.id}`} className={ghostButton}>
              View the listing
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <Link href={`/items/${item.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-moss transition hover:text-ink">
        <Icon name="chevron-left" className="h-4 w-4" />
        View listing
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-moss">Manage listing</p>
          <h1 className="mt-2 font-display text-4xl tracking-tight text-ink">{item.name}</h1>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-700">
          <span className={`h-1.5 w-1.5 rounded-full ${item.is_available ? "bg-emerald-500" : "bg-stone-400"}`} />
          {item.is_available ? "Live" : "Paused"}
        </span>
      </div>

      <div className="mt-9 space-y-6">
        <form onSubmit={saveDetails} className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <h2 className="font-display text-2xl text-ink">Details</h2>
          <div className="mt-6 space-y-5">
            {saveError ? <Notice>{saveError}</Notice> : null}
            {saveNotice ? <Notice tone="success">{saveNotice}</Notice> : null}
            <ItemFormFields draft={draft} onChange={setDraft} />
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className={primaryButton}>
                {saving ? <Spinner /> : <Icon name="check" className="h-4 w-4" />}
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </form>

        <section className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-ink">Photos</h2>
              <p className="mt-1 text-xs text-moss">
                {item.images.length} of {MAX_IMAGES} · the first image is the cover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photoBusy || item.images.length >= MAX_IMAGES}
              className={ghostButton}
            >
              {photoBusy ? <Spinner /> : <Icon name="image" className="h-4 w-4" />}
              Add photos
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(event) => uploadPhotos(event.target.files)}
          />

          {photoError ? <div className="mt-4"><Notice>{photoError}</Notice></div> : null}

          {item.images.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-5 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-cream/60 px-6 py-10 text-sm text-moss transition hover:border-forest/30 hover:text-ink"
            >
              <Icon name="image" className="h-7 w-7 text-forest/40" />
              No photos yet — click to add some
            </button>
          ) : (
            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {item.images.map((image, index) => (
                <div key={image.id} className="group relative aspect-square overflow-hidden rounded-xl border border-line">
                  <ListingImage src={image.url} alt="" category={item.category} sizes="160px" />
                  {index === 0 ? (
                    <span className="absolute left-1.5 top-1.5 rounded-full bg-forest px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-lime">
                      Cover
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => removePhoto(image.id)}
                    disabled={photoBusy}
                    className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-ink/70 text-cream opacity-0 transition group-hover:opacity-100 disabled:opacity-40"
                    aria-label={`Delete photo ${index + 1}`}
                  >
                    <Icon name="trash" className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[1.6rem] border border-line bg-paper p-6 sm:p-7">
          <h2 className="font-display text-2xl text-ink">Availability windows</h2>
          <p className="mt-1 text-xs text-moss">
            No windows means the item is always available. Windows must not overlap.
          </p>

          {windowError ? <div className="mt-4"><Notice>{windowError}</Notice></div> : null}

          {item.availability_windows.length > 0 ? (
            <ul className="mt-5 space-y-2">
              {item.availability_windows.map((window) => (
                <li
                  key={window.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-cream/50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {formatDateRange(window.start_date, window.end_date)}
                    </p>
                    {window.note ? <p className="truncate text-xs text-moss">{window.note}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeWindow(window.id)}
                    disabled={windowBusy}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-paper text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 disabled:opacity-40"
                    aria-label="Remove window"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <form onSubmit={addWindow} className="mt-5 rounded-2xl border border-dashed border-line p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelClass} htmlFor="new-window-start">
                  From
                </label>
                <input
                  id="new-window-start"
                  type="date"
                  required
                  min={todayISO()}
                  value={windowStart}
                  onChange={(event) => {
                    setWindowStart(event.target.value);
                    if (event.target.value > windowEnd) setWindowEnd(event.target.value);
                  }}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="new-window-end">
                  To
                </label>
                <input
                  id="new-window-end"
                  type="date"
                  required
                  min={windowStart || todayISO()}
                  value={windowEnd}
                  onChange={(event) => setWindowEnd(event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="mt-3 flex gap-3">
              <input
                value={windowNote}
                maxLength={255}
                onChange={(event) => setWindowNote(event.target.value)}
                placeholder="Note (optional)"
                className={inputClass}
                aria-label="Window note"
              />
              <button type="submit" disabled={windowBusy} className={`${limeButton} shrink-0`}>
                {windowBusy ? <Spinner /> : <Icon name="plus" className="h-4 w-4" />}
                Add
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-[1.6rem] border border-rose-200 bg-rose-50/50 p-6 sm:p-7">
          <h2 className="font-display text-2xl text-rose-900">Delete this listing</h2>
          <p className="mt-1 text-xs leading-relaxed text-rose-800/80">
            Removes the listing, its photos and availability permanently. Bookings already made are kept for history.
          </p>
          {deleteError ? <div className="mt-4"><Notice>{deleteError}</Notice></div> : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  onClick={deleteListing}
                  disabled={deleteBusy}
                  className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleteBusy ? <Spinner /> : <Icon name="trash" className="h-4 w-4" />}
                  {deleteBusy ? "Deleting…" : "Yes, delete forever"}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} disabled={deleteBusy} className={ghostButton}>
                  Keep it
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-2 rounded-full border border-rose-300 bg-paper px-6 py-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
              >
                <Icon name="trash" className="h-4 w-4" /> Delete listing
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function EditItemPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-24 text-sm text-moss sm:px-8">
          <Spinner /> Loading listing…
        </div>
      }
    >
      <EditItemContent />
    </Suspense>
  );
}
