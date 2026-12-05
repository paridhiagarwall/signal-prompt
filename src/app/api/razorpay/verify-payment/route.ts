import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isRazorpayConfigured, verifyPaymentSignature } from "@/lib/razorpay";
import { finalizePaidOrder, markOrderFailed } from "@/lib/usage";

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

  // RLS on `payments` (auth.uid() = user_id) already scopes everything below
  // to this user's own rows — this route runs as their own session, never a
  // service-role client, so there's no separate ownership check to add.
  const signatureMatches = verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
  if (!signatureMatches) {
    await markOrderFailed(supabase, { razorpayOrderId: razorpay_order_id, razorpayPaymentId: razorpay_payment_id });
    return NextResponse.json({ verified: false, error: "Payment signature did not match." }, { status: 400 });
  }

  // Shared with the webhook (src/app/api/razorpay/webhook/route.ts) — the
  // ONE place that marks an order paid and activates its plan, so a webhook
  // delivery racing this call can never double-extend plan_expires_at.
  const result = await finalizePaidOrder(supabase, {
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });
  if (!result.ok) {
    return NextResponse.json({ verified: false, error: "Payment verified but could not be recorded." }, { status: 500 });
  }

  return NextResponse.json({ verified: true, error: null });
}
