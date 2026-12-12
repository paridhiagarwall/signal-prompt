import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Lock } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Breadcrumbs, breadcrumbSchema } from "@/components/marketing/breadcrumbs";
import { AuthAwareCta } from "@/components/marketing/auth-aware-cta";
import { Badge } from "@/components/ui/badge";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { PROMPT_CATEGORY_LABELS, PROVIDER_LABELS } from "@/lib/prompt-engine";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ slug: t.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) return {};

  const title = `${template.title} — SignalPrompt Templates`;
  return {
    title,
    description: template.description,
    alternates: { canonical: `/templates/${template.id}` },
    openGraph: { title, description: template.description, url: `/templates/${template.id}`, type: "website" },
    twitter: { card: "summary_large_image", title, description: template.description },
  };
}

const HOW_IT_WORKS = [
  "Sign in (or start your free trial) and click \"Use this template\" below.",
  "Your workspace opens pre-filled with this template's objective and notes — edit anything.",
  "Pick which AI model you're generating the prompt for.",
  "Generate — SignalPrompt produces the full, structured prompt ready to paste into that model.",
];

export default async function TemplateDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) notFound();

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Templates", href: "/templates" },
    { label: template.title, href: `/templates/${template.id}` },
  ];

  const howToSchema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `How to use the "${template.title}" template`,
    description: template.description,
    step: HOW_IT_WORKS.map((text, i) => ({
      "@type": "HowToStep",
      name: `Step ${i + 1}`,
      text,
    })),
  };

  const workspaceHref = `/app?template=${template.id}`;
  const signupHref = `/signup?next=${encodeURIComponent(workspaceHref)}`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema(breadcrumbItems)) }}
      />
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-5 pt-16">
          <Breadcrumbs items={breadcrumbItems} />

          <div className="mt-4 flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">
              {PROMPT_CATEGORY_LABELS[template.category]}
            </Badge>
            {template.tier === "pro" && (
              <Badge className="gap-1 bg-accent text-[10px] text-accent-foreground">
                <Lock className="h-2.5 w-2.5" />
                Pro
              </Badge>
            )}
          </div>

          <h1 className="mt-3 font-heading text-4xl text-foreground sm:text-5xl">{template.title}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{template.description}</p>

          <AuthAwareCta
            signedInHref={workspaceHref}
            signedOutHref={signupHref}
            label="Use this template"
            className="mt-6"
            requiresPro={template.tier === "pro"}
          />

          <section className="mt-12">
            <h2 className="font-heading text-2xl text-foreground">How it works</h2>
            <ol className="mt-4 space-y-3">
              {HOW_IT_WORKS.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm text-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-10">
            <h2 className="font-heading text-2xl text-foreground">Example input</h2>
            <div className="mt-4 space-y-3 rounded-lg border border-border bg-stone/40 p-4">
              <p className="text-sm font-medium text-foreground">Objective</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{template.seedObjective}</p>
              <p className="mt-3 text-sm font-medium text-foreground">Notes</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{template.seedNotes}</p>
            </div>
          </section>

          <section className="mt-10 pb-20">
            <h2 className="font-heading text-2xl text-foreground">Example output</h2>
            <p className="mt-3 rounded-lg bg-stone/60 p-4 font-mono text-[13px] leading-relaxed text-muted-foreground">
              {template.preview}
            </p>
          </section>

          <section className="pb-20">
            <h2 className="font-heading text-lg text-foreground">Works well with</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {template.supportedModels.map((providerId) => (
                <Badge key={providerId} variant="outline" asChild>
                  <Link href={`/for/${providerId}`}>{PROVIDER_LABELS[providerId]}</Link>
                </Badge>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
