import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Breadcrumbs, breadcrumbSchema } from "@/components/marketing/breadcrumbs";
import { AuthAwareCta } from "@/components/marketing/auth-aware-cta";
import { Badge } from "@/components/ui/badge";
import { PROVIDERS, PROVIDER_LABELS, TARGET_ADAPTATIONS, type ProviderId } from "@/lib/prompt-engine";
import { PROVIDER_NOTES } from "@/lib/provider-notes";
import { TEMPLATES } from "@/lib/templates";

function getProvider(id: string) {
  return PROVIDERS.find((p) => p.id === id);
}

export function generateStaticParams() {
  return PROVIDERS.map((p) => ({ provider: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ provider: string }>;
}): Promise<Metadata> {
  const { provider: providerId } = await params;
  const provider = getProvider(providerId);
  if (!provider) return {};

  const title = `SignalPrompt for ${provider.label}`;
  const description = `How SignalPrompt formats prompts for ${provider.label}: ${PROVIDER_NOTES[provider.id]}`;
  return {
    title,
    description,
    alternates: { canonical: `/for/${provider.id}` },
    openGraph: { title, description, url: `/for/${provider.id}`, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ProviderDetailPage({
  params,
}: {
  params: Promise<{ provider: string }>;
}) {
  const { provider: providerId } = await params;
  const provider = getProvider(providerId);
  if (!provider) notFound();

  const adaptation = TARGET_ADAPTATIONS[provider.id as ProviderId];
  const relatedTemplates = TEMPLATES.filter((t) => t.supportedModels.includes(provider.id as ProviderId));

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Providers", href: "/#targets" },
    { label: provider.label, href: `/for/${provider.id}` },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema(breadcrumbItems)) }}
      />
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-5 pt-16 pb-20">
          <Breadcrumbs items={breadcrumbItems} />

          <h1 className="mt-4 font-heading text-4xl text-foreground sm:text-5xl">
            Prompts built for {provider.label}
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">{PROVIDER_NOTES[provider.id]}</p>

          <AuthAwareCta
            signedInHref="/app"
            signedOutHref="/signup?next=%2Fapp"
            label="Open workspace"
            className="mt-6"
          />

          <section className="mt-12">
            <h2 className="font-heading text-2xl text-foreground">How SignalPrompt adapts for {provider.label}</h2>
            <div className="mt-4 space-y-3 rounded-lg border border-border bg-stone/40 p-4">
              <p className="text-sm leading-relaxed text-foreground">{adaptation.framingNote}</p>
              <p className="text-sm leading-relaxed text-foreground">{adaptation.closingNote}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Output: {adaptation.outputFormatHint}.
              </p>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              SignalPrompt is not affiliated with {provider.label}.
            </p>
          </section>

          {relatedTemplates.length > 0 && (
            <section className="mt-10">
              <h2 className="font-heading text-2xl text-foreground">
                Templates that work well with {provider.label}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {relatedTemplates.map((t) => (
                  <Badge key={t.id} variant="outline" asChild>
                    <Link href={`/templates/${t.id}`}>{t.title}</Link>
                  </Badge>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
