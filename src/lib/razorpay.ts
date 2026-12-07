/**
 * Server-only. KEY_SECRET never leaves this module — route handlers call
 * createOrder()/verifyPaymentSignature(), never the Razorpay SDK directly.
 */
import Razorpay from "razorpay";
import { createHmac, timingSafeEqual } from "crypto";

const MIN_AMOUNT_PAISE = 100;

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getClient(): Razorpay {
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) {
    throw new Error("Razorpay is not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).");
  }
  return new Razorpay({ key_id, key_secret });
}

export interface CreateOrderResult {
  orderId: string;
  amount: number;
  currency: string;
}

/** amount is in the smallest currency unit (paise for INR). */
export async function createOrder(amount: number, currency: string, receipt: string): Promise<CreateOrderResult> {
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT_PAISE) {
    throw new RangeError(`amount must be an integer >= ${MIN_AMOUNT_PAISE} (paise).`);
  }
  const order = await getClient().orders.create({ amount, currency, receipt });
  return { orderId: order.id, amount: Number(order.amount), currency: order.currency };
}

/** HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET), constant-time compared. */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new Error("Razorpay is not configured (RAZORPAY_KEY_SECRET missing).");

  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(signature, "hex");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export interface CreateSubscriptionResult {
  subscriptionId: string;
}

/** Same key pair as isRazorpayConfigured() — checked separately because
 * subscription routes also need the 4 Plan IDs (see isSubscriptionsConfigured()
 * in plans.ts), which can lag behind the key pair during rollout. */
export function isRazorpaySubscriptionsConfigured(): boolean {
  return isRazorpayConfigured();
}

/** Creates a Razorpay subscription against a Plan object already created in
 * the Dashboard (see razorpayPlanIdFor() in plans.ts — this module never
 * derives pricing itself, same as createOrder() above). totalCount is the
 * number of billing cycles Razorpay will charge before stopping on its own
 * (see totalCountFor() in plans.ts for why this is a large-but-finite
 * number, not a literal "forever" — Razorpay has no such option). */
export async function createSubscription(
  razorpayPlanId: string,
  totalCount: number,
  notes?: Record<string, string>
): Promise<CreateSubscriptionResult> {
  const subscription = await getClient().subscriptions.create({
    plan_id: razorpayPlanId,
    total_count: totalCount,
    customer_notify: 1,
    notes,
  });
  return { subscriptionId: subscription.id };
}

export interface SubscriptionPeriod {
  currentPeriodEnd: Date;
}

/** Fetches a subscription's current_end directly from Razorpay — needed by
 * the client-triggered verify-subscription-payment fast path, since
 * checkout.js's success handler only returns payment/subscription id and a
 * signature, not the billing period. (The webhook doesn't need this: its
 * subscription.charged payload already carries current_end.) */
export async function getSubscriptionPeriod(razorpaySubscriptionId: string): Promise<SubscriptionPeriod> {
  const subscription = await getClient().subscriptions.fetch(razorpaySubscriptionId);
  if (!subscription.current_end) {
    throw new Error(`Subscription ${razorpaySubscriptionId} has no current_end yet.`);
  }
  return { currentPeriodEnd: new Date(subscription.current_end * 1000) };
}

/** cancelAtCycleEnd=true (the default, and the only mode exposed in the UI —
 * see plan-billing-section.tsx) lets the already-paid-for period finish;
 * false cancels immediately, forfeiting the remaining period. Not exposed
 * to users in this pass, kept available for support/admin use. */
export async function cancelSubscription(razorpaySubscriptionId: string, cancelAtCycleEnd = true): Promise<void> {
  await getClient().subscriptions.cancel(razorpaySubscriptionId, cancelAtCycleEnd);
}

/** Subscription-mode checkout's handler callback returns
 * razorpay_payment_id/razorpay_subscription_id/razorpay_signature — a
 * DIFFERENT HMAC input than order-mode's verifyPaymentSignature() above
 * (payment_id|subscription_id, not order_id|payment_id). Same secret,
 * same constant-time comparison. */
export function verifySubscriptionPaymentSignature(
  subscriptionId: string,
  paymentId: string,
  signature: string
): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new Error("Razorpay is not configured (RAZORPAY_KEY_SECRET missing).");

  const expected = createHmac("sha256", secret).update(`${paymentId}|${subscriptionId}`).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(signature, "hex");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

export function isRazorpayWebhookConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
}

/** Webhook payloads use a DIFFERENT signing scheme than the checkout flow
 * above: HMAC-SHA256 of the raw request body (not order_id|payment_id),
 * keyed by a separate secret issued when the webhook is registered in the
 * Razorpay Dashboard — never the same value as RAZORPAY_KEY_SECRET. Must be
 * run against the exact raw bytes of the request body, before any JSON
 * parsing, or the signature will never match. */
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new Error("Razorpay webhook is not configured (RAZORPAY_WEBHOOK_SECRET missing).");

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");
  const actualBuf = Buffer.from(signature, "hex");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}
