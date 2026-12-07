"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import type { AuthResult } from "@/lib/supabase/auth-actions";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";

/** Only an internal path is a safe post-sign-up redirect; anything else falls back to /app. */
function safeNext(value: string | null): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/app";
}

/** A brand-new signup goes through the plan-choice screen first, then on to
 * the real destination. (Sign-in detours here too, but only for a brand-new
 * account's very first session — see welcomeDetour in sign-in-form.tsx.) */
function welcomeDetour(finalNext: string): string {
  return `/app/welcome?next=${encodeURIComponent(finalNext)}`;
}

function SignUpFormInner() {
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    let result: AuthResult;
    try {
      const res = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, next }),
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
    if (result.needsEmailConfirmation) {
      setNeedsConfirmation(true);
      return;
    }
    // A full navigation, not router.push() — see sign-in-form.tsx for why:
    // the session was created server-side, so the browser's own Supabase
    // client (AuthProvider, root layout, never remounts on a client-side
    // route change) needs a real page load to see it.
    window.location.href = welcomeDetour(next);
  }

  if (needsConfirmation) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-stone/40 px-5 py-8 text-center">
        <MailCheck className="h-6 w-6 text-primary" strokeWidth={1.5} />
        <p className="text-sm font-medium text-foreground">Check your email</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          We sent a confirmation link to {email}. Click it to activate your account, then sign in.
        </p>
        <Button asChild variant="outline" className="mt-1">
          <Link href={next === "/app" ? "/login" : `/login?next=${encodeURIComponent(next)}`}>
            Back to sign in
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <GoogleAuthButton next={welcomeDetour(next)} label="Continue with Google" />

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted-foreground">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="w-full gap-2">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Creating account…" : "Create account"}
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={next === "/app" ? "/login" : `/login?next=${encodeURIComponent(next)}`}
            className="font-medium text-primary"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}

export function SignUpForm() {
  return (
    <Suspense fallback={null}>
      <SignUpFormInner />
    </Suspense>
  );
}
