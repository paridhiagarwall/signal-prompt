import { createClient } from "./server";
import { decryptSecret, isSecretBoxConfigured } from "@/lib/crypto/secret-box";
import { executionProviderForTargetProvider } from "@/lib/ai/provider";
import { providerIdOf } from "@/lib/prompt-engine/providers";
import type { ByokProviderId } from "./byok-repo";

/**
 * Deliberately NOT a "use server" file. byok-repo.ts's exported functions are
 * reachable as Server Actions; this one decrypts a user's raw API key and must
 * never become a client-callable endpoint. Only generate-action.ts imports it.
 *
 * A signed-in user can have a saved BYOK key for more than one provider now
 * (user_provider_keys, one row per provider). `targetModel` is the model id
 * the user picked for this specific generation (e.g. "mistralai/mistral-
 * large-4-0") — only a key matching THAT provider is used; if none is saved
 * for it, this returns null and the caller falls back to the shared provider,
 * rather than silently generating with some other saved key under the wrong
 * provider's name.
 */
export async function resolveByokOverride(
  targetModel?: string
): Promise<{ provider: ByokProviderId; apiKey: string } | null> {
  if (!isSecretBoxConfigured()) return null;

  const targetProviderId = targetModel ? providerIdOf(targetModel) : null;
  const executionProviderId = targetProviderId ? executionProviderForTargetProvider(targetProviderId) : null;
  if (!executionProviderId) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("user_provider_keys")
    .select("key_ciphertext")
    .eq("user_id", user.id)
    .eq("provider_id", executionProviderId)
    .maybeSingle();

  if (!data?.key_ciphertext) return null;

  try {
    const apiKey = decryptSecret(data.key_ciphertext);
    return { provider: executionProviderId, apiKey };
  } catch {
    // Corrupted/undecryptable row (e.g. key rotated server-side) — fall back to
    // the shared provider rather than failing the whole generation.
    return null;
  }
}
