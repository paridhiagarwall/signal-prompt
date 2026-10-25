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

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <Reveal>
          <HowItWorks />
        </Reveal>
        <Reveal>
          <SupportedInputs />
        </Reveal>
        <Reveal>
          <TargetModels />
        </Reveal>
        <Reveal>
          <ExampleTransformations />
        </Reveal>
        <Reveal>
          <Features />
        </Reveal>
        <Reveal>
          <TemplateTeaser />
        </Reveal>
        <Reveal>
          <PricingSection />
        </Reveal>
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
