import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { PricingSection } from "@/components/marketing/pricing-section";
import { Faq } from "@/components/marketing/faq";

export const metadata: Metadata = {
  title: "Pricing — SignalPrompt",
  description: "Proposed SignalPrompt plans. Every feature is free today with a signed-in account.",
};

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 pt-16">
          <h1 className="font-heading text-4xl text-foreground sm:text-5xl">Pricing</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Simple plans that grow with how much you generate. Nothing here is billed yet.
          </p>
        </div>
        <PricingSection withHeading={false} />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
