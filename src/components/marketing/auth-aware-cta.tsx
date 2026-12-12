"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { usePlanStatus } from "@/lib/use-plan-status";
import { cn } from "@/lib/utils";

/** Small client island so the surrounding page (template/provider detail
 * pages) can stay a server component — only this button's destination
 * depends on auth state. `requiresPro` additionally locks it for a
 * signed-in Free user, matching templates-browser.tsx's in-app card — a
 * signed-in Free viewer of a Pro template detail page used to see a normal,
 * clickable "Use this template" button that just bounced them back from
 * /app with a toast; this makes the page itself say so upfront instead. */
export function AuthAwareCta({
  signedInHref,
  signedOutHref,
  label,
  className,
  requiresPro = false,
}: {
  signedInHref: string;
  signedOutHref: string;
  label: string;
  className?: string;
  requiresPro?: boolean;
}) {
  const { user, configured } = useAuth();
  const signedIn = configured && Boolean(user);
  const { status } = usePlanStatus();
  const locked = requiresPro && signedIn && status?.planId === "free";

  if (locked) {
    return (
      <span
        className={cn(
          "inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-border px-4 py-2 text-sm font-medium text-muted-foreground",
          className
        )}
        title="Available on Pro and Ultimate"
      >
        {label}
        <Lock className="h-3.5 w-3.5" />
      </span>
    );
  }

  return (
    <Button asChild size="lg" className={className}>
      <Link href={signedIn ? signedInHref : signedOutHref}>{label}</Link>
    </Button>
  );
}
