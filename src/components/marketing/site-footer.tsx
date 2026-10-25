"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { BRAND_TAGLINE } from "@/lib/brand";
import { useAuth } from "@/components/auth/auth-provider";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Features" },
      { href: "/templates", label: "Templates" },
      { href: "/pricing", label: "Pricing" },
      { href: "/app", label: "Open workspace" },
    ],
  },
  {
    title: "Targets",
    links: [
      { href: "/#targets", label: "Claude" },
      { href: "/#targets", label: "Claude Code" },
      { href: "/#targets", label: "ChatGPT" },
      { href: "/#targets", label: "Llama & Ollama" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/#faq", label: "FAQ" },
      { href: "/app/settings", label: "Settings" },
    ],
  },
];

export function SiteFooter() {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  // A signed-in visitor is using the app, not browsing marketing — the
  // footer's nav/legal content doesn't apply to them anymore.
  if (signedIn) return null;

  return (
    <footer className="border-t border-border bg-stone/60">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="max-w-xs">
            <Logo />
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {BRAND_TAGLINE}
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-foreground">{col.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 SignalPrompt. Not affiliated with Anthropic, OpenAI, or Meta.</p>
          <p>Model availability and direct execution are separate from prompt generation.</p>
        </div>
      </div>
    </footer>
  );
}
