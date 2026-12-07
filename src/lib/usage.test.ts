import { describe, expect, it } from "vitest";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "./supabase/types";
import {
  checkAndConsumeQuota,
  checkFeatureGates,
  confirmSubscriptionCancellation,
  finalizePaidOrder,
  finalizeSubscriptionCharge,
  getPlanStatus,
  paidPlanExpiry,
} from "./usage";

type Row = Record<string, unknown>;

/** Minimal in-memory stand-in for the Postgrest query builder, backed by
 * plain arrays per table — enough to exercise the real usage.ts logic
 * (filters, updates, upserts, inserts) without a live Supabase project. */
function createFakeSupabase(tables: Record<string, Row[]>) {
  let nextId = 1;

  function from(table: string) {
    const rows = tables[table] ?? (tables[table] = []);
    const eqFilters: [string, unknown][] = [];
    const neqFilters: [string, unknown][] = [];
    const gteFilters: [string, unknown][] = [];
    let countMode = false;
    let pendingUpdate: Row | null = null;
    let pendingInsert: Row | null = null;
    let pendingUpsert: { obj: Row; onConflict: string } | null = null;

    function matches(row: Row) {
      return (
        eqFilters.every(([k, v]) => row[k] === v) &&
        neqFilters.every(([k, v]) => row[k] !== v) &&
        gteFilters.every(([k, v]) => String(row[k]) >= String(v))
      );
    }

    const builder = {
      select(_cols: string, opts?: { count?: string }) {
        if (opts?.count) countMode = true;
        return builder;
      },
      eq(k: string, v: unknown) {
        eqFilters.push([k, v]);
        return builder;
      },
      neq(k: string, v: unknown) {
        neqFilters.push([k, v]);
        return builder;
      },
      gte(k: string, v: unknown) {
        gteFilters.push([k, v]);
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      update(patch: Row) {
        pendingUpdate = patch;
        return builder;
      },
      insert(obj: Row) {
        pendingInsert = obj;
        return builder;
      },
      upsert(obj: Row, opts: { onConflict: string }) {
        pendingUpsert = { obj, onConflict: opts.onConflict };
        return builder;
      },
      async maybeSingle() {
        return { data: rows.find(matches) ?? null, error: null };
      },
      async single() {
        if (pendingInsert) {
          const row = { id: `row_${nextId++}`, ...pendingInsert };
          rows.push(row);
          return { data: { id: row.id }, error: null };
        }
        return { data: rows.find(matches) ?? null, error: null };
      },
      then(resolve: (v: unknown) => void) {
        if (pendingUpdate) {
          for (const row of rows) if (matches(row)) Object.assign(row, pendingUpdate);
          resolve({ error: null });
          return;
        }
        if (pendingUpsert) {
          const { obj, onConflict } = pendingUpsert;
          const existing = rows.find((r) => r[onConflict] === obj[onConflict]);
          if (existing) Object.assign(existing, obj);
          else rows.push({ ...obj });
          resolve({ error: null });
          return;
        }
        if (countMode) {
          resolve({ count: rows.filter(matches).length, error: null });
          return;
        }
        resolve({ data: rows.filter(matches), error: null });
      },
    };
    return builder;
  }

  return { from } as unknown as SupabaseClient<Database>;
}

function fakeUser(createdAt: string): User {
  return {
    id: "u1",
    aud: "authenticated",
    role: "authenticated",
    email: "u1@example.com",
    created_at: createdAt,
    updated_at: createdAt,
    app_metadata: {},
    user_metadata: {},
  } as User;
}

describe("paidPlanExpiry", () => {
  it("adds 30 days for a monthly cycle", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    expect(paidPlanExpiry(from, "monthly")).toEqual(new Date("2026-01-31T00:00:00.000Z"));
  });

  it("adds 365 days for an annual cycle", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    expect(paidPlanExpiry(from, "annual")).toEqual(new Date("2027-01-01T00:00:00.000Z"));
  });

  it("defaults to monthly when no cycle is given", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    expect(paidPlanExpiry(from)).toEqual(paidPlanExpiry(from, "monthly"));
  });
});

describe("checkFeatureGates", () => {
  it("blocks Free from attaching more sources than its plan allows", () => {
    expect(checkFeatureGates("free", 4, "general")).toEqual({
      allowed: false,
      reason: "too_many_sources",
    });
  });

  it("allows Free exactly at its source limit", () => {
    expect(checkFeatureGates("free", 3, "general")).toEqual({ allowed: true });
  });

  it("blocks Free from a Pro-only category", () => {
    expect(checkFeatureGates("free", 1, "ui-ux-design")).toEqual({
      allowed: false,
      reason: "category_locked",
    });
  });

  it("allows Pro any category within its source limit", () => {
    expect(checkFeatureGates("pro", 10, "ui-ux-design")).toEqual({ allowed: true });
  });

  it("allows Ultimate an unlimited number of sources", () => {
    expect(checkFeatureGates("ultimate", 500, "ui-ux-design")).toEqual({ allowed: true });
  });
});

describe("getPlanStatus: expired plan falls back to Free", () => {
  it("treats a past expires_at as no active paid plan", async () => {
    const supabase = createFakeSupabase({
      user_plans: [
        {
          user_id: "u1",
          plan_id: "pro",
          started_at: "2025-01-01T00:00:00.000Z",
          expires_at: "2025-02-01T00:00:00.000Z",
          billing_cycle: "monthly",
        },
      ],
      generation_log: [],
    });

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(status.planId).toBe("free");
    expect(status.billingCycle).toBeNull();
    expect(status.windowEnd).toBeNull();
  });

  it("keeps an unexpired paid plan active with its billing cycle", async () => {
    const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const supabase = createFakeSupabase({
      user_plans: [
        {
          user_id: "u1",
          plan_id: "ultimate",
          started_at: new Date().toISOString(),
          expires_at: future,
          billing_cycle: "annual",
        },
      ],
      generation_log: [],
    });

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(status.planId).toBe("ultimate");
    expect(status.billingCycle).toBe("annual");
  });
});

describe("checkAndConsumeQuota: expired plan's user falls back to Free's quota", () => {
  it("rejects with trial_expired once the Free trial window has passed, even with an expired paid plan on record", async () => {
    const supabase = createFakeSupabase({
      user_plans: [
        {
          user_id: "u1",
          plan_id: "pro",
          started_at: "2025-01-01T00:00:00.000Z",
          expires_at: "2025-02-01T00:00:00.000Z",
          billing_cycle: "monthly",
        },
      ],
      generation_log: [],
    });

    const result = await checkAndConsumeQuota(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(result).toEqual({ allowed: false, reason: "trial_expired" });
  });
});

describe("finalizePaidOrder: idempotency", () => {
  function seedPayments() {
    return createFakeSupabase({
      payments: [
        {
          razorpay_order_id: "order_1",
          status: "created",
          user_id: "u1",
          plan_id: "pro",
          billing_cycle: "annual",
        },
      ],
      user_plans: [],
    });
  }

  it("activates the plan on the first call", async () => {
    const supabase = seedPayments();
    const result = await finalizePaidOrder(supabase, {
      razorpayOrderId: "order_1",
      razorpayPaymentId: "pay_1",
    });

    expect(result).toEqual({ ok: true, alreadyProcessed: false });

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));
    expect(status.planId).toBe("pro");
    expect(status.billingCycle).toBe("annual");
  });

  it("is a true no-op on a duplicate call — never re-extends plan_expires_at", async () => {
    const supabase = seedPayments();

    await finalizePaidOrder(supabase, { razorpayOrderId: "order_1", razorpayPaymentId: "pay_1" });
    const afterFirst = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    // Simulates a retried webhook delivery arriving after the client-side
    // verify call already processed the same order.
    const second = await finalizePaidOrder(supabase, {
      razorpayOrderId: "order_1",
      razorpayPaymentId: "pay_1",
    });
    const afterSecond = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(second).toEqual({ ok: true, alreadyProcessed: true });
    expect(afterSecond.windowEnd).toEqual(afterFirst.windowEnd);
  });

  it("returns ok:false, not a crash, for an order id with no matching payments row", async () => {
    const supabase = createFakeSupabase({ payments: [], user_plans: [] });
    const result = await finalizePaidOrder(supabase, {
      razorpayOrderId: "does_not_exist",
      razorpayPaymentId: "pay_1",
    });
    expect(result).toEqual({ ok: false, alreadyProcessed: false });
  });
});

describe("getPlanStatus: a legacy row with no auto_renews/cancel_at_period_end columns", () => {
  it("defaults autoRenews/cancelAtPeriodEnd to false rather than throwing", async () => {
    const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const supabase = createFakeSupabase({
      user_plans: [
        {
          user_id: "u1",
          plan_id: "pro",
          started_at: new Date().toISOString(),
          expires_at: future,
          billing_cycle: "monthly",
          // no razorpay_subscription_id / auto_renews / cancel_at_period_end —
          // simulates a row written before migration 0014.
        },
      ],
      generation_log: [],
    });

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(status.planId).toBe("pro");
    expect(status.autoRenews).toBe(false);
    expect(status.cancelAtPeriodEnd).toBe(false);
  });
});

describe("finalizeSubscriptionCharge: idempotency per billing cycle", () => {
  function seedSubscription() {
    return createFakeSupabase({
      subscriptions: [
        {
          user_id: "u1",
          razorpay_subscription_id: "sub_1",
          razorpay_plan_id: "plan_pro_monthly",
          plan_id: "pro",
          billing_cycle: "monthly",
          status: "created",
          current_period_end: null,
          cancel_at_period_end: false,
        },
      ],
      user_plans: [],
    });
  }

  it("activates the plan on the first charge", async () => {
    const supabase = seedSubscription();
    const cycleEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const result = await finalizeSubscriptionCharge(supabase, {
      razorpaySubscriptionId: "sub_1",
      currentPeriodEnd: cycleEnd,
    });

    expect(result).toEqual({ ok: true, alreadyProcessed: false });

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));
    expect(status.planId).toBe("pro");
    expect(status.autoRenews).toBe(true);
    expect(status.windowEnd).toEqual(cycleEnd);
  });

  it("is a no-op on a duplicate delivery for the SAME cycle — never re-extends expires_at", async () => {
    const supabase = seedSubscription();
    const cycleEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await finalizeSubscriptionCharge(supabase, { razorpaySubscriptionId: "sub_1", currentPeriodEnd: cycleEnd });
    const afterFirst = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    // Simulates a retried webhook delivery for a cycle already recorded.
    const second = await finalizeSubscriptionCharge(supabase, {
      razorpaySubscriptionId: "sub_1",
      currentPeriodEnd: cycleEnd,
    });
    const afterSecond = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(second).toEqual({ ok: true, alreadyProcessed: true });
    expect(afterSecond.windowEnd).toEqual(afterFirst.windowEnd);
  });

  it("advances expires_at on a genuinely LATER cycle's charge", async () => {
    const supabase = seedSubscription();
    const firstCycleEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const secondCycleEnd = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);

    await finalizeSubscriptionCharge(supabase, { razorpaySubscriptionId: "sub_1", currentPeriodEnd: firstCycleEnd });
    const second = await finalizeSubscriptionCharge(supabase, {
      razorpaySubscriptionId: "sub_1",
      currentPeriodEnd: secondCycleEnd,
    });
    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));

    expect(second).toEqual({ ok: true, alreadyProcessed: false });
    expect(status.windowEnd).toEqual(secondCycleEnd);
  });

  it("returns ok:false, not a crash, for a subscription id with no matching row", async () => {
    const supabase = createFakeSupabase({ subscriptions: [], user_plans: [] });
    const result = await finalizeSubscriptionCharge(supabase, {
      razorpaySubscriptionId: "does_not_exist",
      currentPeriodEnd: new Date(),
    });
    expect(result).toEqual({ ok: false, alreadyProcessed: false });
  });
});

describe("confirmSubscriptionCancellation", () => {
  it("sets cancel_at_period_end on both subscriptions and user_plans without touching expires_at", async () => {
    const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const supabase = createFakeSupabase({
      subscriptions: [
        {
          user_id: "u1",
          razorpay_subscription_id: "sub_1",
          razorpay_plan_id: "plan_pro_monthly",
          plan_id: "pro",
          billing_cycle: "monthly",
          status: "active",
          current_period_end: future,
          cancel_at_period_end: false,
        },
      ],
      user_plans: [
        {
          user_id: "u1",
          plan_id: "pro",
          started_at: new Date().toISOString(),
          expires_at: future,
          billing_cycle: "monthly",
          razorpay_subscription_id: "sub_1",
          auto_renews: true,
          cancel_at_period_end: false,
        },
      ],
    });

    await confirmSubscriptionCancellation(supabase, "sub_1");

    const status = await getPlanStatus(supabase, fakeUser("2024-01-01T00:00:00.000Z"));
    expect(status.cancelAtPeriodEnd).toBe(true);
    expect(status.autoRenews).toBe(true);
    expect(status.windowEnd).toEqual(new Date(future));
  });
});
