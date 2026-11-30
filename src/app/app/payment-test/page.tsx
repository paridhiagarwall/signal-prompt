"use client";

import { RazorpayCheckoutButton } from "@/components/payments/razorpay-checkout-button";

/**
 * Temporary — verifies the Razorpay Standard Checkout wiring end-to-end with
 * the minimum chargeable amount (₹1 / 100 paise) before real plan prices are
 * decided and wired into /pricing. Remove once plan checkout ships for real.
 */
export default function PaymentTestPage() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-10">
      <h1 className="font-heading text-2xl text-foreground">Payment test</h1>
      <p className="text-sm text-muted-foreground">
        Charges ₹1.00 via Razorpay test mode, then verifies the payment signature server-side.
        No real plan is attached to this yet.
      </p>
      <RazorpayCheckoutButton amount={100} currency="INR" label="Pay ₹1.00 (test)" description="SignalPrompt — test payment" />
    </div>
  );
}
