"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { Icon } from "@/components/icons";
import { Notice, Spinner, ghostButton, inputClass, labelClass, primaryButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatDate, initials } from "@/lib/format";

export function DashboardProfile() {
  const router = useRouter();
  const { user, reload, signOut } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  if (!user) return null;

  async function save(event: FormEvent) {
    event.preventDefault();
    setNotice("");
    setError("");
    if (!fullName.trim()) {
      setError("Your name cannot be empty.");
      return;
    }
    setBusy(true);
    try {
      await api.updateMe(fullName.trim());
      await reload();
      setNotice("Profile updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <div className="max-w-xl">
      <div className="flex items-center gap-4 rounded-[1.4rem] border border-line bg-paper p-5">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-forest text-lg font-bold text-lime">
          {initials(user.full_name)}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate font-display text-xl text-ink">
            {user.full_name}
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                user.role === "ADMIN" ? "bg-forest text-lime" : "bg-forest/5 text-moss"
              }`}
            >
              {user.role === "ADMIN" ? "Admin" : "Customer"}
            </span>
          </p>
          <p className="truncate text-sm text-moss">{user.email}</p>
          <p className="mt-0.5 text-xs text-moss/70">Member since {formatDate(user.created_at)}</p>
        </div>
      </div>

      <form onSubmit={save} className="mt-5 space-y-5 rounded-[1.4rem] border border-line bg-paper p-5">
        {error ? <Notice>{error}</Notice> : null}
        {notice ? <Notice tone="success">{notice}</Notice> : null}

        <div>
          <label className={labelClass} htmlFor="profile-name">
            Full name
          </label>
          <input
            id="profile-name"
            required
            maxLength={120}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass} htmlFor="profile-email">
            Email
          </label>
          <input id="profile-email" value={user.email} disabled className={`${inputClass} opacity-60`} />
          <p className="mt-1.5 text-[11px] text-moss">Email can&apos;t be changed.</p>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={busy || fullName.trim() === user.full_name} className={primaryButton}>
            {busy ? <Spinner /> : <Icon name="check" className="h-4 w-4" />}
            Save profile
          </button>
        </div>
      </form>

      <div className="mt-5 flex items-center justify-between gap-3 rounded-[1.4rem] border border-line bg-paper p-5">
        <div>
          <p className="text-sm font-semibold text-ink">Sign out</p>
          <p className="text-xs text-moss">End the session on this device.</p>
        </div>
        <button type="button" onClick={handleSignOut} className={ghostButton}>
          <Icon name="logout" className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );
}
