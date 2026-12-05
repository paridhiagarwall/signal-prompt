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
