"use server";

import { createClient } from "./server";
import { encryptSecret, isSecretBoxConfigured } from "@/lib/crypto/secret-box";
import type { CloudResult } from "./prompts-repo";
import type { AiProviderId } from "@/lib/ai/provider";

export type ByokProviderId = AiProviderId;

export interface ByokKeyEntry {
  provider: ByokProviderId;
  last4: string;
}

export interface ByokStatus {
  keys: ByokKeyEntry[];
}

type ByokRow = {
  provider_id: string;
  key_last4: string;
};

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, authError: "Not signed in." };
  return { supabase, user, authError: null };
}

export async function getByokStatus(): Promise<CloudResult<ByokStatus>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { data, error } = await supabase
    .from("user_provider_keys")
    .select("provider_id, key_last4")
    .eq("user_id", user.id);

  if (error) return { data: null, error: error.message };
  const rows = (data ?? []) as ByokRow[];
  return {
    data: {
      keys: rows.map((row) => ({ provider: row.provider_id as ByokProviderId, last4: row.key_last4 })),
    },
    error: null,
  };
}

export async function saveByokKey(provider: ByokProviderId, apiKey: string): Promise<CloudResult<ByokKeyEntry>> {
  if (!isSecretBoxConfigured()) {
    return { data: null, error: "Bring-your-own-key isn't available on this deployment yet." };
  }
  const trimmed = apiKey.trim();
  if (trimmed.length < 8) {
    return { data: null, error: "That doesn't look like a real API key." };
  }

  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const ciphertext = encryptSecret(trimmed);
  const last4 = trimmed.slice(-4);

  const { error } = await supabase.from("user_provider_keys").upsert(
    {
      user_id: user.id,
      provider_id: provider,
      key_ciphertext: ciphertext,
      key_last4: last4,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,provider_id" }
  );

  if (error) return { data: null, error: error.message };
  return { data: { provider, last4 }, error: null };
}

export async function removeByokKey(provider: ByokProviderId): Promise<CloudResult<true>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase
    .from("user_provider_keys")
    .delete()
    .eq("user_id", user.id)
    .eq("provider_id", provider);

  if (error) return { data: null, error: error.message };
  return { data: true, error: null };
}
