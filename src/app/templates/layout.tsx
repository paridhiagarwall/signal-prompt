import type { Metadata } from "next";

const TITLE = "Prompt Templates — SignalPrompt";
const DESCRIPTION =
  "Browse ready-made prompt templates for websites, dashboards, PRDs, debugging, and more.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/templates" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/templates", type: "website" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function TemplatesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
