import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSubscriptionPeriod, isRazorpaySubscriptionsConfigured, verifySubscriptionPaymentSignature } from "@/lib/razorpay";
import { finalizeSubscriptionCharge } from "@/lib/usage";

export interface VerifySubscriptionPaymentResult {
  verified: boolean;
  error: string | null;
}

/** Mirrors verify-payment/route.ts's structure and its relationship to the
 * webhook — this is a client-triggered fast path, not a replacement for
 * subscription.charged (which is what still activates the plan if the
 * browser closes before this call completes). */
export async function POST(request: Request): Promise<NextResponse<VerifySubscriptionPaymentResult>> {
  if (!isRazorpaySubscriptionsConfigured()) {
    return NextResponse.json(
      { verified: false, error: "Subscriptions aren't configured in this deployment yet." },
      { status: 500 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ verified: false, error: "Sign in to verify a payment." }, { status: 401 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ verified: false, error: "Sign in to verify a payment." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ verified: false, error: "Invalid request." }, { status: 400 });
  }
  const { razorpay_subscription_id, razorpay_payment_id, razorpay_signature } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof razorpay_subscription_id !== "string" ||
    typeof razorpay_payment_id !== "string" ||
    typeof razorpay_signature !== "string" ||
    !razorpay_subscription_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return NextResponse.json({ verified: false, error: "Missing payment fields." }, { status: 400 });
  }

  // RLS on `subscriptions` (auth.uid() = user_id) already scopes everything
  // below to this user's own rows — this route runs as their own session,
  // never a service-role client.
  const signatureMatches = verifySubscriptionPaymentSignature(
    razorpay_subscription_id,
    razorpay_payment_id,
    razorpay_signature
  );
  if (!signatureMatches) {
    return NextResponse.json({ verified: false, error: "Payment signature did not match." }, { status: 400 });
  }

  let period;
  try {
    period = await getSubscriptionPeriod(razorpay_subscription_id);
  } catch {
    return NextResponse.json(
      { verified: false, error: "Payment verified but could not be confirmed yet — try refreshing shortly." },
      { status: 500 }
    );
  }

  // Shared with the webhook (src/app/api/razorpay/webhook/route.ts) — the
  // ONE place that records a charged cycle and activates the plan, so a
  // webhook delivery racing this call can never double-extend expires_at.
  const result = await finalizeSubscriptionCharge(supabase, {
    razorpaySubscriptionId: razorpay_subscription_id,
    currentPeriodEnd: period.currentPeriodEnd,
  });
  if (!result.ok) {
    return NextResponse.json({ verified: false, error: "Payment verified but could not be recorded." }, { status: 500 });
  }

  return NextResponse.json({ verified: true, error: null });
}
