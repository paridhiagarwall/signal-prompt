"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Mail, XCircle } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth/auth-provider";
import { acceptInvite, getInvitePreview, type InvitePreview } from "@/lib/supabase/teams-repo";

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getInvitePreview(token).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) {
        setPreviewError(error ?? "This invite link is invalid.");
      } else {
        setPreview(data);
      }
      setLoadingPreview(false);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleAccept() {
    setAccepting(true);
    const { data: teamId, error } = await acceptInvite(token);
    setAccepting(false);
    if (error || !teamId) {
      toast.error(error ?? "Couldn't accept this invite.");
      return;
    }
    toast.success(`You've joined ${preview?.teamName ?? "the team"}.`);
    router.push(`/app/team/${teamId}`);
  }

  return (
    <AuthShell title="Team invite" subtitle="Join a shared workspace on SignalPrompt.">
      {loadingPreview || authLoading ? (
        <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking invite…
        </p>
      ) : previewError || !preview ? (
        <div className="flex flex-col items-center gap-2.5 py-6 text-center">
          <XCircle className="h-5 w-5 text-destructive" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">{previewError}</p>
          <Button asChild variant="outline" size="sm" className="mt-1">
            <Link href="/app">Go to SignalPrompt</Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <Mail className="h-5 w-5 text-primary" strokeWidth={1.5} />
          <p className="text-sm text-foreground">
            You&apos;re invited to join <span className="font-medium">{preview.teamName}</span>.
          </p>

          {preview.alreadyMember ? (
            <>
              <p className="text-xs text-muted-foreground">You&apos;re already a member of this team.</p>
              <Button asChild size="sm" className="mt-1">
                <Link href="/app/team">Go to your teams</Link>
              </Button>
            </>
          ) : !user ? (
            <Button asChild size="sm" className="mt-1">
              <Link href={`/login?next=/invite/${token}`}>Sign in to accept</Link>
            </Button>
          ) : (
            <Button size="sm" className="mt-1 gap-1.5" disabled={accepting} onClick={handleAccept}>
              {accepting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {accepting ? "Joining…" : "Accept invite"}
            </Button>
          )}
        </div>
      )}
    </AuthShell>
  );
}
