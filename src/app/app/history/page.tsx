"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Search, MoreVertical, Pencil, Copy, Trash2, FolderOpen, Loader2, AlertTriangle, Cloud, HardDrive } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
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
  PROMPT_CATEGORIES,
  PROMPT_CATEGORY_LABELS,
  TARGET_MODEL_LABELS,
  type GeneratedPrompt,
  type PromptCategory,
} from "@/lib/prompt-engine";
import { deletePrompt, duplicatePrompt, listPrompts, renamePrompt } from "@/lib/prompt-library";
import { useWorkspaceStore } from "@/store/workspace-store";
import { useAuth } from "@/components/auth/auth-provider";

export default function HistoryPage() {
  const router = useRouter();
  const loadSavedResult = useWorkspaceStore((s) => s.loadSavedResult);
  const { user, loading: authLoading } = useAuth();
  const [prompts, setPrompts] = useState<GeneratedPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<PromptCategory | "all">("all");
  const [deleteTarget, setDeleteTarget] = useState<GeneratedPrompt | null>(null);
  const [renameTarget, setRenameTarget] = useState<GeneratedPrompt | null>(null);
  const [renameValue, setRenameValue] = useState("");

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
    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const filtered = useMemo(() => {
    return prompts.filter((p) => {
      const matchesQuery = p.title.toLowerCase().includes(query.toLowerCase());
      const matchesCategory = category === "all" || p.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [prompts, query, category]);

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

  return (
    <div className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="text-xl font-semibold text-foreground">My prompts</h1>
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
            {PROMPT_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {PROMPT_CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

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
      ) : filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <FolderOpen className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <p className="text-sm font-medium text-foreground">
            {prompts.length === 0 ? "No saved prompts yet" : "No prompts match your search"}
          </p>
          <p className="text-sm text-muted-foreground">
            {prompts.length === 0
              ? "Generate a prompt and save it to see it here."
              : "Try a different search term or category."}
          </p>
          {prompts.length === 0 && (
            <Button size="sm" asChild className="mt-1">
              <Link href="/app">New prompt</Link>
            </Button>
          )}
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {filtered.map((prompt) => (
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
                      {TARGET_MODEL_LABELS[prompt.targetModel]}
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
    </div>
  );
}
