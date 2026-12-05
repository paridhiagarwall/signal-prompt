import { NextResponse } from "next/server";
import { createServiceClient, isServiceConfigured } from "@/lib/supabase/service";
import { isRazorpayWebhookConfigured, verifyWebhookSignature } from "@/lib/razorpay";
import { finalizePaidOrder, markOrderFailed } from "@/lib/usage";

/**
 * Server-to-server Razorpay webhook — the source of truth for plan
 * activation (see finalizePaidOrder()'s doc comment). The client-triggered
 * /api/razorpay/verify-payment route is a fast-path UX optimization on top
 * of this, not a replacement for it: this endpoint is what still activates
 * a plan if the browser closes, the network drops, or the tab crashes after
 * Razorpay actually captures the payment but before the client's own call
 * completes.
 *
 * Requires RAZORPAY_WEBHOOK_SECRET (from registering this URL in the
 * Razorpay Dashboard → Settings → Webhooks, events: payment.captured,
 * payment.failed) and SUPABASE_SECRET_KEY (no signed-in session exists
 * here, so RLS can't scope the write the way every other route in this app
 * relies on — see src/lib/supabase/service.ts). Returns 500 until both are
 * set; inert and safe in the meantime, exactly like isRazorpayConfigured()
 * elsewhere in this app.
 */

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
      };
    };
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isRazorpayWebhookConfigured() || !isServiceConfigured()) {
    return NextResponse.json({ error: "Webhook is not configured in this deployment yet." }, { status: 500 });
  }

  // Must verify against the exact raw bytes — read as text, not request.json(),
  // which would already have re-serialized (and potentially reordered) the body.
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!signature || !verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: RazorpayWebhookPayload;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const payment = event.payload?.payment?.entity;
  const orderId = payment?.order_id;
  const paymentId = payment?.id;

  // Service client — bypasses RLS, scoped by Razorpay's verified signature
  // above rather than a user session. Never reused outside this route.
  const supabase = createServiceClient();

  if (event.event === "payment.captured") {
    if (!orderId || !paymentId) {
      return NextResponse.json({ error: "Missing order/payment id." }, { status: 400 });
    }
    const result = await finalizePaidOrder(supabase, { razorpayOrderId: orderId, razorpayPaymentId: paymentId });
    if (!result.ok) {
      // No matching payments row (e.g. the ad-hoc test charge, or a stale
      // event) — acknowledge anyway so Razorpay doesn't keep retrying a
      // delivery this deployment can never act on.
      return NextResponse.json({ received: true, matched: false });
    }
    return NextResponse.json({ received: true, matched: true, alreadyProcessed: result.alreadyProcessed });
  }

  if (event.event === "payment.failed") {
    if (orderId) {
      await markOrderFailed(supabase, { razorpayOrderId: orderId, razorpayPaymentId: paymentId });
    }
    return NextResponse.json({ received: true });
  }

  // Any other event type this webhook isn't subscribed to in the Dashboard
  // shouldn't arrive here, but acknowledge rather than error if it does.
  return NextResponse.json({ received: true, ignored: event.event });
}
