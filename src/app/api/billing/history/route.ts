import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getExpenseHistory, getPaymentHistory, type ExpenseEntry, type PaymentEntry } from "@/lib/usage";

export interface BillingHistoryResult {
  totalSpentUsd: number;
  expenses: ExpenseEntry[];
  payments: PaymentEntry[];
}

export async function GET(): Promise<NextResponse<BillingHistoryResult>> {
  const empty: BillingHistoryResult = { totalSpentUsd: 0, expenses: [], payments: [] };

  if (!isSupabaseConfigured()) return NextResponse.json(empty);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json(empty);

  const [expenseHistory, payments] = await Promise.all([
    getExpenseHistory(supabase, user),
    getPaymentHistory(supabase, user),
  ]);

  return NextResponse.json({
    totalSpentUsd: expenseHistory.totalUsd,
    expenses: expenseHistory.entries,
    payments,
  });
}
