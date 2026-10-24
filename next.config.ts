import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Left off deliberately: with cacheComponents/partialPrefetching enabled, client-side
  // navigation between top-level routes (e.g. "/" -> "/templates") left the previous
  // page's content mounted alongside the new page's, producing duplicate DOM nodes.
  // Caught by Playwright (tests/e2e/navigation.spec.ts), confirmed by toggling this off.
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
