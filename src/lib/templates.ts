import type { DetailLevel, PromptCategory, ProviderId } from "@/lib/prompt-engine";

export interface PromptTemplate {
  id: string;
  title: string;
  description: string;
  category: PromptCategory;
  /** "pro" templates are grayed out (not applied) on the Free plan — see
   * research/04-india-pricing-plan.md §4/§6. UI-only gate: templates are
   * just canned starter text, no AI call happens from selecting one, so
   * there's no real cost/security boundary to enforce server-side here. */
  tier: "free" | "pro";
  audience: string;
  /** Providers this template is especially well-suited for — coarse-grained,
   * not the specific model (that's picked separately in the workspace). */
  supportedModels: ProviderId[];
  preview: string;
  seedObjective: string;
  seedNotes: string;
  detail: DetailLevel;
}

export const TEMPLATES: PromptTemplate[] = [
  {
    id: "saas-website",
    tier: "free",
    title: "Build a SaaS website",
    description: "Scope and build a marketing site plus core app shell for a SaaS product.",
    category: "website-development",
    audience: "Developers & founders",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a senior product designer and frontend engineer. Build a responsive marketing site and app shell for [product name], including a homepage, pricing, and a signed-in workspace route.",
    seedObjective: "Build the marketing site and core app shell for our SaaS product.",
    seedNotes:
      "Product: a workspace tool for [audience]. Must have a homepage, pricing section, and a signed-in app area. Should load fast and work on mobile.",
    detail: "detailed",
  },
  {
    id: "landing-page",
    tier: "free",
    title: "Create a landing page",
    description: "A single, conversion-focused landing page for a launch or campaign.",
    category: "website-development",
    audience: "Marketers & founders",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a conversion-focused frontend designer. Create a single landing page with a hero, three benefit sections, social proof, and one primary call to action.",
    seedObjective: "Create a landing page for our upcoming launch.",
    seedNotes:
      "Audience: busy professionals evaluating the product for the first time. Must have one clear primary CTA above the fold.",
    detail: "standard",
  },
  {
    id: "generate-prd",
    tier: "free",
    title: "Generate a PRD",
    description: "Turn a feature idea into a structured product requirements document.",
    category: "prd",
    audience: "Product managers",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a senior product manager. Write a PRD covering the problem, goals, non-goals, requirements, and success metrics for [feature].",
    seedObjective: "Write a PRD for a new feature.",
    seedNotes:
      "Must include problem statement, goals, non-goals, scope, requirements, and success metrics. Keep it skimmable for engineering and design stakeholders.",
    detail: "comprehensive",
  },
  {
    id: "user-stories",
    tier: "free",
    title: "Create user stories and acceptance criteria",
    description: "Break a feature down into a backlog of well-formed stories.",
    category: "user-stories",
    audience: "Product managers & engineers",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a product manager writing a backlog. Break [feature] into user stories, each with acceptance criteria in a given/when/then format.",
    seedObjective: "Break this feature into a backlog of user stories.",
    seedNotes:
      "Each story should be small enough to ship independently. Needs acceptance criteria for every story.",
    detail: "standard",
  },
  {
    id: "build-dashboard",
    tier: "free",
    title: "Build a dashboard",
    description: "Design and implement a data dashboard with the key metrics that matter.",
    category: "application-development",
    audience: "Developers & product teams",
    supportedModels: ["anthropic"],
    preview:
      "Act as a senior software engineer. Build a dashboard showing [key metrics], with filters, a responsive grid of charts, and sensible empty/loading states.",
    seedObjective: "Build a dashboard for our core product metrics.",
    seedNotes:
      "Must show usage, retention, and revenue metrics. Needs date-range filtering and must work well on a laptop screen.",
    detail: "detailed",
  },
  {
    id: "screenshot-to-ui",
    tier: "pro",
    title: "Convert a screenshot into UI requirements",
    description: "Turn a visual reference into implementation-ready UI requirements.",
    category: "ui-ux-design",
    audience: "Designers & frontend engineers",
    supportedModels: ["anthropic"],
    preview:
      "Act as a senior product designer. Describe the screenshot's layout, components, states, and spacing precisely enough for an engineer to implement it without seeing the image.",
    seedObjective: "Turn this screenshot into clear UI requirements for implementation.",
    seedNotes:
      "Screenshot attached. Describe layout, components, spacing, and states (default, hover, empty, loading) in writing since no vision provider is configured.",
    detail: "detailed",
  },
  {
    id: "mom-to-tasks",
    tier: "pro",
    title: "Convert MoM into development tasks",
    description: "Turn meeting minutes into a concrete, assignable task list.",
    category: "application-development",
    audience: "Engineering managers",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as an engineering lead. Read these meeting minutes and produce a prioritized task list, each task scoped to a single PR, with owners left as [unassigned].",
    seedObjective: "Turn these meeting minutes into a development task list.",
    seedNotes:
      "Meeting minutes: discussed the new onboarding flow, decided to cut the optional survey step, agreed to ship behind a feature flag.",
    detail: "standard",
  },
  {
    id: "idea-to-business-plan",
    tier: "pro",
    title: "Turn a rough idea into a business plan",
    description: "Structure an early idea into a one-page business plan.",
    category: "research-analysis",
    audience: "Founders",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a startup advisor. Structure this idea into a one-page plan: problem, target customer, solution, business model, competition, and key risks.",
    seedObjective: "Turn this rough idea into a structured one-page business plan.",
    seedNotes:
      "Idea: a tool that helps [audience] do [job to be done] faster than today's manual process.",
    detail: "detailed",
  },
  {
    id: "debug-application",
    tier: "pro",
    title: "Debug an application",
    description: "Diagnose and fix a real bug with a reproducible failure.",
    category: "debugging-testing",
    audience: "Developers",
    supportedModels: ["anthropic"],
    preview:
      "Act as a senior engineer debugging a real issue. Reproduce the bug, find the root cause, fix it at the narrowest responsible layer, and add a test that proves it.",
    seedObjective: "Find and fix this bug.",
    seedNotes:
      "Bug: [describe the failure]. Expected: [expected behavior]. Actual: [actual behavior]. Steps to reproduce: [steps].",
    detail: "standard",
  },
  {
    id: "testing-strategy",
    tier: "pro",
    title: "Generate a testing strategy",
    description: "Design a test plan appropriate to the feature's risk profile.",
    category: "debugging-testing",
    audience: "Engineers & QA",
    supportedModels: ["anthropic"],
    preview:
      "Act as a senior engineer. Propose a testing strategy covering unit, integration, and edge-case coverage for [feature], prioritized by risk.",
    seedObjective: "Design a testing strategy for this feature.",
    seedNotes:
      "Feature: [describe feature]. Highest risk area: [area]. Existing test framework: [framework].",
    detail: "detailed",
  },
  {
    id: "research-market",
    tier: "free",
    title: "Research a market",
    description: "Scope a market research task with clear questions and evidence requirements.",
    category: "research-analysis",
    audience: "Founders & product teams",
    supportedModels: ["anthropic", "openai"],
    preview:
      "Act as a research analyst. Research [market], answering: market size, key players, pricing norms, and the clearest gap for a new entrant.",
    seedObjective: "Research this market before we commit to building.",
    seedNotes:
      "Market: [describe market]. Key questions: size, main competitors, pricing, and an underserved segment.",
    detail: "comprehensive",
  },
  {
    id: "refactor-codebase",
    tier: "pro",
    title: "Refactor an existing codebase",
    description: "Plan and execute a behavior-preserving refactor.",
    category: "application-development",
    audience: "Developers",
    supportedModels: ["anthropic"],
    preview:
      "Act as a senior engineer. Refactor [area of the codebase] without changing behavior. Inspect existing tests first, and add coverage before refactoring anything untested.",
    seedObjective: "Refactor this part of the codebase without changing behavior.",
    seedNotes:
      "Target area: [module/path]. Must not change observable behavior. Prefer small, reviewable commits.",
    detail: "detailed",
  },
];

export function getTemplate(id: string): PromptTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
