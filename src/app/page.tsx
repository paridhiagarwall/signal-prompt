import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { SupportedInputs } from "@/components/marketing/supported-inputs";
import { TargetModels } from "@/components/marketing/target-models";
import { ExampleTransformations } from "@/components/marketing/example-transformations";
import { Features } from "@/components/marketing/features";
import { TemplateTeaser } from "@/components/marketing/template-teaser";
import { PricingSection } from "@/components/marketing/pricing-section";
import { Faq } from "@/components/marketing/faq";
import { ClosingCta } from "@/components/marketing/closing-cta";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const SOFTWARE_APPLICATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "SignalPrompt",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Transform voice notes, screenshots, meeting transcripts, and rough ideas into precise instructions for the AI tools you use.",
  offers: {
    "@type": "AggregateOffer",
    priceCurrency: "INR",
    lowPrice: "0",
    highPrice: "499",
    offerCount: "3",
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SOFTWARE_APPLICATION_SCHEMA) }}
      />
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <SupportedInputs />
        <TargetModels />
        <ExampleTransformations />
        <Features />
        <TemplateTeaser />
        <PricingSection />
        <Reveal>
          <Faq />
        </Reveal>
        <Reveal>
          <ClosingCta />
        </Reveal>
      </main>
      <SiteFooter />
    </>
  );
}
