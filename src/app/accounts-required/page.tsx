import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export const metadata: Metadata = {
  title: "Accounts required — SignalPrompt",
};

export default function AccountsRequiredPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-stone/30 px-5 py-12">
      <Link href="/" className="mb-8">
        <Logo />
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center sm:p-7">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-border">
          <CloudOff className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <h1 className="mt-4 font-heading text-2xl text-foreground">Accounts required</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Every SignalPrompt feature needs a signed-in account, and this deployment has no
          Supabase project connected to create or sign in to one. Ask whoever runs this
          deployment to finish that setup.
        </p>
        <Link href="/" className="mt-6 inline-block text-sm font-medium text-primary">
          Back to the homepage
        </Link>
      </div>
    </div>
  );
}
