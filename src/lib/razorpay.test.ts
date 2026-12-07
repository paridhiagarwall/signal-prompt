import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  isRazorpayConfigured,
  isRazorpaySubscriptionsConfigured,
  verifySubscriptionPaymentSignature,
} from "./razorpay";

const ORIGINAL_KEY_ID = process.env.RAZORPAY_KEY_ID;
const ORIGINAL_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

describe("verifySubscriptionPaymentSignature", () => {
  beforeEach(() => {
    process.env.RAZORPAY_KEY_SECRET = "test_secret";
  });

  afterEach(() => {
    process.env.RAZORPAY_KEY_SECRET = ORIGINAL_KEY_SECRET;
  });

  function sign(subscriptionId: string, paymentId: string): string {
    return createHmac("sha256", "test_secret").update(`${paymentId}|${subscriptionId}`).digest("hex");
  }

  it("accepts a correctly signed subscription payment", () => {
    const signature = sign("sub_1", "pay_1");
    expect(verifySubscriptionPaymentSignature("sub_1", "pay_1", signature)).toBe(true);
  });

  it("rejects a tampered signature", () => {
    const signature = sign("sub_1", "pay_1");
    const tampered = signature.slice(0, -1) + (signature.at(-1) === "0" ? "1" : "0");
    expect(verifySubscriptionPaymentSignature("sub_1", "pay_1", tampered)).toBe(false);
  });

  it("rejects a signature computed for a different subscription id", () => {
    const signature = sign("sub_1", "pay_1");
    expect(verifySubscriptionPaymentSignature("sub_2", "pay_1", signature)).toBe(false);
  });

  it("rejects a signature of the wrong length rather than throwing", () => {
    expect(verifySubscriptionPaymentSignature("sub_1", "pay_1", "abcd")).toBe(false);
  });

  it("throws when RAZORPAY_KEY_SECRET is not configured", () => {
    delete process.env.RAZORPAY_KEY_SECRET;
    expect(() => verifySubscriptionPaymentSignature("sub_1", "pay_1", "abcd")).toThrow();
  });
});

describe("isRazorpaySubscriptionsConfigured", () => {
  afterEach(() => {
    process.env.RAZORPAY_KEY_ID = ORIGINAL_KEY_ID;
    process.env.RAZORPAY_KEY_SECRET = ORIGINAL_KEY_SECRET;
  });

  it("mirrors isRazorpayConfigured — same key pair, no separate env vars of its own", () => {
    process.env.RAZORPAY_KEY_ID = "key_id";
    process.env.RAZORPAY_KEY_SECRET = "key_secret";
    expect(isRazorpaySubscriptionsConfigured()).toBe(isRazorpayConfigured());
    expect(isRazorpaySubscriptionsConfigured()).toBe(true);
  });

  it("is false when the key pair is missing", () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    expect(isRazorpaySubscriptionsConfigured()).toBe(false);
  });
});
