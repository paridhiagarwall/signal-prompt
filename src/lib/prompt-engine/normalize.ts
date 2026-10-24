import type { InputSource, NormalizedContext, PromptConfig } from "./types";

const REQUIREMENT_MARKERS = [
  "must ",
  "needs to",
  "need to",
  "should ",
  "has to",
  "require",
  "want to",
];

const CONSTRAINT_MARKERS = [
  "must not",
  "cannot",
  "can't",
  "do not",
  "don't",
  "without",
  "no more than",
  "deadline",
  "budget",
  "only ",
  "never ",
];

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.replace(/^[-*•\s]+/, "").trim())
    .filter(Boolean);
}

function classifyLine(line: string): "requirement" | "constraint" | "fact" {
  const lower = line.toLowerCase();
  if (CONSTRAINT_MARKERS.some((marker) => lower.includes(marker))) {
    return "constraint";
  }
  if (REQUIREMENT_MARKERS.some((marker) => lower.includes(marker))) {
    return "requirement";
  }
  return "fact";
}

/** Detects simple "must X" vs "must not X" / "never X" contradictions on the same subject. */
function findConflicts(requirements: string[], constraints: string[]): string[] {
  const conflicts: string[] = [];
  for (const req of requirements) {
    const reqSubject = req.toLowerCase().replace(/^(must|should|needs? to|has to|want to)\s+/, "");
    for (const con of constraints) {
      const conSubject = con
        .toLowerCase()
        .replace(/^(must not|cannot|can't|do not|don't|never)\s+/, "");
      if (reqSubject && conSubject && reqSubject.length > 6) {
        const shared = conSubject.includes(reqSubject.slice(0, Math.min(12, reqSubject.length)));
        if (shared) {
          conflicts.push(`"${req}" appears to conflict with "${con}"`);
        }
      }
    }
  }
  return conflicts;
}

export function normalizeContext(
  sources: InputSource[],
  config: PromptConfig,
  freeformObjective: string
): NormalizedContext {
  const background: string[] = [];
  const keyFacts: string[] = [];
  const requirements: string[] = [];
  const constraints: string[] = [];
  const references: { label: string; type: InputSource["type"] }[] = [];

  for (const source of sources) {
    references.push({ label: source.label, type: source.type });

    if (source.type === "transcript") {
      background.push(source.content);
      continue;
    }

    if (source.type === "existing-prompt") {
      background.push(`Existing prompt to improve:\n${source.content}`);
      continue;
    }

    if (source.type === "keywords") {
      keyFacts.push(...source.content.split(",").map((kw) => kw.trim()).filter(Boolean));
      continue;
    }

    const lines = splitLines(source.content);
    for (const line of lines) {
      const kind = classifyLine(line);
      if (kind === "requirement") requirements.push(line);
      else if (kind === "constraint") constraints.push(line);
      else keyFacts.push(line);
    }
  }

  if (config.constraints) {
    constraints.push(...splitLines(config.constraints));
  }

  const preferredOutputs: string[] = [];
  if (config.outputFormat) preferredOutputs.push(config.outputFormat);

  const unknowns: string[] = [];
  if (!freeformObjective.trim() && requirements.length === 0) {
    unknowns.push("No explicit objective was stated — inferred from available source material.");
  }
  if (!config.audience) {
    unknowns.push("Intended audience was not specified.");
  }
  if (sources.length === 0) {
    unknowns.push("No source material was attached — the prompt is based on the objective text alone.");
  }

  const assumptions: string[] = [];
  if (!config.tone) assumptions.push("Assumed a neutral, professional tone.");
  if (!config.stack && (config.category === "application-development" || config.category === "website-development")) {
    assumptions.push("No technical stack was specified — the prompt leaves stack choice to the assistant's judgment or the repository's existing conventions.");
  }

  return {
    objective: freeformObjective.trim() || requirements[0] || keyFacts[0] || "",
    background,
    keyFacts: Array.from(new Set(keyFacts)),
    requirements: Array.from(new Set(requirements)),
    constraints: Array.from(new Set(constraints)),
    preferredOutputs,
    references,
    unknowns,
    conflicts: findConflicts(requirements, constraints),
    assumptions,
  };
}
