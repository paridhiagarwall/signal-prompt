import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSubscription, isRazorpaySubscriptionsConfigured } from "@/lib/razorpay";
import { isBillingCycle, isPaidPlanId, isSubscriptionsConfigured, razorpayPlanIdFor, totalCountFor } from "@/lib/plans";

export interface CreateSubscriptionResult {
  subscriptionId: string | null;
  error: string | null;
}

/** Mirrors create-order/route.ts's structure for the Subscriptions flow.
 * No client-supplied amount at all — price lives in the Razorpay Plan
 * object (razorpayPlanIdFor), so there's nothing to tamper with. */
export async function POST(request: Request): Promise<NextResponse<CreateSubscriptionResult>> {
  if (!isRazorpaySubscriptionsConfigured() || !isSubscriptionsConfigured()) {
    return NextResponse.json(
      { subscriptionId: null, error: "Subscriptions aren't configured in this deployment yet." },
      { status: 500 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ subscriptionId: null, error: "Sign in to subscribe." }, { status: 401 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ subscriptionId: null, error: "Sign in to subscribe." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ subscriptionId: null, error: "Invalid request." }, { status: 400 });
  }
  const { planId, billingCycle } = (body ?? {}) as Record<string, unknown>;
  if (typeof planId !== "string" || !isPaidPlanId(planId)) {
    return NextResponse.json({ subscriptionId: null, error: "Unknown plan." }, { status: 400 });
  }
  if (typeof billingCycle !== "string" || !isBillingCycle(billingCycle)) {
    return NextResponse.json({ subscriptionId: null, error: "Unknown billing cycle." }, { status: 400 });
  }

  const razorpayPlanId = razorpayPlanIdFor(planId, billingCycle);
  if (!razorpayPlanId) {
    return NextResponse.json({ subscriptionId: null, error: "This plan/cycle isn't available yet." }, { status: 400 });
  }

  let subscription;
  try {
    subscription = await createSubscription(razorpayPlanId, totalCountFor(billingCycle), { user_id: user.id });
  } catch {
    return NextResponse.json(
      { subscriptionId: null, error: "Could not create the subscription — try again shortly." },
      { status: 500 }
    );
  }

  const { error: insertError } = await supabase.from("subscriptions").insert({
    user_id: user.id,
    razorpay_subscription_id: subscription.subscriptionId,
    razorpay_plan_id: razorpayPlanId,
    plan_id: planId,
    billing_cycle: billingCycle,
    status: "created",
  });
  if (insertError) {
    return NextResponse.json(
      { subscriptionId: null, error: "Could not record the subscription — try again shortly." },
      { status: 500 }
    );
  }

  return NextResponse.json({ subscriptionId: subscription.subscriptionId, error: null });
}
