"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FilePlus2,
  LayoutGrid,
  Library,
  Settings as SettingsIcon,
  Gauge,
  Menu,
  Users,
  CreditCard,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/store/workspace-store";
import { useSidebarStore } from "@/store/sidebar-store";

const NAV_ITEMS = [
  { href: "/app/usage", label: "Analytics", icon: Gauge },
  { href: "/app", label: "New prompt", icon: FilePlus2, exact: true },
  { href: "/app/history", label: "My projects", icon: Library },
  { href: "/app/templates", label: "Templates", icon: LayoutGrid },
  { href: "/app/team", label: "Team", icon: Users },
  { href: "/app/billing", label: "Billing & usage", icon: CreditCard },
  { href: "/app/settings", label: "Settings", icon: SettingsIcon },
];

interface AppSidebarContentProps {
  onNavigate?: () => void;
  /** Icon-only rail instead of the full labeled list — desktop only; the
   * mobile nav drawer never collapses, so it never passes this. */
  collapsed?: boolean;
  /** Renders the collapse/expand toggle button when provided — the mobile
   * nav drawer has its own close affordance (swipe/Escape/overlay), so it
   * doesn't pass this either. */
  onToggleCollapse?: () => void;
}

export function AppSidebarContent({ onNavigate, collapsed = false, onToggleCollapse }: AppSidebarContentProps) {
  const pathname = usePathname();
  const reset = useWorkspaceStore((s) => s.reset);

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex items-center pt-5 pb-4", collapsed ? "justify-center px-2" : "justify-between px-4")}>
        {!collapsed && (
          <Link href="/" aria-label="SignalPrompt home">
            <Logo />
          </Link>
        )}
        {onToggleCollapse && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={onToggleCollapse}
          >
            <Menu className="h-4 w-4" />
          </Button>
        )}
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const link = (
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={collapsed ? item.label : undefined}
              onClick={() => {
                if (item.href === "/app") reset();
                onNavigate?.();
              }}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                collapsed && "justify-center px-0",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              {!collapsed && item.label}
            </Link>
          );

          if (!collapsed) {
            return <div key={item.href}>{link}</div>;
          }
          return (
            <Tooltip key={item.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </div>
  );
}

export function AppSidebar() {
  const collapsed = useSidebarStore((s) => s.collapsed);
  const toggle = useSidebarStore((s) => s.toggle);
  const hydrate = useSidebarStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 md:block",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div className="sticky top-0 h-dvh overflow-x-hidden overflow-y-auto">
        <AppSidebarContent collapsed={collapsed} onToggleCollapse={toggle} />
      </div>
    </aside>
  );
}
