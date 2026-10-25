import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return NextResponse.json({ error: error.message });
  return NextResponse.json({ error: null });
}
