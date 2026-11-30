import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createOrder, isRazorpayConfigured } from "@/lib/razorpay";
import { isPaidPlanId, PLANS, rupeesToPaise } from "@/lib/plans";

export interface CreateOrderResult {
  orderId: string | null;
  amount: number | null;
  currency: string | null;
  error: string | null;
}

export async function POST(request: Request): Promise<NextResponse<CreateOrderResult>> {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Payments aren't configured in this deployment yet." },
      { status: 500 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Sign in to make a payment." },
      { status: 401 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Sign in to make a payment." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Invalid request." },
      { status: 400 }
    );
  }
  const { amount, currency, receipt, planId } = (body ?? {}) as Record<string, unknown>;
  if (typeof receipt !== "string" || !receipt.trim()) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "receipt is required." },
      { status: 400 }
    );
  }
  if (planId !== undefined && (typeof planId !== "string" || !isPaidPlanId(planId))) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Unknown plan." },
      { status: 400 }
    );
  }

  // For a known plan, the price is derived server-side from PLANS — never
  // trusted from the client — so a tampered `amount` can't buy a plan cheap.
  let resolvedAmount: number;
  let resolvedCurrency: string;
  if (planId) {
    resolvedAmount = rupeesToPaise(PLANS[planId].priceRupees);
    resolvedCurrency = "INR";
  } else {
    if (!Number.isInteger(amount) || (amount as number) < 100) {
      return NextResponse.json(
        { orderId: null, amount: null, currency: null, error: "amount must be an integer >= 100 (paise)." },
        { status: 400 }
      );
    }
    resolvedAmount = amount as number;
    resolvedCurrency = typeof currency === "string" && currency.trim() ? currency : "INR";
  }

  let order;
  try {
    order = await createOrder(resolvedAmount, resolvedCurrency, receipt);
  } catch {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Could not create the order — try again shortly." },
      { status: 500 }
    );
  }

  const { error: insertError } = await supabase.from("payments").insert({
    user_id: user.id,
    razorpay_order_id: order.orderId,
    amount: order.amount,
    currency: order.currency,
    receipt,
    status: "created",
    plan_id: (planId as string | undefined) ?? null,
  });
  if (insertError) {
    return NextResponse.json(
      { orderId: null, amount: null, currency: null, error: "Could not record the order — try again shortly." },
      { status: 500 }
    );
  }

  return NextResponse.json({ orderId: order.orderId, amount: order.amount, currency: order.currency, error: null });
}
