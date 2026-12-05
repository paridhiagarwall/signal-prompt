import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Left off deliberately: with cacheComponents/partialPrefetching enabled, client-side
  // navigation between top-level routes (e.g. "/" -> "/templates") left the previous
  // page's content mounted alongside the new page's, producing duplicate DOM nodes.
  // Caught by Playwright (tests/e2e/navigation.spec.ts), confirmed by toggling this off.
  cacheComponents: false,
  partialPrefetching: false,
  // playwright.config.ts runs two builds of this same project concurrently (one demo-mode,
  // one with real Supabase config for the auth test suite) — without separate output
  // directories, both `next build` processes would race on writing the same .next/,
  // corrupting it.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    return [{ source: "/settings", destination: "/app/settings", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
