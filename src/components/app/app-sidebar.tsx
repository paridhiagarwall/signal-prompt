"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FilePlus2,
  LayoutGrid,
  Library,
  Settings as SettingsIcon,
  Gauge,
  LogOut,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/store/workspace-store";
import { useAuth } from "@/components/auth/auth-provider";
import { signOut } from "@/lib/supabase/auth-actions";
import { Button } from "@/components/ui/button";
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

const NAV_ITEMS = [
  { href: "/app", label: "New prompt", icon: FilePlus2, exact: true },
  { href: "/app/history", label: "My projects", icon: Library },
  { href: "/app/templates", label: "Templates", icon: LayoutGrid },
  { href: "/app/usage", label: "Usage", icon: Gauge },
  { href: "/app/settings", label: "Settings", icon: SettingsIcon },
];

export function AppSidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const reset = useWorkspaceStore((s) => s.reset);
  const { user, loading } = useAuth();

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
    <div className="flex h-full flex-col">
      <div className="px-4 pt-5 pb-4">
        <Link href="/" aria-label="SignalPrompt home">
          <Logo />
        </Link>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => {
                if (item.href === "/app") reset();
                onNavigate?.();
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )}
            >
              <item.icon className="h-4 w-4" strokeWidth={1.75} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-4">
        {!user && loading ? (
          <div className="flex items-center gap-2.5 rounded-lg bg-sidebar-accent/50 px-3 py-2.5">
            <span className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-sidebar-accent" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="block h-2.5 w-24 animate-pulse rounded bg-sidebar-accent" />
              <span className="block h-2 w-16 animate-pulse rounded bg-sidebar-accent" />
            </div>
          </div>
        ) : user ? (
          <div className="flex items-center gap-2.5 rounded-lg bg-sidebar-accent/50 px-3 py-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {(user.email ?? "?").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-sidebar-foreground">{user.email}</p>
              <p className="truncate text-[11px] text-sidebar-foreground/60">Synced to your account</p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Sign out"
                  className="shrink-0 text-sidebar-foreground/60 hover:text-sidebar-foreground"
                >
                  <LogOut className="h-3.5 w-3.5" />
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
          </div>
        ) : (
          // Every /app route requires a signed-in user (enforced in src/lib/supabase/proxy.ts),
          // so this should never render in practice — kept only as an honest fallback rather
          // than silently showing stale "signed in" UI if auth state is ever lost client-side.
          <div className="flex items-center gap-2.5 rounded-lg bg-sidebar-accent/50 px-3 py-2.5">
            <p className="text-xs text-sidebar-foreground/70">
              Session ended.{" "}
              <Link
                href="/login"
                onClick={() => onNavigate?.()}
                className="font-medium text-primary"
              >
                Sign in
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function AppSidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-sidebar-border bg-sidebar md:block">
      <div className="sticky top-0 h-dvh">
        <AppSidebarContent />
      </div>
    </aside>
  );
}
