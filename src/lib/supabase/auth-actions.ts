"use server";

import { cookies } from "next/headers";
import { createClient } from "./server";
import { isSupabaseConfigured, SESSION_COOKIE } from "./config";

export interface AuthResult {
  error: string | null;
  /** True when sign-up succeeded but a confirmation email must be clicked before sign-in works. */
  needsEmailConfirmation?: boolean;
  /** Set by sign-in on success — the signed-in user's `created_at` (ISO string).
   * Lets the client tell a brand-new account's very first session (confirmed
   * email, then signed in manually via /login instead of the confirmation
   * link) apart from a returning user's ordinary sign-in, see sign-in-form.tsx. */
  createdAt?: string;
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

/** Requires an active session — the password/email forms never expose this to a signed-out user. */
export async function updatePassword(newPassword: string): Promise<AuthResult> {
  if (!isSupabaseConfigured()) return { error: "Cloud accounts aren't configured in this deployment yet." };
  if (newPassword.length < 8) return { error: "Password must be at least 8 characters." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: error.message };
  return { error: null };
}

/**
 * Permanently deletes the signed-in user's account and everything tied to it
 * (prompts, projects, saved keys, preferences) via the delete_own_account()
 * Postgres function (see supabase/migrations/0005_delete_own_account.sql) —
 * it runs SECURITY DEFINER but only ever targets auth.uid(), so this never
 * needs the service-role key. Irreversible; the caller must confirm first.
 */
export async function deleteAccount(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) return { error: "Cloud accounts aren't configured in this deployment yet." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_own_account");
  if (error) return { error: error.message };

  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  return { error: null };
}
