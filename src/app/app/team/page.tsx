"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CloudOff, Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/components/auth/auth-provider";
import { createTeam, listMyTeams, type Team } from "@/lib/supabase/teams-repo";

export default function TeamPage() {
  const { user, loading: authLoading, configured } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTeamName, setNewTeamName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (authLoading || !user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }
    let cancelled = false;
    listMyTeams().then(({ data, error }) => {
      if (cancelled) return;
      if (error) toast.error(`Couldn't load your teams: ${error}`);
      setTeams(data ?? []);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  async function handleCreateTeam() {
    if (creating || !newTeamName.trim()) return;
    setCreating(true);
    const { data, error } = await createTeam(newTeamName);
    setCreating(false);
    if (error || !data) {
      toast.error(error ?? "Couldn't create team.");
      return;
    }
    setTeams((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setNewTeamName("");
    toast.success(`Team "${data.name}" created.`);
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="font-heading text-3xl text-foreground">Team</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Share projects and prompts with the people you work with.
      </p>

      {!configured ? (
        <div className="mt-8 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border px-4 py-10 text-center">
          <CloudOff className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Accounts aren&apos;t configured</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            This deployment has no Supabase project connected, so teams aren&apos;t available.
          </p>
        </div>
      ) : authLoading ? (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking session…
        </p>
      ) : !user ? (
        <div className="mt-8 flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border px-4 py-10 text-center">
          <Users className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          <p className="text-sm font-medium text-foreground">Sign in to create or join a team</p>
          <Button asChild size="sm" className="mt-1">
            <Link href="/login?next=/app/team">Sign in</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="mt-8 space-y-1.5">
            <Label htmlFor="new-team-name">Team name</Label>
            <div className="flex gap-2">
              <Input
                id="new-team-name"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateTeam();
                }}
                placeholder="e.g. Marketing team"
              />
              <Button onClick={handleCreateTeam} disabled={creating || !newTeamName.trim()} className="shrink-0 gap-1.5">
                {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Create team
              </Button>
            </div>
          </div>

          <div className="mt-6">
            {loading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading your teams…
              </p>
            ) : teams.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center">
                <Users className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
                <p className="text-sm font-medium text-foreground">No teams yet</p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Create one above, or ask a teammate for their invite link.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {teams.map((team) => (
                  <li key={team.id}>
                    <Link
                      href={`/app/team/${team.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                    >
                      <span className="truncate text-sm font-medium text-foreground">{team.name}</span>
                      <Badge variant={team.role === "owner" ? "default" : "secondary"} className="shrink-0">
                        {team.role === "owner" ? "Owner" : "Member"}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
