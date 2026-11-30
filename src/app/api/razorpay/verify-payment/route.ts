import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isRazorpayConfigured, verifyPaymentSignature } from "@/lib/razorpay";
import { isPaidPlanId } from "@/lib/plans";
import { paidPlanExpiry } from "@/lib/usage";

export interface VerifyPaymentResult {
  verified: boolean;
  error: string | null;
}

export async function POST(request: Request): Promise<NextResponse<VerifyPaymentResult>> {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { verified: false, error: "Payments aren't configured in this deployment yet." },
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
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = (body ?? {}) as Record<string, unknown>;
  if (
    typeof razorpay_order_id !== "string" ||
    typeof razorpay_payment_id !== "string" ||
    typeof razorpay_signature !== "string" ||
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    return NextResponse.json({ verified: false, error: "Missing payment fields." }, { status: 400 });
  }

  const signatureMatches = verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
  if (!signatureMatches) {
    await supabase
      .from("payments")
      .update({ status: "failed", razorpay_payment_id })
      .eq("razorpay_order_id", razorpay_order_id)
      .eq("user_id", user.id);
    return NextResponse.json({ verified: false, error: "Payment signature did not match." }, { status: 400 });
  }

  const { data: updated, error: updateError } = await supabase
    .from("payments")
    .update({ status: "paid", razorpay_payment_id, verified_at: new Date().toISOString() })
    .eq("razorpay_order_id", razorpay_order_id)
    .eq("user_id", user.id)
    .select("plan_id")
    .maybeSingle();
  if (updateError) {
    return NextResponse.json({ verified: false, error: "Payment verified but could not be recorded." }, { status: 500 });
  }

  if (updated?.plan_id && isPaidPlanId(updated.plan_id)) {
    const expiresAt = paidPlanExpiry();
    await supabase.from("user_plans").upsert(
      { user_id: user.id, plan_id: updated.plan_id, started_at: new Date().toISOString(), expires_at: expiresAt.toISOString() },
      { onConflict: "user_id" }
    );
  }

  return NextResponse.json({ verified: true, error: null });
}
