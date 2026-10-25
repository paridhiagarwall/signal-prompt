"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FilePlus2,
  LayoutGrid,
  Library,
  Settings as SettingsIcon,
  Gauge,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { useWorkspaceStore } from "@/store/workspace-store";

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
