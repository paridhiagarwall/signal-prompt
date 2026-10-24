"use client";

import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/components/auth/auth-provider";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const { configured } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-stone/30 px-5 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 sm:p-7">
        <h1 className="font-heading text-2xl text-foreground">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
        <div className="mt-6">
          {configured ? (
            children
          ) : (
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <CloudOff className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
              <p className="text-sm font-medium text-foreground">Accounts aren&apos;t configured</p>
              <p className="text-xs text-muted-foreground">
                This deployment has no Supabase project connected, so sign-in is unavailable.
                You can still use SignalPrompt in demo mode — saved prompts stay in this browser.
              </p>
              <Link href="/app" className="text-sm font-medium text-primary">
                Continue in demo mode
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
