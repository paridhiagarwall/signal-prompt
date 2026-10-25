import { CATEGORY_PROFILES } from "./category-profiles";
import { getAdaptation } from "./adapt";
import { PROMPT_CATEGORY_LABELS } from "./constants";
import { formatTargetModelShort } from "./providers";
import { normalizeContext } from "./normalize";
import type {
  GeneratedPrompt,
  InputSource,
  NormalizedContext,
  PromptConfig,
  PromptSection,
} from "./types";
import { validatePrompt } from "./validate";

const DETAIL_LIMITS: Record<PromptConfig["detail"], number> = {
  concise: 3,
  standard: 5,
  detailed: 8,
  comprehensive: Infinity,
};

function bulletList(items: string[], detail: PromptConfig["detail"]): string {
  if (items.length === 0) return "";
  const limit = DETAIL_LIMITS[detail];
  const shown = items.slice(0, limit);
  const remainder = items.length - shown.length;
  const lines = shown.map((item) => `- ${item}`);
  if (remainder > 0) lines.push(`- …and ${remainder} more, carried from source material.`);
  return lines.join("\n");
}

function buildTitle(objective: string, category: string): string {
  const base = objective.trim() || PROMPT_CATEGORY_LABELS[category as keyof typeof PROMPT_CATEGORY_LABELS];
  const trimmed = base.length > 80 ? `${base.slice(0, 77)}…` : base;
  return trimmed;
}

function buildSections(
  context: NormalizedContext,
  config: PromptConfig,
  sources: InputSource[]
): PromptSection[] {
  const profile = CATEGORY_PROFILES[config.category];
  const adaptation = getAdaptation(config.targetModel);
  const sections: PromptSection[] = [];

  sections.push({
    key: "role",
    title: "Role",
    body: `Act as ${profile.role}. ${adaptation.framingNote}`,
  });

  sections.push({
    key: "objective",
    title: "Objective",
    body: context.objective || "Not explicitly stated — infer the most useful objective from the context below.",
  });

  if (context.background.length > 0) {
    sections.push({
      key: "background",
      title: "Background & context",
      body: context.background.join("\n\n"),
    });
  }

  if (context.keyFacts.length > 0) {
    sections.push({
      key: "key-facts",
      title: "Key facts",
      body: bulletList(context.keyFacts, config.detail),
    });
  }

  if (context.requirements.length > 0) {
    sections.push({
      key: "requirements",
      title: "Requirements",
      body: bulletList(context.requirements, config.detail),
    });
  }

  const constraintLines = [...context.constraints];
  if (config.audience) constraintLines.push(`Write for this audience: ${config.audience}.`);
  if (config.tone) constraintLines.push(`Use this tone: ${config.tone}.`);
  if (config.stack) constraintLines.push(`Use this technical stack: ${config.stack}.`);
  if (constraintLines.length > 0) {
    sections.push({
      key: "constraints",
      title: "Constraints",
      body: bulletList(constraintLines, config.detail),
    });
  }

  const instructionLines: string[] = [profile.instructionsHint];
  if (config.includeImplementationPlan || profile.defaultImplementationPlan) {
    instructionLines.push("Provide a short, numbered step-by-step plan before the final output.");
  }
  sections.push({
    key: "instructions",
    title: profile.instructionsLabel,
    body: bulletList(
      instructionLines.map((line) => line.charAt(0).toUpperCase() + line.slice(1)),
      config.detail
    ),
  });

  if (config.includeEdgeCases || profile.defaultEdgeCases) {
    sections.push({
      key: "edge-cases",
      title: "Edge cases",
      body: "Identify and explicitly handle edge cases, unusual inputs, and failure states relevant to this task.",
    });
  }

  if (config.includeAcceptanceCriteria || profile.defaultAcceptanceCriteria) {
    sections.push({
      key: "acceptance-criteria",
      title: "Acceptance criteria",
      body: "Define concrete, verifiable criteria that must be true for this task to be considered done.",
    });
  }

  const deliverables = [profile.deliverablesHint];
  if (config.outputFormat) deliverables.push(`Output format: ${config.outputFormat}.`);
  else deliverables.push(`Output format: ${adaptation.outputFormatHint}.`);
  sections.push({
    key: "deliverables",
    title: "Expected deliverables",
    body: bulletList(deliverables, config.detail),
  });

  if (context.unknowns.length > 0 || context.assumptions.length > 0 || context.conflicts.length > 0) {
    const noteLines = [
      ...context.assumptions.map((a) => `Assumption: ${a}`),
      ...context.unknowns.map((u) => `Unknown: ${u}`),
      ...context.conflicts.map((c) => `Possible conflict: ${c}`),
    ];
    sections.push({
      key: "notes",
      title: "Assumptions, unknowns & conflicts",
      body: bulletList(noteLines, "comprehensive"),
    });
  }

  if (sources.length > 0) {
    sections.push({
      key: "sources",
      title: "Source references",
      body: bulletList(
        sources.map((s) => `${s.label} (${s.type})`),
        "comprehensive"
      ),
    });
  }

  return sections.filter((section) => section.body.trim().length > 0);
}

function renderMarkdown(
  title: string,
  category: PromptConfig["category"],
  targetModel: PromptConfig["targetModel"],
  sections: PromptSection[]
): string {
  const adaptation = getAdaptation(targetModel);
  const header = `# ${title}\n\n_Target: ${formatTargetModelShort(targetModel)} · Category: ${PROMPT_CATEGORY_LABELS[category]}_`;
  const body = sections.map((s) => `## ${s.title}\n\n${s.body}`).join("\n\n");
  const footer = adaptation.closingNote;
  return `${header}\n\n${body}\n\n---\n\n${footer}`;
}

export interface GenerateOptions {
  sources: InputSource[];
  config: PromptConfig;
  objective: string;
}

/**
 * Deterministic, template-based generation used whenever no AI provider is configured.
 * This never calls a network API and never claims model reasoning occurred.
 */
export function generatePromptDemo(options: GenerateOptions): GeneratedPrompt {
  const { sources, config, objective } = options;
  const context = normalizeContext(sources, config, objective);
  const sections = buildSections(context, config, sources);
  const title = buildTitle(objective, config.category);
  const markdown = renderMarkdown(title, config.category, config.targetModel, sections);
  const { warnings } = validatePrompt(context, sections, markdown);

  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title,
    category: config.category,
    targetModel: config.targetModel,
    detail: config.detail,
    sections,
    markdown,
    sourceRefs: sources.map((s) => s.id),
    warnings,
    mode: "demo",
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}
