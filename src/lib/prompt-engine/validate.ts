import type { NormalizedContext, PromptSection, ValidationResult } from "./types";

export function validatePrompt(
  context: NormalizedContext,
  sections: PromptSection[],
  markdown: string
): ValidationResult {
  const warnings: string[] = [];

  if (!context.objective.trim()) {
    warnings.push("No clear objective was provided — the prompt is based on inferred intent only.");
  }

  const missingConstraints = context.constraints.filter(
    (constraint) => !markdown.includes(constraint)
  );
  if (missingConstraints.length > 0) {
    warnings.push(
      `${missingConstraints.length} constraint(s) from your source material were not carried into the final prompt.`
    );
  }

  const emptySections = sections.filter((section) => !section.body.trim());
  if (emptySections.length > 0) {
    warnings.push(
      `${emptySections.length} section(s) rendered empty and were removed: ${emptySections
        .map((s) => s.title)
        .join(", ")}.`
    );
  }

  if (context.conflicts.length > 0) {
    warnings.push(
      `${context.conflicts.length} possible conflict(s) in your source material were left unresolved and labeled.`
    );
  }

  return { valid: emptySections.length === 0, warnings };
}
