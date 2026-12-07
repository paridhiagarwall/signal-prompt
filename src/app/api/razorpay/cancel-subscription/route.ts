import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cancelSubscription, isRazorpaySubscriptionsConfigured } from "@/lib/razorpay";
import { confirmSubscriptionCancellation } from "@/lib/usage";

export interface CancelSubscriptionResult {
  cancelled: boolean;
  error: string | null;
}

/** Always cancels the CALLER's own active subscription, looked up
 * server-side via their own user_plans row, never a client-supplied
 * subscription id. Body is optional and has a single flag: `{ immediate:
 * true }` cancels right away instead of at cycle end — used ONLY by
 * plan-billing-section.tsx's plan-switch flow, right before it creates a
 * replacement subscription (switching plans without this would leave BOTH
 * subscriptions renewing in Razorpay, double-charging the user — Razorpay
 * keeps billing on its own schedule regardless of what this app's database
 * says). The user-facing "Cancel subscription" button never sends this flag
 * — cancel-at-cycle-end only, by design (see plan-billing-section.tsx). */
export async function POST(request: Request): Promise<NextResponse<CancelSubscriptionResult>> {
  if (!isRazorpaySubscriptionsConfigured()) {
    return NextResponse.json(
      { cancelled: false, error: "Subscriptions aren't configured in this deployment yet." },
      { status: 500 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ cancelled: false, error: "Sign in to manage your subscription." }, { status: 401 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ cancelled: false, error: "Sign in to manage your subscription." }, { status: 401 });
  }

  const { data: plan } = await supabase
    .from("user_plans")
    .select("razorpay_subscription_id, auto_renews")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan?.auto_renews || !plan.razorpay_subscription_id) {
    return NextResponse.json({ cancelled: false, error: "No active subscription to cancel." }, { status: 400 });
  }

  let immediate = false;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    immediate = body.immediate === true;
  } catch {
    // No body (or invalid JSON) — defaults to cancel-at-cycle-end, the
    // user-facing button's only mode.
  }

  try {
    await cancelSubscription(plan.razorpay_subscription_id, !immediate);
  } catch {
    return NextResponse.json(
      { cancelled: false, error: "Could not cancel the subscription — try again shortly." },
      { status: 500 }
    );
  }

  await confirmSubscriptionCancellation(supabase, plan.razorpay_subscription_id);

  return NextResponse.json({ cancelled: true, error: null });
}
