import { createHmac } from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Row = Record<string, unknown>;

/** Same minimal in-memory Postgrest stand-in as src/lib/usage.test.ts —
 * duplicated here (not imported) since it's a test-only fixture, not
 * production code worth sharing a module for. */
function createFakeSupabase(tables: Record<string, Row[]>) {
  function from(table: string) {
    const rows = tables[table] ?? (tables[table] = []);
    const eqFilters: [string, unknown][] = [];
    let pendingUpdate: Row | null = null;
    let pendingUpsert: { obj: Row; onConflict: string } | null = null;

    function matches(row: Row) {
      return eqFilters.every(([k, v]) => row[k] === v);
    }

    const builder = {
      select() {
        return builder;
      },
      eq(k: string, v: unknown) {
        eqFilters.push([k, v]);
        return builder;
      },
      update(patch: Row) {
        pendingUpdate = patch;
        return builder;
      },
      upsert(obj: Row, opts: { onConflict: string }) {
        pendingUpsert = { obj, onConflict: opts.onConflict };
        return builder;
      },
      async maybeSingle() {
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
        resolve({ data: rows.filter(matches), error: null });
      },
    };
    return builder;
  }

  return { from } as unknown as SupabaseClient<Database>;
}

const WEBHOOK_SECRET = "whsec_test";

function sign(rawBody: string): string {
  return createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
}

function webhookRequest(payload: unknown, signature?: string | null): Request {
  const rawBody = JSON.stringify(payload);
  const headers = new Headers();
  if (signature !== null) headers.set("x-razorpay-signature", signature ?? sign(rawBody));
  return new Request("http://localhost/api/razorpay/webhook", { method: "POST", body: rawBody, headers });
}

let fakeSupabase: SupabaseClient<Database>;

vi.mock("@/lib/supabase/service", () => ({
  isServiceConfigured: () => true,
  createServiceClient: () => fakeSupabase,
}));

describe("POST /api/razorpay/webhook", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", WEBHOOK_SECRET);
    fakeSupabase = createFakeSupabase({});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a missing signature with 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(webhookRequest({ event: "subscription.charged" }, null));
    expect(res.status).toBe(400);
  });

  it("rejects an invalid signature with 400", async () => {
    const { POST } = await import("./route");
    const res = await POST(webhookRequest({ event: "subscription.charged" }, "not-the-real-signature"));
    expect(res.status).toBe(400);
  });

  it("returns 500 when RAZORPAY_WEBHOOK_SECRET is not configured", async () => {
    vi.unstubAllEnvs();
    const { POST } = await import("./route");
    const res = await POST(webhookRequest({ event: "subscription.charged" }));
    expect(res.status).toBe(500);
  });

  it("subscription.charged activates the plan and records the cycle end", async () => {
    fakeSupabase = createFakeSupabase({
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
    const { POST } = await import("./route");

    const currentEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
    const res = await POST(
      webhookRequest({
        event: "subscription.charged",
        payload: { subscription: { entity: { id: "sub_1", current_end: currentEnd } } },
      })
    );
    const json = await res.json();

    expect(json).toEqual({ received: true, matched: true, alreadyProcessed: false });

    const { data: plan } = await fakeSupabase
      .from("user_plans")
      .select("*")
      .eq("user_id", "u1")
      .maybeSingle();
    expect(plan?.plan_id).toBe("pro");
    expect(plan?.auto_renews).toBe(true);
  });

  it("subscription.charged is a no-op replay for the SAME cycle end", async () => {
    fakeSupabase = createFakeSupabase({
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
    const { POST } = await import("./route");

    const currentEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
    const payload = {
      event: "subscription.charged",
      payload: { subscription: { entity: { id: "sub_1", current_end: currentEnd } } },
    };
    await POST(webhookRequest(payload));
    const second = await POST(webhookRequest(payload));
    const json = await second.json();

    expect(json).toEqual({ received: true, matched: true, alreadyProcessed: true });
  });

  it("subscription.cancelled sets cancel_at_period_end but leaves expires_at/user_plans.plan_id untouched", async () => {
    fakeSupabase = createFakeSupabase({
      subscriptions: [
        {
          user_id: "u1",
          razorpay_subscription_id: "sub_1",
          razorpay_plan_id: "plan_pro_monthly",
          plan_id: "pro",
          billing_cycle: "monthly",
          status: "active",
          current_period_end: "2026-06-01T00:00:00.000Z",
          cancel_at_period_end: false,
        },
      ],
      user_plans: [
        {
          user_id: "u1",
          plan_id: "pro",
          started_at: "2026-05-01T00:00:00.000Z",
          expires_at: "2026-06-01T00:00:00.000Z",
          billing_cycle: "monthly",
          razorpay_subscription_id: "sub_1",
          auto_renews: true,
          cancel_at_period_end: false,
        },
      ],
    });
    const { POST } = await import("./route");

    const res = await POST(
      webhookRequest({
        event: "subscription.cancelled",
        payload: { subscription: { entity: { id: "sub_1" } } },
      })
    );
    expect(res.status).toBe(200);

    const { data: plan } = await fakeSupabase
      .from("user_plans")
      .select("*")
      .eq("user_id", "u1")
      .maybeSingle();
    expect(plan?.cancel_at_period_end).toBe(true);
    expect(plan?.plan_id).toBe("pro");
    expect(plan?.expires_at).toBe("2026-06-01T00:00:00.000Z");
  });
});
