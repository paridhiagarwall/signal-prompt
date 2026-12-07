"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CreateOrderResult } from "@/app/api/razorpay/create-order/route";
import type { VerifyPaymentResult } from "@/app/api/razorpay/verify-payment/route";
import type { CreateSubscriptionResult } from "@/app/api/razorpay/create-subscription/route";
import type { VerifySubscriptionPaymentResult } from "@/app/api/razorpay/verify-subscription-payment/route";

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpaySubscriptionCheckoutResponse {
  razorpay_subscription_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureEvent {
  error: { description?: string };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", handler: (response: RazorpayFailureEvent) => void) => void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description?: string;
  handler: (response: RazorpayCheckoutResponse) => void;
  modal?: { ondismiss?: () => void };
  theme?: { color?: string };
}

interface RazorpaySubscriptionOptions {
  key: string;
  subscription_id: string;
  name: string;
  description?: string;
  handler: (response: RazorpaySubscriptionCheckoutResponse) => void;
  modal?: { ondismiss?: () => void };
  theme?: { color?: string };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions | RazorpaySubscriptionOptions) => RazorpayInstance;
  }
}

export function RazorpayCheckoutButton({
  mode = "order",
  amount,
  currency = "INR",
  planId,
  billingCycle,
  label,
  description,
  onPaid,
  className,
}: {
  /** "order" (default) = one-time Razorpay Order, unchanged legacy flow. "subscription" = auto-renewing Razorpay Subscription — requires planId. */
  mode?: "order" | "subscription";
  /** Smallest currency unit — paise for INR. Ignored entirely in "subscription" mode (price lives in the Razorpay Plan object) and server-side whenever planId is set in "order" mode. */
  amount?: number;
  currency?: string;
  /** "pro" | "ultimate" — activates that plan on verified payment. Required for "subscription" mode; omit in "order" mode for a one-off charge not tied to a plan. */
  planId?: "pro" | "ultimate";
  /** Defaults to "monthly" server-side when omitted. */
  billingCycle?: "monthly" | "annual";
  label: string;
  description?: string;
  onPaid?: () => void;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    // next/script's onLoad only fires once globally per src — if this
    // component remounts after the checkout.js <script> tag is already in
    // the DOM (e.g. after the mid-cycle-switch confirm dialog swaps this
    // button back in), that onLoad below never fires again. Checking for
    // window.Razorpay directly on mount covers that case.
    if (window.Razorpay) setScriptReady(true);
  }, []);

  async function handleOrderCheckout() {
    const res = await fetch("/api/razorpay/create-order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount, currency, planId, billingCycle, receipt: `sp_${Date.now()}` }),
    });
    const order: CreateOrderResult = await res.json();
    if (!res.ok || order.error || !order.orderId) {
      toast.error(order.error ?? "Could not start checkout.");
      setLoading(false);
      return;
    }

    const options: RazorpayOptions = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
      amount: order.amount ?? amount ?? 0,
      currency: order.currency ?? currency,
      order_id: order.orderId,
      name: "SignalPrompt",
      description,
      theme: { color: "#6366f1" },
      modal: {
        ondismiss: () => setLoading(false),
      },
      handler: async (response) => {
        try {
          const verifyRes = await fetch("/api/razorpay/verify-payment", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(response),
          });
          const result: VerifyPaymentResult = await verifyRes.json();
          if (!verifyRes.ok || !result.verified) {
            toast.error(result.error ?? "Payment could not be verified.");
            return;
          }
          toast.success("Payment successful.");
          setPaid(true);
          onPaid?.();
        } catch {
          toast.error("Payment could not be verified — contact support if you were charged.");
        } finally {
          setLoading(false);
        }
      },
    };
    const razorpay = new window.Razorpay!(options);
    razorpay.on("payment.failed", (response) => {
      toast.error(response.error.description ?? "Payment failed.");
      setLoading(false);
    });
    razorpay.open();
  }

  async function handleSubscriptionCheckout() {
    if (!planId) {
      toast.error("No plan selected.");
      setLoading(false);
      return;
    }
    const res = await fetch("/api/razorpay/create-subscription", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ planId, billingCycle: billingCycle ?? "monthly" }),
    });
    const subscription: CreateSubscriptionResult = await res.json();
    if (!res.ok || subscription.error || !subscription.subscriptionId) {
      toast.error(subscription.error ?? "Could not start checkout.");
      setLoading(false);
      return;
    }

    const options: RazorpaySubscriptionOptions = {
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
      subscription_id: subscription.subscriptionId,
      name: "SignalPrompt",
      description,
      theme: { color: "#6366f1" },
      modal: {
        ondismiss: () => setLoading(false),
      },
      handler: async (response) => {
        try {
          const verifyRes = await fetch("/api/razorpay/verify-subscription-payment", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(response),
          });
          const result: VerifySubscriptionPaymentResult = await verifyRes.json();
          if (!verifyRes.ok || !result.verified) {
            toast.error(result.error ?? "Payment could not be verified.");
            return;
          }
          toast.success("Subscription active.");
          setPaid(true);
          onPaid?.();
        } catch {
          toast.error("Payment could not be verified — contact support if you were charged.");
        } finally {
          setLoading(false);
        }
      },
    };
    const razorpay = new window.Razorpay!(options);
    razorpay.on("payment.failed", (response) => {
      toast.error(response.error.description ?? "Payment failed.");
      setLoading(false);
    });
    razorpay.open();
  }

  async function handleClick() {
    if (!window.Razorpay) {
      toast.error("Payment widget hasn't loaded yet — try again in a moment.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "subscription") {
        await handleSubscriptionCheckout();
      } else {
        await handleOrderCheckout();
      }
    } catch {
      toast.error("Could not start checkout — check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        onLoad={() => setScriptReady(true)}
        onError={() => toast.error("Could not load the payment widget.")}
      />
      <Button
        type="button"
        variant={paid ? "secondary" : "default"}
        className={className}
        disabled={paid || loading || !scriptReady}
        onClick={handleClick}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {paid ? "Payment received successfully" : label}
      </Button>
    </>
  );
}
