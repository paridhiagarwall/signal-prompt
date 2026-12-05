import type { MetadataRoute } from "next";
import { TEMPLATES } from "@/lib/templates";
import { PROVIDERS } from "@/lib/prompt-engine";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://signal-prompt.vercel.app";
  return [
    { url: base, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/pricing`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/templates`, changeFrequency: "weekly", priority: 0.8 },
    ...TEMPLATES.map((t) => ({
      url: `${base}/templates/${t.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...PROVIDERS.map((p) => ({
      url: `${base}/for/${p.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
