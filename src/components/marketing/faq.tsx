const FAQS = [
  {
    q: "Do I need an account to try it?",
    a: "Yes. Every feature, including the workspace, templates, and settings, requires a free, signed-in account. Sessions time out automatically after an hour, so you'll need to sign back in.",
  },
  {
    q: "Does SignalPrompt actually call Claude, ChatGPT, or other models?",
    a: "Only when a provider is configured on the server. Without one, SignalPrompt runs in demo mode: it builds a structured prompt deterministically and never claims a model call happened.",
  },
  {
    q: "Can it transcribe my voice notes or read my screenshots automatically?",
    a: "That requires a configured transcription or vision provider. Without one, you can paste a transcript or describe the screenshot yourself, and SignalPrompt tells you which step was manual.",
  },
  {
    q: "Is my saved prompt library synced across devices?",
    a: "Yes. Since every account is signed in, saved prompts, versions, and templates sync to your account and follow you across devices.",
  },
  {
    q: "Is SignalPrompt affiliated with Anthropic, OpenAI, or Meta?",
    a: "No. SignalPrompt adapts prompts for these models' typical conventions but has no official partnership with any of them.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-b border-border bg-stone/40 py-20">
      <div className="mx-auto max-w-3xl px-5 lg:max-w-4xl 2xl:max-w-5xl">
        <h2 className="font-heading text-3xl text-foreground sm:text-4xl">
          Frequently asked questions
        </h2>

        <div className="mt-8 divide-y divide-border rounded-xl border border-border bg-card">
          {FAQS.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-foreground marker:content-none">
                {item.q}
                <span className="shrink-0 text-muted-foreground transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
