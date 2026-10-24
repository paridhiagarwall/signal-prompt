import { describe, expect, it } from "vitest";
import { TEMPLATES, getTemplate } from "./templates";

describe("templates", () => {
  it("has exactly the twelve required templates with unique ids", () => {
    expect(TEMPLATES).toHaveLength(12);
    const ids = new Set(TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(TEMPLATES.length);
  });

  it("gives every template non-generic, distinct preview content", () => {
    const previews = new Set(TEMPLATES.map((t) => t.preview));
    expect(previews.size).toBe(TEMPLATES.length);
    for (const template of TEMPLATES) {
      expect(template.preview.length).toBeGreaterThan(20);
      expect(template.supportedModels.length).toBeGreaterThan(0);
    }
  });

  it("looks templates up by id", () => {
    expect(getTemplate("saas-website")?.title).toBe("Build a SaaS website");
    expect(getTemplate("not-a-real-id")).toBeUndefined();
  });
});
