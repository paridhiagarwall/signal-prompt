"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Search, MoreVertical, Pencil, Copy, Trash2, FolderOpen, Loader2, AlertTriangle, Cloud, HardDrive, Plus, FolderInput, History, RotateCcw, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, FileEdit } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PROMPT_CATEGORY_GROUPS,
  PROMPT_CATEGORY_LABELS,
  formatTargetModelShort,
  type GeneratedPrompt,
  type PromptCategory,
} from "@/lib/prompt-engine";
import { deletePrompt, duplicatePrompt, listPrompts, movePrompt, renamePrompt, savePrompt } from "@/lib/prompt-library";
import { createProject, deleteProject, listProjects, renameProject, type Project } from "@/lib/projects-library";
import { listPromptVersions, type PromptVersion } from "@/lib/prompt-versions-library";
import { useWorkspaceStore, peekDraft, type DraftPreview } from "@/store/workspace-store";
import { useAuth } from "@/components/auth/auth-provider";
import { usePlanStatus } from "@/lib/use-plan-status";

export default function HistoryPage() {
  const router = useRouter();
  const loadSavedResult = useWorkspaceStore((s) => s.loadSavedResult);
  const resetWorkspace = useWorkspaceStore((s) => s.reset);
  const draftHydrated = useWorkspaceStore((s) => s.draftHydrated);
  const [draft, setDraft] = useState<DraftPreview | null>(null);

  useEffect(() => {
    // Gated on draftHydrated — reading localStorage before the signed-in
    // user is known would either return nothing (owner unresolved) or, if
    // read too early, risk another account's draft (see workspace-store.ts).
    if (!draftHydrated) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(peekDraft());
  }, [draftHydrated]);

  function discardDraft() {
    resetWorkspace();
    setDraft(null);
    toast.success("Draft discarded.");
  }
  const { user, loading: authLoading } = useAuth();
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const [deleteTarget, setDeleteTarget] = useState<GeneratedPrompt | null>(null);
  const [renameTarget, setRenameTarget] = useState<GeneratedPrompt | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [projects, setProjects] = useState<Project[]>([]);
  // My project > list of projects > sublist of prompts: null is the top-level
  // "My projects" list; "all" / "ungrouped" / a real project id drills into
  // that scope's sublist of prompts.
  const [view, setView] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectRenameId, setProjectRenameId] = useState<string | null>(null);
  const [projectRenameValue, setProjectRenameValue] = useState("");
  const [projectDeleteTarget, setProjectDeleteTarget] = useState<Project | null>(null);
  const [moveTarget, setMoveTarget] = useState<GeneratedPrompt | null>(null);
  const [moveProjectId, setMoveProjectId] = useState<string>("none");

  const [historyTarget, setHistoryTarget] = useState<GeneratedPrompt | null>(null);
  const [historyVersions, setHistoryVersions] = useState<PromptVersion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState<number | null>(null);
  const { status: planStatus } = usePlanStatus();
  const planId = planStatus?.planId ?? null;
  /** Last 3 for Free, unlimited for Pro/Ultimate — UI-only gate (own data,
   * already RLS-scoped to the user; no cost/security boundary to enforce
   * server-side here). See research/05-razorpay-implementation-spec.md §3. */
  const FREE_VERSION_HISTORY_LIMIT = 3;

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    // Syncs React state with the storage backend (localStorage or Supabase) on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    listPrompts(user).then(({ data, error }) => {
      if (cancelled) return;
      setPrompts(data);
      setLoadError(error);
      setLoading(false);
    });
    listProjects(user).then(({ data }) => {
      if (cancelled) return;
      setProjects(data);
    });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const projectName = (id: string | null | undefined) => projects.find((p) => p.id === id)?.name ?? null;

  // Raw (unfiltered) counts per project, for the top-level project cards.
  const counts = useMemo(() => {
    let ungrouped = 0;
    const byProject = new Map<string, number>();
    for (const p of prompts) {
      if (p.projectId) byProject.set(p.projectId, (byProject.get(p.projectId) ?? 0) + 1);
      else ungrouped += 1;
    }
    return { ungrouped, byProject };
  }, [prompts]);

  // If the project currently being viewed gets deleted out from under us,
  // fall back to the top-level "My projects" list rather than showing a
  // sublist for a project that no longer exists — derived during render so
  // it corrects itself the moment `projects` updates, no extra effect needed.
  const effectiveView =
    view && view !== "ungrouped" && !projects.some((p) => p.id === view) ? null : view;

  const viewBase = useMemo(() => {
    if (effectiveView === "ungrouped") return prompts.filter((p) => !p.projectId);
    if (effectiveView) return prompts.filter((p) => p.projectId === effectiveView);
    return prompts;
  }, [prompts, effectiveView]);

  const filtered = useMemo(() => {
    return viewBase.filter((p) => {
      const matchesQuery = p.title.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = category === "all" || p.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [viewBase, query, category]);

  const viewTitle = effectiveView === "ungrouped" ? "Ungrouped" : (projectName(effectiveView) ?? "Project");

  function openView(id: string) {
    setView(id);
    setQuery("");
    setCategory("all");
  }

  async function handleCreateProject() {
    // Guards against Enter-then-click (or a rapid double-press) firing this
    // twice before the first request resolves and clears the input — that
    // raced into two identically-named projects.
    if (creatingProject || !newProjectName.trim()) return;
    setCreatingProject(true);
    const { data, error } = await createProject(user, newProjectName);
    setCreatingProject(false);
    if (error || !data) {
      toast.error(error ?? "Couldn't create project.");
      return;
    }
    setProjects((prev) => [data, ...prev]);
    setNewProjectName("");
    toast.success(`Project "${data.name}" created.`);
  }

  async function confirmRenameProject() {
    if (!projectRenameId || !projectRenameValue.trim()) return;
    const { data, error } = await renameProject(user, projectRenameId, projectRenameValue);
    if (error) {
      toast.error(`Couldn't rename project: ${error}`);
    } else {
      setProjects(data);
      toast.success("Project renamed.");
    }
    setProjectRenameId(null);
  }

  async function confirmDeleteProject() {
    if (!projectDeleteTarget) return;
    const { data, error } = await deleteProject(user, projectDeleteTarget.id);
    if (error) {
      toast.error(`Couldn't delete project: ${error}`);
    } else {
      setProjects(data);
      // Prompts that were in this project are now ungrouped server/local-side —
      // reflect that without a full reload.
      setPrompts((prev) =>
        prev.map((p) => (p.projectId === projectDeleteTarget.id ? { ...p, projectId: null } : p))
      );
      toast.success("Project deleted. Its prompts are now ungrouped.");
    }
    setProjectDeleteTarget(null);
  }

  async function confirmMove() {
    if (!moveTarget) return;
    const targetId = moveProjectId === "none" ? null : moveProjectId;
    const { data, error } = await movePrompt(user, moveTarget.id, targetId);
    if (error) {
      toast.error(`Couldn't move prompt: ${error}`);
    } else {
      setPrompts(data);
      toast.success(targetId ? `Moved to "${projectName(targetId)}".` : "Removed from project.");
    }
    setMoveTarget(null);
  }

  async function openHistory(prompt: GeneratedPrompt) {
    setHistoryTarget(prompt);
    setExpandedVersion(null);
    setHistoryLoading(true);
    const { data, error } = await listPromptVersions(user, prompt.id);
    setHistoryVersions(data);
    setHistoryLoading(false);
    if (error) toast.error(`Couldn't load version history: ${error}`);
  }

  async function handleRestore(version: PromptVersion) {
    if (!historyTarget) return;
    const { data, error } = await savePrompt(user, { ...historyTarget, markdown: version.markdown });
    if (error || !data) {
      toast.error(error ?? "Couldn't restore that version.");
      return;
    }
    setPrompts((prev) => prev.map((p) => (p.id === data.id ? data : p)));
    toast.success(`Restored content from version ${version.version}.`);
    setHistoryTarget(null);
  }

  function reopen(prompt: GeneratedPrompt) {
    loadSavedResult(prompt);
    router.push("/app");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const { data, error } = await deletePrompt(user, deleteTarget.id);
    if (error) {
      toast.error(`Couldn't delete: ${error}`);
    } else {
      setPrompts(data);
      toast.success("Prompt deleted.");
    }
    setDeleteTarget(null);
  }

  async function confirmRename() {
    if (!renameTarget || !renameValue.trim()) return;
    const { data, error } = await renamePrompt(user, renameTarget.id, renameValue.trim());
    if (error) {
      toast.error(`Couldn't rename: ${error}`);
    } else {
      setPrompts(data);
      toast.success("Prompt renamed.");
    }
    setRenameTarget(null);
  }

  async function handleDuplicate(id: string) {
    const { data, error } = await duplicatePrompt(user, id);
    if (error) {
      toast.error(`Couldn't duplicate: ${error}`);
    } else {
      setPrompts(data);
      toast.success("Prompt duplicated.");
    }
  }

  function renderPromptList(list: GeneratedPrompt[]) {
    return (
      <ul className="space-y-3">
        {list.map((prompt) => (
          <li
            key={prompt.id}
            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3.5"
          >
            <button
              type="button"
              onClick={() => reopen(prompt)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">
                  {prompt.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px]">
                    {PROMPT_CATEGORY_LABELS[prompt.category]}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    {formatTargetModelShort(prompt.targetModel)}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    Updated {new Date(prompt.updatedAt).toLocaleDateString()}
                  </span>
                </span>
              </span>
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`Actions for ${prompt.title}`}>
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => {
                    setRenameTarget(prompt);
                    setRenameValue(prompt.title);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleDuplicate(prompt.id)}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setMoveTarget(prompt);
                    setMoveProjectId(prompt.projectId ?? "none");
                  }}
                >
                  <FolderInput className="h-3.5 w-3.5" />
                  Move to project
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openHistory(prompt)}>
                  <History className="h-3.5 w-3.5" />
                  Version history
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDeleteTarget(prompt)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 2xl:max-w-6xl">
      {effectiveView === null ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-foreground">My projects</h1>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                {user ? (
                  <>
                    <Cloud className="h-3.5 w-3.5" />
                    Synced to your account
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3.5 w-3.5" />
                    Saved locally in this browser — not synced to the cloud.{" "}
                    <Link href="/login" className="font-medium text-primary">
                      Sign in to sync
                    </Link>
                  </>
                )}
              </p>
            </div>
            <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={() => setManageOpen(true)}>
              <Plus className="h-4 w-4" />
              Create project
            </Button>
          </div>

          {draft && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3.5">
              <Link href="/app" className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <FileEdit className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">
                    Continue your draft
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {draft.objective.trim() ||
                      (draft.sourceCount > 0
                        ? `${draft.sourceCount} source${draft.sourceCount > 1 ? "s" : ""} added`
                        : draft.hasResult
                          ? "Generated prompt not yet saved"
                          : "Untitled")}
                  </span>
                </span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Discard draft"
                className="shrink-0 text-muted-foreground hover:text-destructive"
                onClick={discardDraft}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}

          {loading ? (
            <div className="mt-10 flex flex-col items-center gap-3 px-6 py-16 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Loading your prompts…</p>
            </div>
          ) : loadError ? (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-16 text-center">
              <AlertTriangle className="h-5 w-5 text-destructive" strokeWidth={1.5} />
              <p className="text-sm font-medium text-foreground">Couldn&apos;t load your prompts</p>
              <p className="max-w-xs text-sm text-muted-foreground">{loadError}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setLoading(true);
                  listPrompts(user).then(({ data, error }) => {
                    setPrompts(data);
                    setLoadError(error);
                    setLoading(false);
                  });
                }}
              >
                Try again
              </Button>
            </div>
          ) : prompts.length === 0 ? (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <FolderOpen className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <p className="text-sm font-medium text-foreground">No saved prompts yet</p>
              <p className="text-sm text-muted-foreground">Generate a prompt and save it to see it here.</p>
              <Button size="sm" asChild className="mt-1">
                <Link href="/app">New prompt</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {counts.ungrouped > 0 && (
                <li>
                  <button
                    type="button"
                    onClick={() => openView("ungrouped")}
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/50"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <span className="text-sm font-medium text-foreground">
                        Ungrouped <span className="font-normal text-muted-foreground">({counts.ungrouped})</span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              )}
              {projects.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => openView(p.id)}
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/50"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                        <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 text-sm font-medium text-foreground">
                        <span className="truncate">{p.name}</span>{" "}
                        <span className="font-normal text-muted-foreground">({counts.byProject.get(p.id) ?? 0})</span>
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setView(null)}
            className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" />
            My projects
          </button>
          <h1 className="mt-2 text-xl font-semibold text-foreground">
            {viewTitle} <span className="font-normal text-muted-foreground">({viewBase.length})</span>
          </h1>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search saved prompts…"
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={(v) => setCategory(v as PromptCategory | "all")}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {PROMPT_CATEGORY_GROUPS.map((group) => (
                  <SelectGroup key={group.label}>
                    <SelectLabel>{group.label}</SelectLabel>
                    {group.categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {PROMPT_CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <FolderOpen className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <p className="text-sm font-medium text-foreground">
                {viewBase.length === 0 ? `No prompts in ${viewTitle} yet` : "No prompts match your search"}
              </p>
              <p className="text-sm text-muted-foreground">
                {viewBase.length === 0
                  ? "Generate a prompt and save it here, or move one in using its own “Move to project” action."
                  : "Try a different search term or category."}
              </p>
            </div>
          ) : (
            <div className="mt-6">{renderPromptList(filtered)}</div>
          )}
        </>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this prompt?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `"${deleteTarget.title}" will be permanently removed from ${user ? "your account" : "this browser"}.`
                : ""}
              {" "}This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename prompt</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && confirmRename()}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button onClick={confirmRename}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!moveTarget} onOpenChange={(open) => !open && setMoveTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to project</DialogTitle>
          </DialogHeader>
          <Select value={moveProjectId} onValueChange={setMoveProjectId}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No project (ungrouped)</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMoveTarget(null)}>
              Cancel
            </Button>
            <Button onClick={confirmMove}>Move</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!historyTarget} onOpenChange={(open) => !open && setHistoryTarget(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Version history{historyTarget ? ` — ${historyTarget.title}` : ""}</DialogTitle>
          </DialogHeader>

          {historyLoading ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading history…
            </p>
          ) : historyVersions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No earlier versions — this prompt has only been saved once.
            </p>
          ) : (
            <ul className="space-y-2">
              {(planId === "free" ? historyVersions.slice(0, FREE_VERSION_HISTORY_LIMIT) : historyVersions).map(
                (v) => {
                const isCurrent = historyTarget?.version === v.version;
                const isExpanded = expandedVersion === v.version;
                return (
                  <li key={v.version} className="rounded-lg border border-border">
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        onClick={() => setExpandedVersion(isExpanded ? null : v.version)}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className="text-sm text-foreground">
                          Version {v.version}
                          {isCurrent && (
                            <Badge variant="outline" className="ml-2 text-[10px]">
                              Current
                            </Badge>
                          )}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(v.createdAt).toLocaleString()}
                        </span>
                      </button>
                      {!isCurrent && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0 gap-1.5"
                          onClick={() => handleRestore(v)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                      )}
                    </div>
                    {isExpanded && (
                      <pre className="max-h-56 overflow-auto whitespace-pre-wrap border-t border-border bg-stone/50 px-3 py-2 text-xs text-foreground">
                        {v.markdown}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {planId === "free" && historyVersions.length > FREE_VERSION_HISTORY_LIMIT && (
            <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-2 text-center text-xs text-muted-foreground">
              {historyVersions.length - FREE_VERSION_HISTORY_LIMIT} older version
              {historyVersions.length - FREE_VERSION_HISTORY_LIMIT === 1 ? "" : "s"} hidden —{" "}
              <Link href="/app/billing" className="font-medium text-primary">
                upgrade to see full history
              </Link>
              .
            </p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Projects</DialogTitle>
          </DialogHeader>

          <div className="flex gap-2">
            <Input
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateProject()}
              placeholder="New project name…"
              autoFocus
            />
            <Button
              size="icon"
              aria-label="Create project"
              disabled={!newProjectName.trim() || creatingProject}
              onClick={handleCreateProject}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {projects.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {projects.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                  {projectRenameId === p.id ? (
                    <Input
                      value={projectRenameValue}
                      onChange={(e) => setProjectRenameValue(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && confirmRenameProject()}
                      onBlur={confirmRenameProject}
                      autoFocus
                      className="h-8"
                    />
                  ) : (
                    <span className="truncate text-sm text-foreground">{p.name}</span>
                  )}
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Rename ${p.name}`}
                      onClick={() => {
                        setProjectRenameId(p.id);
                        setProjectRenameValue(p.name);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${p.name}`}
                      onClick={() => setProjectDeleteTarget(p)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!projectDeleteTarget} onOpenChange={(open) => !open && setProjectDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              {projectDeleteTarget ? `"${projectDeleteTarget.name}" will be deleted.` : ""} Its
              prompts are kept and become ungrouped — nothing is deleted except the project itself.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteProject}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
