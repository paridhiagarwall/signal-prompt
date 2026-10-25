"use server";

import { cookies } from "next/headers";
import { createClient } from "./server";
import { isSupabaseConfigured, SESSION_COOKIE } from "./config";

export interface AuthResult {
  error: string | null;
  /** True when sign-up succeeded but a confirmation email must be clicked before sign-in works. */
  needsEmailConfirmation?: boolean;
}

// signUpWithPassword / signInWithPassword moved to src/app/api/auth/{sign-in,sign-up}/route.ts
// (Route Handlers, called over fetch() from the forms) — see that file for why. signOut stays
// a Server Action: it's only ever triggered by a real user click, never needs mocking in tests.

export async function signOut(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) return { error: null };
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  if (error) return { error: error.message };
  return { error: null };
}
