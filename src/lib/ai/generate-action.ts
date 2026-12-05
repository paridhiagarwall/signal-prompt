"use server";

import { headers } from "next/headers";
import { generateWithAI, type GenerateWithAIOptions, type GenerationUsage } from "./generate";
import { ProviderError, isProviderConfigured, type ProviderErrorKind } from "./provider";
import { checkRateLimit } from "./rate-limit";
import { resolveByokOverride } from "@/lib/supabase/byok-resolve";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkAndConsumeQuota, recordGenerationCost } from "@/lib/usage";
import { TRIAL_ENDED_MESSAGE } from "@/lib/plans";
import type { GeneratedPrompt } from "@/lib/prompt-engine";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

export type GenerationOutcome =
  | { ok: true; prompt: GeneratedPrompt; usage: GenerationUsage }
  | { ok: false; kind: ProviderErrorKind | "trial_expired" | "quota_exceeded"; message: string };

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

  // Plan quotas only apply to the shared provider — a user's own BYOK key
  // costs this deployment nothing, so it's never rationed. Captured outside
  // this block so the real cost can be recorded on this same row once the
  // provider call below actually completes.
  let billingLog: { supabase: SupabaseClient<Database>; logId: string } | null = null;
  if (!override && isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const quota = await checkAndConsumeQuota(supabase, user);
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
