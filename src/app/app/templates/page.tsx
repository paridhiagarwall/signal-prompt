"use client";

import { TemplatesBrowser } from "@/components/templates/templates-browser";

export default function AppTemplatesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 2xl:max-w-[90rem]">
      <h1 className="font-heading text-3xl text-foreground">Templates</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        Ready-made starting points. Pick one and SignalPrompt pre-fills the
        workspace with editable instructions.
      </p>

      <div className="mt-8">
        <TemplatesBrowser getTemplateHref={(templateId) => `/app?template=${templateId}`} />
      </div>
    </div>
  );
}
