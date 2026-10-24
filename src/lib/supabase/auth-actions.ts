"use server";

import { createClient } from "./server";
import { isSupabaseConfigured } from "./config";

export interface AuthResult {
  error: string | null;
  /** True when sign-up succeeded but a confirmation email must be clicked before sign-in works. */
  needsEmailConfirmation?: boolean;
}

export async function signUpWithPassword(email: string, password: string): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { error: "Cloud accounts aren't configured in this deployment yet." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };

  // When email confirmation is required, Supabase returns a user with no active session.
  const needsEmailConfirmation = Boolean(data.user) && !data.session;
  return { error: null, needsEmailConfirmation };
}

export async function signInWithPassword(email: string, password: string): Promise<AuthResult> {
  if (!isSupabaseConfigured()) {
    return { error: "Cloud accounts aren't configured in this deployment yet." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { error: null };
}

export async function signOut(): Promise<AuthResult> {
  if (!isSupabaseConfigured()) return { error: null };
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) return { error: error.message };
  return { error: null };
}
