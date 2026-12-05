import type { Metadata } from "next";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { PricingSection } from "@/components/marketing/pricing-section";
import { Faq } from "@/components/marketing/faq";
import { PLANS } from "@/lib/plans";

const DESCRIPTION = `A 17-day free trial, then Pro (₹${PLANS.pro.priceRupees}/mo or ₹${PLANS.pro.priceRupeesAnnual}/yr) or Ultimate (₹${PLANS.ultimate.priceRupees}/mo or ₹${PLANS.ultimate.priceRupeesAnnual}/yr) for more AI generations.`;

export const metadata: Metadata = {
  title: "Pricing — SignalPrompt",
  description: DESCRIPTION,
  alternates: { canonical: "/pricing" },
  openGraph: { title: "Pricing — SignalPrompt", description: DESCRIPTION, url: "/pricing", type: "website" },
  twitter: { card: "summary_large_image", title: "Pricing — SignalPrompt", description: DESCRIPTION },
};

const OFFER_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: "SignalPrompt",
  description: "AI prompt-generation SaaS",
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "INR", url: "https://signal-prompt.vercel.app/pricing" },
    { "@type": "Offer", name: "Pro", price: String(PLANS.pro.priceRupees), priceCurrency: "INR", url: "https://signal-prompt.vercel.app/pricing" },
    { "@type": "Offer", name: "Pro Annual", price: String(PLANS.pro.priceRupeesAnnual), priceCurrency: "INR", url: "https://signal-prompt.vercel.app/pricing" },
    { "@type": "Offer", name: "Ultimate", price: String(PLANS.ultimate.priceRupees), priceCurrency: "INR", url: "https://signal-prompt.vercel.app/pricing" },
    { "@type": "Offer", name: "Ultimate Annual", price: String(PLANS.ultimate.priceRupeesAnnual), priceCurrency: "INR", url: "https://signal-prompt.vercel.app/pricing" },
  ],
};

export default function PricingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(OFFER_SCHEMA) }} />
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-6xl px-5 pt-16">
          <h1 className="font-heading text-4xl text-foreground sm:text-5xl">Pricing</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Simple plans that grow with how much you generate.
          </p>
        </div>
        <PricingSection withHeading={false} />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
