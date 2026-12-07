import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getPlanStatus } from "@/lib/usage";
import { PLANS, type BillingCycle, type PlanId } from "@/lib/plans";

export interface PlanStatusResult {
  planId: PlanId | null;
  planName: string | null;
  used: number;
  limit: number;
  limitPeriod: "day" | "month" | null;
  /** ISO string, or null on Free (no fixed-length window) or when there's no active paid plan. */
  windowEnd: string | null;
  billingCycle: BillingCycle | null;
  trialExpired: boolean;
  trialDaysLeft: number | null;
  autoRenews: boolean;
  cancelAtPeriodEnd: boolean;
}

export async function GET(): Promise<NextResponse<PlanStatusResult>> {
  const empty: PlanStatusResult = {
    planId: null,
    planName: null,
    used: 0,
    limit: 0,
    limitPeriod: null,
    windowEnd: null,
    billingCycle: null,
    trialExpired: false,
    trialDaysLeft: null,
    autoRenews: false,
    cancelAtPeriodEnd: false,
  };

  if (!isSupabaseConfigured()) return NextResponse.json(empty);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json(empty);

  const status = await getPlanStatus(supabase, user);
  return NextResponse.json({
    planId: status.planId,
    planName: PLANS[status.planId].name,
    used: status.used,
    limit: status.limit,
    limitPeriod: PLANS[status.planId].limitPeriod,
    windowEnd: status.windowEnd ? status.windowEnd.toISOString() : null,
    billingCycle: status.billingCycle,
    trialExpired: status.trialExpired,
    trialDaysLeft: status.trialDaysLeft,
    autoRenews: status.autoRenews,
    cancelAtPeriodEnd: status.cancelAtPeriodEnd,
  });
}
