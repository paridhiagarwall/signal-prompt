import { PLANS, TRIAL_DAYS } from "@/lib/plans";

const FAQS = [
  {
    q: "Do I need an account to try it?",
    a: "Yes. The workspace, templates, and settings all need a free account. Sessions expire after an hour, so you'll sometimes need to sign back in.",
  },
  {
    q: "How much does it cost?",
    a: `Every new account starts on a ${TRIAL_DAYS}-day free trial — ${PLANS.free.limit} AI generations a day, no card needed. After that (or sooner, if you want more), Pro is ₹${PLANS.pro.priceRupees}/month (or ₹${PLANS.pro.priceRupeesAnnual}/year) for ${PLANS.pro.limit} generations, and Ultimate is ₹${PLANS.ultimate.priceRupees}/month (or ₹${PLANS.ultimate.priceRupeesAnnual}/year) for ${PLANS.ultimate.limit}. Switching plans is a one-time payment, not a recurring subscription yet — you pay again once your window lapses.`,
  },
  {
    q: "What happens once I use up my trial or plan?",
    a: "Generation stops there — SignalPrompt doesn't quietly swap in a fake response. You'll see exactly why, with a one-tap link to upgrade, and anything you already generated stays visible and editable.",
  },
  {
    q: "Does SignalPrompt actually call Claude, ChatGPT, or other models?",
    a: "Yes, by default — real generations run through a shared AI key, rationed by your plan. You can also bring your own API key for any of 9 providers in Settings, which isn't rationed and costs SignalPrompt nothing. If no provider is configured at all, SignalPrompt runs in demo mode instead — it builds a structured prompt on its own and never pretends it called a real model.",
  },
  {
    q: "Can it transcribe my voice notes or read my screenshots automatically?",
    a: "Only if a transcription or vision provider is set up. If not, you can paste the transcript or describe the screenshot yourself — SignalPrompt tells you which step you did manually.",
  },
  {
    q: "Is my saved prompt library synced across devices?",
    a: "Yes. Saved prompts, versions, and templates are tied to your account, so they follow you across devices.",
  },
  {
    q: "Is SignalPrompt affiliated with Anthropic, OpenAI, or Meta?",
    a: "No. SignalPrompt shapes prompts to match how these models usually expect instructions, but it has no official partnership with any of them.",
  },
];

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.a },
  })),
};

export function Faq() {
  return (
    <section id="faq" className="border-b border-border bg-stone/40 py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA) }} />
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
