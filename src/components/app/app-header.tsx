"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { PlanStatusResult } from "@/app/api/plan/status/route";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { AppSidebarContent } from "@/components/app/app-sidebar";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/components/auth/auth-provider";
import { signOut } from "@/lib/supabase/auth-actions";

/** Persistent top bar for the whole /app shell (desktop and mobile alike) —
 * right-aligned: plan tag, profile, sign out. On mobile it also carries the
 * nav drawer trigger, since the desktop sidebar is hidden there. */
export function AppHeader() {
  const [navOpen, setNavOpen] = useState(false);
  const { user, loading } = useAuth();
  const [planStatus, setPlanStatus] = useState<PlanStatusResult | null>(null);

  useEffect(() => {
    if (!user) {
      setPlanStatus(null);
      return;
    }
    let cancelled = false;
    fetch("/api/plan/status")
      .then((res) => res.json())
      .then((data: PlanStatusResult) => {
        if (!cancelled) setPlanStatus(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSignOut() {
    await signOut();
    // Full navigation, not router.push() — signOut() cleared the session
    // server-side, but the browser's own Supabase client (AuthProvider, root
    // layout, never remounts on a client-side route change) still thinks the
    // old user is signed in until a real page load.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional, see comment above
    window.location.href = "/";
  }

  return (
    <header className="flex items-center justify-between gap-3 border-b border-border bg-background px-4 py-3">
      <Link href="/" aria-label="SignalPrompt home" className="md:hidden">
        <Logo markOnly className="scale-90" />
      </Link>

      <div className="ml-auto flex items-center gap-2.5">
        {!user && loading ? (
          <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-accent" />
        ) : user ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="outline" className="hidden text-[10px] sm:inline-flex">
                  {planStatus?.planName ?? "Free"}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {planStatus
                  ? planStatus.trialExpired
                    ? "Trial ended — upgrade to keep generating with AI."
                    : `${planStatus.used} / ${planStatus.limit} AI generations used this ${planStatus.limitPeriod === "day" ? "day" : "period"}`
                  : "Loading plan…"}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
                >
                  {(user.email ?? "?").charAt(0).toUpperCase()}
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">{user.email}</TooltipContent>
            </Tooltip>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" size="icon" aria-label="Sign out">
                  <LogOut className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Sign out?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You&apos;ll need to sign in again to reach your synced prompts.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleSignOut}>Sign out</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          // Every /app route requires a signed-in user (enforced in src/lib/supabase/proxy.ts),
          // so this should never render in practice — kept only as an honest fallback rather
          // than silently showing stale "signed in" UI if auth state is ever lost client-side.
          <Link href="/login" className="text-sm font-medium text-primary">
            Sign in
          </Link>
        )}

        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open navigation" className="md:hidden">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation</SheetTitle>
            </SheetHeader>
            <AppSidebarContent onNavigate={() => setNavOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
