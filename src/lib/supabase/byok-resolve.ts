import { createClient } from "./server";
import { decryptSecret, isSecretBoxConfigured } from "@/lib/crypto/secret-box";
import type { ByokProviderId } from "./byok-repo";

/**
 * Deliberately NOT a "use server" file. byok-repo.ts's exported functions are
 * reachable as Server Actions; this one decrypts a user's raw API key and must
 * never become a client-callable endpoint. Only generate-action.ts imports it.
 */
export async function resolveByokOverride(): Promise<{ provider: ByokProviderId; apiKey: string } | null> {
  if (!isSecretBoxConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("user_preferences")
    .select("provider_id, provider_api_key_ciphertext")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data?.provider_id || !data.provider_api_key_ciphertext) return null;

  try {
    const apiKey = decryptSecret(data.provider_api_key_ciphertext);
    return { provider: data.provider_id as ByokProviderId, apiKey };
  } catch {
    // Corrupted/undecryptable row (e.g. key rotated server-side) — fall back to
    // the shared provider rather than failing the whole generation.
    return null;
  }
}
