import { NextResponse } from "next/server";
import { PROVIDERS } from "@/lib/prompt-engine/providers";
import { fetchModelCatalog } from "@/lib/ai/model-catalog";

/**
 * Powers the Provider → Model picker (config-panel.tsx, output-panel.tsx,
 * settings' defaults). A Route Handler, not inlined into those Client
 * Components, so the catalog fetch — and its 6h cache — happens server-side
 * and tests/e2e can mock this one endpoint instead of needing network access
 * to OpenRouter (see tests/e2e/generation-matrix.spec.ts).
 */
export async function GET() {
  const catalog = await fetchModelCatalog();
  const providers = PROVIDERS.map((p) => ({
    id: p.id,
    label: p.label,
    models: catalog[p.id],
  }));
  return NextResponse.json({ providers });
}
