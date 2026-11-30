import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, SESSION_COOKIE, SESSION_LIMIT_MS } from "@/lib/supabase/config";
import type { AuthResult } from "@/lib/supabase/auth-actions";

/** See sign-in/route.ts for why this is a Route Handler, not a Server Action. */
export async function POST(request: Request): Promise<NextResponse<AuthResult>> {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Cloud accounts aren't configured in this deployment yet." });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { email, password, next } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  // Only an internal path is a safe redirect target — same rule the client
  // applies to its own `next`, re-checked here since this one ends up in a
  // link Supabase emails out, not just a client-side navigation.
  const safeNext = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/app";

  const supabase = await createClient();
  const { origin } = new URL(request.url);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // Without this, Supabase's confirmation link redirects straight to the
      // bare site instead of through /auth/callback — which is the only
      // place that sets SESSION_COOKIE for this path, same as it already
      // does for OAuth/magic links (see that route's comment). Without it, a
      // just-confirmed user's very first /app visit gets treated as an
      // already-expired session and bounced to /login. Detours through
      // /app/welcome first, same plan-choice screen the immediate-session
      // signup path already shows.
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(`/app/welcome?next=${encodeURIComponent(safeNext)}`)}`,
    },
  });
  if (error) return NextResponse.json({ error: error.message });

  // When email confirmation is required, Supabase returns a user with no active session.
  const needsEmailConfirmation = Boolean(data.user) && !data.session;
  const response = NextResponse.json<AuthResult>({ error: null, needsEmailConfirmation });
  if (!needsEmailConfirmation) {
    response.cookies.set(SESSION_COOKIE, Date.now().toString(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_LIMIT_MS / 1000,
    });
  }
  return response;
}
