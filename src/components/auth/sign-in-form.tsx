"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import type { AuthResult } from "@/lib/supabase/auth-actions";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { isFreshAccount } from "@/lib/auth/fresh-account";

/** Only an internal path is a safe post-sign-in redirect; anything else falls back to /app. */
function safeNext(value: string | null): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/app";
}

/** Ordinarily sign-in goes straight to `next` — unlike sign-up, which always
 * detours through /app/welcome first. The one exception: a brand-new
 * account's very first session, when the user confirmed their email and
 * then typed credentials at /login instead of clicking the confirmation
 * link (which already detours through /app/welcome via /auth/callback).
 * Without this, that path alone skipped the plan-choice screen entirely. */
function welcomeDetour(finalNext: string): string {
  return `/app/welcome?next=${encodeURIComponent(finalNext)}`;
}

function SignInFormInner() {
  const searchParams = useSearchParams();
  const next = safeNext(searchParams.get("next"));
  const sessionExpired = searchParams.get("reason") === "session_expired";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    let result: AuthResult;
    try {
      const res = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      result = await res.json();
    } catch {
      setSubmitting(false);
      setError("Couldn't reach the server. Check your connection and try again.");
      return;
    }
    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    // A full navigation, not router.push() — the sign-in happened in a Route
    // Handler (server-side), so the browser's own Supabase client (used by
    // AuthProvider, which lives in the root layout and never remounts on a
    // client-side route change) never saw it and still thinks no one's
    // signed in. Only a real page load makes it re-read the new session.
    const target = result.createdAt && isFreshAccount(result.createdAt) ? welcomeDetour(next) : next;
    window.location.href = target;
  }

  return (
    <div className="space-y-4">
      <GoogleAuthButton next={next} label="Continue with Google" />

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {sessionExpired && (
          <p className="rounded-lg border border-border bg-stone/50 px-3 py-2 text-xs text-muted-foreground">
            Your session timed out after an hour. Sign in again to continue.
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="w-full gap-2">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Signing in…" : "Sign in"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          No account?{" "}
          <Link
            href={next === "/app" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`}
            className="font-medium text-primary"
          >
            Create one
          </Link>
        </p>
      </form>
    </div>
  );
}

export function SignInForm() {
  return (
    <Suspense fallback={null}>
      <SignInFormInner />
    </Suspense>
  );
}
