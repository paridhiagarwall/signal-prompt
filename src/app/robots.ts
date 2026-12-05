import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app/", "/api/", "/invite/"] },
    sitemap: "https://signal-prompt.vercel.app/sitemap.xml",
  };
}
