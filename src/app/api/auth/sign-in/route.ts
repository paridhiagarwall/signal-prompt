import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, SESSION_COOKIE, SESSION_LIMIT_MS } from "@/lib/supabase/config";
import type { AuthResult } from "@/lib/supabase/auth-actions";

/**
 * A Route Handler, not a Server Action — the sign-in/sign-up forms call this
 * over fetch() specifically so it's a real browser-initiated request that
 * Playwright's page.route() can intercept and mock. A Server Action's call
 * to Supabase happens inside the Next.js server process itself, invisible
 * to the browser's network stack — page.route() cannot reach it. (Found the
 * hard way: an earlier mocked test suite silently made real calls against
 * production Supabase instead of being intercepted.)
 */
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
  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return NextResponse.json({ error: error.message });

  const response = NextResponse.json<AuthResult>({ error: null, createdAt: data.user?.created_at });
  response.cookies.set(SESSION_COOKIE, Date.now().toString(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_LIMIT_MS / 1000,
  });
  return response;
}
