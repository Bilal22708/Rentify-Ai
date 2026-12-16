"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api";
import { Notice, Spinner, inputClass, labelClass, limeButton } from "@/components/ui";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = searchParams.get("next");
  const destination = next && next.startsWith("/") ? next : "/dashboard";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Your password needs at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await signUp(fullName, email, password);
      router.push(destination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create your account. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error ? <Notice>{error}</Notice> : null}

      <div>
        <label className={labelClass} htmlFor="fullName">
          Full name
        </label>
        <div className="relative">
          <Icon name="user" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
          <input
            id="fullName"
            required
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Ada Lovelace"
            className={`${inputClass} pl-11`}
            autoComplete="name"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="email">
          Email
        </label>
        <div className="relative">
          <Icon name="mail" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={`${inputClass} pl-11`}
            autoComplete="email"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="password">
          Password
        </label>
        <div className="relative">
          <Icon name="lock" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
          <input
            id="password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            className={`${inputClass} pl-11`}
            autoComplete="new-password"
          />
        </div>
      </div>

      <button type="submit" disabled={busy} className={`${limeButton} w-full`}>
        {busy ? <Spinner /> : null}
        {busy ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Join Rentify"
      title={
        <>
          Rent it. List it. <span className="italic text-forest">Keep it moving.</span>
        </>
      }
      subtitle="One account to book gear nearby and turn the things you own into a rental business."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4">
            Sign in
          </Link>
        </p>
      }
    >
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-moss">
            <Spinner /> Loading sign up…
          </div>
        }
      >
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
