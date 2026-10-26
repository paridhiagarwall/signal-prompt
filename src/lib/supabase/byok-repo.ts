"use server";

import { createClient } from "./server";
import { encryptSecret, isSecretBoxConfigured } from "@/lib/crypto/secret-box";
import type { CloudResult } from "./prompts-repo";
import type { AiProviderId } from "@/lib/ai/provider";

export type ByokProviderId = AiProviderId;

export interface ByokStatus {
  provider: ByokProviderId | null;
  last4: string | null;
}

type ByokRow = {
  provider_id: string | null;
  provider_api_key_ciphertext: string | null;
  provider_api_key_last4: string | null;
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
    .from("user_preferences")
    .select("provider_id, provider_api_key_ciphertext, provider_api_key_last4")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  const row = data as ByokRow | null;
  return {
    data: {
      provider: (row?.provider_id as ByokProviderId | null) ?? null,
      last4: row?.provider_api_key_last4 ?? null,
    },
    error: null,
  };
}

export async function saveByokKey(provider: ByokProviderId, apiKey: string): Promise<CloudResult<ByokStatus>> {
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

  const { error } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: user.id,
        provider_id: provider,
        provider_api_key_ciphertext: ciphertext,
        provider_api_key_last4: last4,
      },
      { onConflict: "user_id" }
    );

  if (error) return { data: null, error: error.message };
  return { data: { provider, last4 }, error: null };
}

export async function removeByokKey(): Promise<CloudResult<ByokStatus>> {
  const { supabase, user, authError } = await requireUser();
  if (!user) return { data: null, error: authError };

  const { error } = await supabase
    .from("user_preferences")
    .update({ provider_id: null, provider_api_key_ciphertext: null, provider_api_key_last4: null })
    .eq("user_id", user.id);

  if (error) return { data: null, error: error.message };
  return { data: { provider: null, last4: null }, error: null };
}
