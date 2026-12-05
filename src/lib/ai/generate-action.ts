"use server";

import { headers } from "next/headers";
import { generateWithAI, type GenerateWithAIOptions, type GenerationUsage } from "./generate";
import { ProviderError, isProviderConfigured, type ProviderErrorKind } from "./provider";
import { checkRateLimit } from "./rate-limit";
import { resolveByokOverride } from "@/lib/supabase/byok-resolve";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAndConsumeQuota, checkFeatureGates, getPlanStatus, recordGenerationCost } from "@/lib/usage";
import { TRIAL_ENDED_MESSAGE } from "@/lib/plans";
import type { GeneratedPrompt } from "@/lib/prompt-engine";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

export type GenerationOutcome =
  | { ok: true; prompt: GeneratedPrompt; usage: GenerationUsage }
  | {
      ok: false;
      kind: ProviderErrorKind | "trial_expired" | "quota_exceeded" | "too_many_sources" | "category_locked";
      message: string;
    };

async function requesterKey(): Promise<string> {
  const h = await headers();
  // First hop in x-forwarded-for is the original client in most proxy setups;
  // falls back to a shared bucket if neither header is present (e.g. local dev).
  const forwardedFor = h.get("x-forwarded-for");
  const ip = forwardedFor?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return ip;
}

export async function generateWithProviderAction(options: GenerateWithAIOptions): Promise<GenerationOutcome> {
  // Rate limiting exists to protect the paid provider's quota — it must never
  // apply to demo mode, which makes no provider call at all. Resolve whether a
  // real provider is actually in play (shared key or the user's own BYOK key)
  // before touching the limiter, so demo-mode users can never be told "the AI
  // provider's rate limit was hit" when no AI provider was ever involved.
  const override = isSupabaseConfigured() ? await resolveByokOverride(options.config.targetModel) : null;
  if (!override && !isProviderConfigured()) {
    return { ok: false, kind: "not_configured", message: "No AI provider is configured." };
  }

  // Feature gates (source count, category) apply regardless of override —
  // they gate the *product* by plan tier, not who's paying for the AI call.
  // Plan quotas, below, only apply to the shared provider — a user's own
  // BYOK key costs this deployment nothing, so it's never rationed.
  let billingLog: { supabase: SupabaseClient<Database>; logId: string } | null = null;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const status = await getPlanStatus(supabase, user);
      const gate = checkFeatureGates(status.planId, options.sources.length, options.config.category);
      if (!gate.allowed) {
        const message =
          gate.reason === "too_many_sources"
            ? "Your plan's source limit is lower than the number of sources attached — remove some, or upgrade for more."
            : "This category is available on Pro and Ultimate — pick a Free category, or upgrade.";
        return { ok: false, kind: gate.reason, message };
      }

      if (!override) {
        const quota = await checkAndConsumeQuota(supabase, user, status);
        if (!quota.allowed) {
          const message =
            quota.reason === "trial_expired"
              ? TRIAL_ENDED_MESSAGE
              : "You've used all of this period's generations on your plan.";
          return { ok: false, kind: quota.reason, message };
        }
        billingLog = { supabase, logId: quota.logId };
      }
    }
  }

  const key = await requesterKey();
  const limit = checkRateLimit(key);
  if (!limit.allowed) {
    const retrySeconds = Math.ceil((limit.retryAfterMs ?? 0) / 1000);
    return {
      ok: false,
      kind: "rate_limited",
      message: `Too many generation requests. Try again in about ${retrySeconds}s.`,
    };
  }

  try {
    const { prompt, usage } = await generateWithAI(options, override);
    if (billingLog) {
      await recordGenerationCost(billingLog.supabase, billingLog.logId, usage.costUsd);
    }
    return { ok: true, prompt, usage };
  } catch (err) {
    if (err instanceof ProviderError) {
      return { ok: false, kind: err.kind, message: err.message };
    }
    // Never leak the raw error (could include response internals) — log only its shape.
    console.error("generateWithProviderAction: unexpected error", err instanceof Error ? err.name : typeof err);
    return { ok: false, kind: "unknown", message: "Generation failed unexpectedly." };
  }
}
