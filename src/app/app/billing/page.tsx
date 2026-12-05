"use client";

import { useEffect, useState } from "react";
import { Loader2, Receipt } from "lucide-react";
import { PlanBillingSection } from "@/components/app/plan-billing-section";
import type { BillingHistoryResult } from "@/app/api/billing/history/route";

const DATE_LABEL = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

function formatCost(usd: number | null): string {
  if (usd == null) return "—";
  return `$${usd.toFixed(4)}`;
}

function formatAmount(amountPaise: number, currency: string): string {
  const major = (amountPaise / 100).toFixed(2);
  return currency === "INR" ? `₹${major}` : `${currency} ${major}`;
}

const STATUS_STYLES: Record<string, string> = {
  paid: "bg-teal/15 text-teal-text",
  created: "bg-accent text-accent-foreground",
  failed: "bg-destructive/15 text-destructive",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${STATUS_STYLES[status] ?? "bg-accent text-accent-foreground"}`}>
      {status}
    </span>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

function EmptyRow({ colSpan, label }: { colSpan: number; label: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center text-sm text-muted-foreground">
        {label}
      </td>
    </tr>
  );
}

export default function BillingPage() {
  const [history, setHistory] = useState<BillingHistoryResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/history")
      .then((res) => res.json())
      .then((data: BillingHistoryResult) => {
        if (!cancelled) setHistory(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <h1 className="font-heading text-3xl text-foreground">Billing & usage</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your plan, what each AI generation has cost, and your payment history.
      </p>

      <div className="mt-6">
        <PlanBillingSection />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <StatTile
          label="Total spent on AI generations"
          value={history ? `$${history.totalSpentUsd.toFixed(4)}` : "—"}
        />
        <StatTile
          label="Generations tracked"
          value={history ? String(history.expenses.length) : "—"}
        />
      </div>

      <section className="mt-6 space-y-3 rounded-xl border border-border bg-card p-6">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Expense history</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Real cost of each generation made with the shared AI key — your own key (if you've set one in
            Settings) is never rationed or billed to you here.
          </p>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Date</th>
                <th scope="col" className="px-4 py-2 font-medium">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {!history ? (
                <tr>
                  <td colSpan={2} className="px-4 py-8 text-center">
                    <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />
                  </td>
                </tr>
              ) : history.expenses.length === 0 ? (
                <EmptyRow colSpan={2} label="No tracked generations yet." />
              ) : (
                history.expenses.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5 text-foreground">{DATE_LABEL.format(new Date(entry.createdAt))}</td>
                    <td className="px-4 py-2.5 tabular-nums text-foreground">{formatCost(entry.costUsd)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 space-y-3 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-1.5">
          <Receipt className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Payment history</h2>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">Date</th>
                <th scope="col" className="px-4 py-2 font-medium">Plan</th>
                <th scope="col" className="px-4 py-2 font-medium">Amount</th>
                <th scope="col" className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {!history ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center">
                    <Loader2 className="mx-auto h-4 w-4 animate-spin text-muted-foreground" />
                  </td>
                </tr>
              ) : history.payments.length === 0 ? (
                <EmptyRow colSpan={4} label="No payments yet." />
              ) : (
                history.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-4 py-2.5 text-foreground">{DATE_LABEL.format(new Date(payment.createdAt))}</td>
                    <td className="px-4 py-2.5 capitalize text-foreground">{payment.planId ?? "—"}</td>
                    <td className="px-4 py-2.5 tabular-nums text-foreground">
                      {formatAmount(payment.amount, payment.currency)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={payment.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
