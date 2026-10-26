"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, CloudOff, Copy, Loader2, Mail, Pencil, Trash2, UserMinus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { useAuth } from "@/components/auth/auth-provider";
import {
  createInvite,
  deleteTeam,
  getMyTeam,
  leaveTeam,
  listPendingInvites,
  listTeamMembers,
  removeTeamMember,
  renameTeam,
  revokeInvite,
  type Team,
  type TeamInvite,
  type TeamMember,
} from "@/lib/supabase/teams-repo";

export default function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: teamId } = use(params);
  const router = useRouter();
  const { user, loading: authLoading, configured } = useAuth();

  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await getMyTeam(teamId);
      if (cancelled) return;
      if (error || !data) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setTeam(data);
      setRenameValue(data.name);

      const [membersResult, invitesResult] = await Promise.all([
        listTeamMembers(teamId),
        data.role === "owner" ? listPendingInvites(teamId) : Promise.resolve({ data: [], error: null }),
      ]);
      if (cancelled) return;
      setMembers(membersResult.data ?? []);
      setInvites(invitesResult.data ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [teamId, user, authLoading]);

  async function handleRename() {
    if (renaming || !renameValue.trim() || !team) return;
    setRenaming(true);
    const { error } = await renameTeam(team.id, renameValue);
    setRenaming(false);
    if (error) {
      toast.error(`Couldn't rename team: ${error}`);
      return;
    }
    setTeam({ ...team, name: renameValue.trim() });
    setRenameOpen(false);
    toast.success("Team renamed.");
  }

  async function handleInvite() {
    if (inviting || !inviteEmail.trim() || !team) return;
    setInviting(true);
    const { data, error } = await createInvite(team.id, inviteEmail);
    setInviting(false);
    if (error || !data) {
      toast.error(error ?? "Couldn't create invite.");
      return;
    }
    setInvites((prev) => [data, ...prev]);
    setInviteEmail("");
    const link = `${window.location.origin}/invite/${data.token}`;
    navigator.clipboard.writeText(link);
    toast.success("Invite link copied — send it to your teammate.");
  }

  function copyInviteLink(token: string) {
    const link = `${window.location.origin}/invite/${token}`;
    navigator.clipboard.writeText(link);
    toast.success("Invite link copied.");
  }

  async function handleRevokeInvite(inviteId: string) {
    const { error } = await revokeInvite(inviteId);
    if (error) {
      toast.error(`Couldn't revoke invite: ${error}`);
      return;
    }
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
  }

  async function handleRemoveMember(userId: string) {
    if (!team) return;
    const { error } = await removeTeamMember(team.id, userId);
    if (error) {
      toast.error(`Couldn't remove member: ${error}`);
      return;
    }
    setMembers((prev) => prev.filter((m) => m.userId !== userId));
    toast.success("Member removed.");
  }

  async function handleLeave() {
    if (!team) return;
    setLeaving(true);
    const { error } = await leaveTeam(team.id);
    setLeaving(false);
    if (error) {
      toast.error(`Couldn't leave team: ${error}`);
      return;
    }
    toast.success(`You left ${team.name}.`);
    router.push("/app/team");
  }

  async function handleDelete() {
    if (!team) return;
    setDeleting(true);
    const { error } = await deleteTeam(team.id);
    setDeleting(false);
    if (error) {
      toast.error(`Couldn't delete team: ${error}`);
      return;
    }
    toast.success(`${team.name} deleted.`);
    router.push("/app/team");
  }

  if (!configured) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="font-heading text-3xl text-foreground">Team</h1>
        <div className="mt-8 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border px-4 py-10 text-center">
          <CloudOff className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Accounts aren&apos;t configured</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            This deployment has no Supabase project connected, so teams aren&apos;t available.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-8">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading team…
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="font-heading text-3xl text-foreground">Sign in required</h1>
        <p className="mt-2 text-sm text-muted-foreground">Sign in to view this team.</p>
        <Button asChild size="sm" className="mt-4">
          <Link href={`/login?next=/app/team/${teamId}`}>Sign in</Link>
        </Button>
      </div>
    );
  }

  if (notFound || !team) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-8">
        <h1 className="font-heading text-3xl text-foreground">Team not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This team doesn&apos;t exist, or you&apos;re not a member of it.
        </p>
        <Button asChild variant="outline" size="sm" className="mt-4 gap-1.5">
          <Link href="/app/team">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to teams
          </Link>
        </Button>
      </div>
    );
  }

  const isOwner = team.role === "owner";

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <Link
        href="/app/team"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All teams
      </Link>

      <div className="mt-3 flex items-center gap-2">
        <h1 className="font-heading text-3xl text-foreground">{team.name}</h1>
        {isOwner && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Rename team"
            className="h-7 w-7 shrink-0"
            onClick={() => {
              setRenameValue(team.name);
              setRenameOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {members.length} member{members.length === 1 ? "" : "s"}
      </p>

      <section className="mt-6 space-y-3 rounded-xl border border-border bg-card p-6">
        <h2 className="text-sm font-semibold text-foreground">Members</h2>
        <ul className="space-y-2">
          {members.map((member) => (
            <li key={member.userId} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-foreground">
                {member.email}
                {member.userId === user?.id && <span className="text-muted-foreground"> (you)</span>}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                  {member.role === "owner" ? "Owner" : "Member"}
                </Badge>
                {isOwner && member.role !== "owner" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${member.email}`}
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    onClick={() => handleRemoveMember(member.userId)}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {isOwner && (
        <section className="mt-6 space-y-4 rounded-xl border border-border bg-card p-6">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Mail className="h-3.5 w-3.5" /> Invite a teammate
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Creates a one-time link you share yourself — SignalPrompt doesn&apos;t send the email.
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleInvite();
              }}
              placeholder="teammate@example.com"
              aria-label="Teammate's email"
            />
            <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} className="shrink-0">
              {inviting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Send invite"}
            </Button>
          </div>

          {invites.length > 0 && (
            <ul className="space-y-2 border-t border-border pt-3">
              {invites.map((invite) => (
                <li key={invite.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-muted-foreground">{invite.email}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Copy invite link for ${invite.email}`}
                      className="h-7 w-7"
                      onClick={() => copyInviteLink(invite.token)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Revoke invite for ${invite.email}`}
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => handleRevokeInvite(invite.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="mt-6 space-y-3 rounded-xl border border-destructive/40 bg-card p-6">
        <h2 className="text-sm font-semibold text-destructive">Danger zone</h2>
        {isOwner ? (
          <>
            <p className="text-sm text-muted-foreground">
              Deleting this team removes every member&apos;s access. Projects shared with it stay with
              their original owner. This can&apos;t be undone.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="gap-2 text-destructive hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete team
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete {team.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Every member loses access immediately. This can&apos;t be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={deleting}
                    onClick={handleDelete}
                    className="gap-1.5 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Delete team
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">You&apos;ll lose access to anything shared with this team.</p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" className="gap-2 text-destructive hover:text-destructive">
                  Leave team
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Leave {team.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You&apos;ll need a new invite link to rejoin.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    disabled={leaving}
                    onClick={handleLeave}
                    className="gap-1.5 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {leaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Leave team
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </section>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename team</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="team-rename">Team name</Label>
            <Input
              id="team-rename"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRename();
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRename} disabled={renaming || !renameValue.trim()}>
              {renaming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
