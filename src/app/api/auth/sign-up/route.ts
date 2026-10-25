import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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
  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return NextResponse.json({ error: error.message });

  // When email confirmation is required, Supabase returns a user with no active session.
  const needsEmailConfirmation = Boolean(data.user) && !data.session;
  return NextResponse.json({ error: null, needsEmailConfirmation });
}
