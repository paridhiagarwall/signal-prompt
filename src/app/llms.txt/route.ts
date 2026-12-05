import { TEMPLATES } from "@/lib/templates";
import { PROVIDERS } from "@/lib/prompt-engine";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

const BASE = "https://signal-prompt.vercel.app";

function buildLlmsTxt(): string {
  const lines: string[] = [];

  lines.push("# SignalPrompt");
  lines.push("");
  lines.push(
    "> SignalPrompt turns voice notes, screenshots, meeting transcripts, and rough ideas into precise, structured prompts for the AI tools you use. It adapts phrasing and structure to the specific target model (Claude, ChatGPT, Gemini, and others), rather than generating one generic prompt for every provider."
  );
  lines.push("");

  lines.push("## Pricing");
  lines.push(
    `- Free: ${PLANS.free.limit} generations/day, up to ${PLANS.free.maxSources} sources per prompt, ${TRIAL_DAYS}-day trial, no card required.`
  );
  lines.push(
    `- Pro: ₹${PLANS.pro.priceRupees}/month or ₹${PLANS.pro.priceRupeesAnnual}/year — ${PLANS.pro.limit} generations/month, up to ${PLANS.pro.maxSources} sources per prompt, full version history, all templates and categories.`
  );
  lines.push(
    `- Ultimate: ₹${PLANS.ultimate.priceRupees}/month or ₹${PLANS.ultimate.priceRupeesAnnual}/year — ${PLANS.ultimate.limit} generations/month, unlimited sources per prompt.`
  );
  lines.push(`- [Pricing page](${BASE}/pricing)`);
  lines.push("");

  lines.push("## Key pages");
  lines.push(`- [Home](${BASE}/): product overview, how it works, supported models.`);
  lines.push(`- [Templates](${BASE}/templates): all ${TEMPLATES.length} ready-made prompt templates.`);
  lines.push("");

  lines.push("## Templates");
  for (const t of TEMPLATES) {
    lines.push(`- [${t.title}](${BASE}/templates/${t.id}): ${t.description}`);
  }
  lines.push("");

  lines.push("## Supported AI providers");
  for (const p of PROVIDERS) {
    lines.push(`- [${p.label}](${BASE}/for/${p.id}): how SignalPrompt formats prompts for ${p.label}.`);
  }
  lines.push("");

  return lines.join("\n");
}

export async function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
