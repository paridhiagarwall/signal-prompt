"use client";

import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { TemplatesBrowser } from "@/components/templates/templates-browser";
import { useAuth } from "@/components/auth/auth-provider";

export default function TemplatesPage() {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);

  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 pt-16">
          <h1 className="font-heading text-4xl text-foreground sm:text-5xl">Templates</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Ready-made starting points. Pick one and SignalPrompt pre-fills the
            workspace with editable instructions.
          </p>
        </div>

        <div className="mx-auto max-w-6xl px-5 pt-8">
          <TemplatesBrowser
            getTemplateHref={(templateId) =>
              signedIn
                ? `/app?template=${templateId}`
                : `/signup?next=${encodeURIComponent(`/app?template=${templateId}`)}`
            }
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
