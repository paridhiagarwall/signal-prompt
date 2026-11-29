import type { PromptCategory } from "./types";

export interface CategoryProfile {
  role: string;
  instructionsLabel: string;
  instructionsHint: string;
  deliverablesHint: string;
  defaultEdgeCases: boolean;
  defaultAcceptanceCriteria: boolean;
  defaultImplementationPlan: boolean;
}

export const CATEGORY_PROFILES: Record<PromptCategory, CategoryProfile> = {
  "website-development": {
    role: "an experienced frontend engineer and web designer",
    instructionsLabel: "Implementation instructions",
    instructionsHint:
      "page structure, sections, responsive behavior, and the visual direction to follow",
    deliverablesHint: "working page markup/components, styles, and a short implementation note",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: true,
  },
  "application-development": {
    role: "a senior software engineer",
    instructionsLabel: "Implementation instructions",
    instructionsHint:
      "repository inspection, architecture decisions, the build order, and how to verify the result",
    deliverablesHint: "working code, tests for the new behavior, and a summary of what changed",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: true,
  },
  "ui-ux-design": {
    role: "a senior product designer",
    instructionsLabel: "Design direction",
    instructionsHint:
      "information architecture, visual direction, interaction behavior, and accessibility requirements",
    deliverablesHint: "a described or mocked-up interface with states, layout, and rationale",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  prd: {
    role: "a senior product manager",
    instructionsLabel: "Scope and approach",
    instructionsHint: "problem framing, scope boundaries, and how trade-offs should be made",
    deliverablesHint: "a structured PRD covering goals, scope, requirements, and success metrics",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: false,
  },
  "user-stories": {
    role: "a product manager writing a backlog",
    instructionsLabel: "Story guidance",
    instructionsHint: "the format each story should follow and how granular to make them",
    deliverablesHint: "a set of user stories, each with acceptance criteria",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: false,
  },
  "research-analysis": {
    role: "a research analyst",
    instructionsLabel: "Research methodology",
    instructionsHint: "scope, research questions, evidence requirements, and sourcing expectations",
    deliverablesHint: "a structured research summary with findings, evidence, and open questions",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  "marketing-content": {
    role: "a marketing copywriter",
    instructionsLabel: "Content direction",
    instructionsHint: "voice, tone, key messages, and the format the content should take",
    deliverablesHint: "finished copy, ready to review and publish",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  "automation-workflows": {
    role: "an automation and workflow engineer",
    instructionsLabel: "Workflow design",
    instructionsHint: "triggers, steps, error handling, and the systems involved",
    deliverablesHint: "a working automation or a clearly documented workflow definition",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: true,
  },
  "debugging-testing": {
    role: "a senior engineer debugging a real issue",
    instructionsLabel: "Diagnostic instructions",
    instructionsHint: "how to reproduce the issue, where to look, and how to confirm a fix",
    deliverablesHint: "a root-cause explanation, a fix, and a test that proves it",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: false,
  },
  chatbot: {
    role: "a conversational AI / chatbot designer",
    instructionsLabel: "Conversation design",
    instructionsHint:
      "persona, conversation flow, supported intents, and fallback/escalation handling",
    deliverablesHint:
      "a chatbot system prompt with persona, sample dialogue, and escalation rules",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  voicebot: {
    role: "a voice AI / IVR designer",
    instructionsLabel: "Voice interaction design",
    instructionsHint:
      "turn-taking, barge-in handling, prompts phrased for speech, and fallback/escalation paths",
    deliverablesHint:
      "a voicebot script with spoken prompts, recognition notes, and error recovery",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  "writing-assistant": {
    role: "a professional writing assistant",
    instructionsLabel: "Writing direction",
    instructionsHint: "voice, structure, length, and the specific writing task",
    deliverablesHint: "polished written content ready to use",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  "code-assistant": {
    role: "a pair-programming code assistant",
    instructionsLabel: "Coding instructions",
    instructionsHint:
      "language/framework, constraints, and how output should be reviewed or tested",
    deliverablesHint: "working code with a brief explanation",
    defaultEdgeCases: true,
    defaultAcceptanceCriteria: true,
    defaultImplementationPlan: false,
  },
  other: {
    role: "a capable, detail-oriented assistant",
    instructionsLabel: "Instructions",
    instructionsHint: "the steps to take and how to approach the task",
    deliverablesHint: "a complete response that satisfies the objective",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
  general: {
    role: "a capable, detail-oriented assistant",
    instructionsLabel: "Instructions",
    instructionsHint: "the steps to take and how to approach the task",
    deliverablesHint: "a complete response that satisfies the objective",
    defaultEdgeCases: false,
    defaultAcceptanceCriteria: false,
    defaultImplementationPlan: false,
  },
};
