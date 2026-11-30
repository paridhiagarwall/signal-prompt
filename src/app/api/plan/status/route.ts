import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getPlanStatus } from "@/lib/usage";
import { PLANS, type PlanId } from "@/lib/plans";

export interface PlanStatusResult {
  planId: PlanId | null;
  planName: string | null;
  used: number;
  limit: number;
  limitPeriod: "day" | "month" | null;
  trialExpired: boolean;
  trialDaysLeft: number | null;
}

export async function GET(): Promise<NextResponse<PlanStatusResult>> {
  const empty: PlanStatusResult = {
    planId: null,
    planName: null,
    used: 0,
    limit: 0,
    limitPeriod: null,
    trialExpired: false,
    trialDaysLeft: null,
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
    trialExpired: status.trialExpired,
    trialDaysLeft: status.trialDaysLeft,
  });
}
