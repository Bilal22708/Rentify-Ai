"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Icon } from "@/components/icons";
import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api";
import { Notice, Spinner, inputClass, labelClass, limeButton } from "@/components/ui";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const next = searchParams.get("next");
  const destination = next && next.startsWith("/") ? next : "/dashboard";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email, password);
      router.push(destination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not sign you in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {error ? <Notice>{error}</Notice> : null}

      <div>
        <label className={labelClass} htmlFor="email">
          Email
        </label>
        <div className="relative">
          <Icon name="mail" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-moss/60" />
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={`${inputClass} pl-11`}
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
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
            className={`${inputClass} pl-11`}
          />
        </div>
      </div>

      <button type="submit" disabled={busy} className={`${limeButton} w-full`}>
        {busy ? <Spinner /> : null}
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Welcome back"
      title={
        <>
          Pick up where you <span className="italic text-forest">left off.</span>
        </>
      }
      subtitle="Sign in to book gear, manage your listings, and talk to the assistant."
      footer={
        <p>
          New to Rentify?{" "}
          <Link href="/register" className="font-semibold text-forest underline decoration-lime decoration-2 underline-offset-4">
            Create an account
          </Link>
        </p>
      }
    >
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-moss">
            <Spinner /> Loading sign in…
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
