import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, SESSION_COOKIE, SESSION_LIMIT_MS } from "@/lib/supabase/config";

/**
 * Handles the redirect from a Supabase email confirmation / magic link / OAuth
 * provider (e.g. Google). Requires this exact URL to be added to Supabase →
 * Auth → URL Configuration → Redirect URLs for each deployment origin
 * (e.g. http://localhost:3000/auth/callback).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/app";

  if (code && isSupabaseConfigured()) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      // Password sign-in/sign-up set this in their Route Handler; this is the
      // equivalent for the OAuth/magic-link path. Without it, proxy.ts's
      // isSessionExpired() treats the new session as already expired and
      // immediately signs it back out on the first /app request.
      response.cookies.set(SESSION_COOKIE, Date.now().toString(), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_LIMIT_MS / 1000,
      });
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=confirmation_failed`);
}
