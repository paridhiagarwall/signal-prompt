"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Mic, FileText, Image as ImageIcon, FileUp, Hash, MessageSquareQuote, Import, Brain, X, Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FileDropZone } from "@/components/app/file-drop-zone";
import { SourceList } from "@/components/app/source-list";
import type { InputSourceType } from "@/lib/prompt-engine";
import { parseSessionImport } from "@/lib/session-import";
import { useWorkspaceStore } from "@/store/workspace-store";
import { useAuth } from "@/components/auth/auth-provider";
import { listProjects, type Project } from "@/lib/projects-library";
import { addProjectMemory, listProjectMemory, removeProjectMemory, type MemoryFact } from "@/lib/project-memory-library";
import { usePlanStatus } from "@/lib/use-plan-status";
import { PLANS } from "@/lib/plans";

const TABS: { value: InputSourceType | "session-import"; label: string; icon: typeof Mic }[] = [
  { value: "text", label: "Notes", icon: FileText },
  { value: "transcript", label: "Transcript", icon: MessageSquareQuote },
  { value: "session-import", label: "Import session", icon: Import },
  { value: "audio", label: "Audio", icon: Mic },
  { value: "image", label: "Screenshot", icon: ImageIcon },
  { value: "document", label: "Document", icon: FileUp },
  { value: "keywords", label: "Keywords", icon: Hash },
  { value: "existing-prompt", label: "Existing prompt", icon: FileText },
];

function sourceLabel(type: InputSourceType): string {
  switch (type) {
    case "keywords":
      return "Keywords";
    case "transcript":
      return "Transcript";
    case "existing-prompt":
      return "Existing prompt";
    default:
      return "Note";
  }
}

export function InputPanel() {
  const sources = useWorkspaceStore((s) => s.sources);
  const objective = useWorkspaceStore((s) => s.objective);
  const setObjective = useWorkspaceStore((s) => s.setObjective);
  const { status: planStatus } = usePlanStatus();
  // Lenient while the plan hasn't resolved yet — the real limit is enforced
  // server-side at generation time (generate-action.ts) regardless of what
  // this client-side nudge allows, so briefly over-permissive here is safe.
  const maxSources = planStatus?.planId ? PLANS[planStatus.planId].maxSources : Infinity;

  return (
    <div className="space-y-6">
      <ProjectMemoryPanel />

      <div className="space-y-2">
        <Label htmlFor="objective">What are you trying to get out of this?</Label>
        <Textarea
          id="objective"
          placeholder="e.g. Build a settings page that lets users manage notification preferences"
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          className="min-h-20"
        />
      </div>

      <div className="space-y-3">
        <Label>Source material</Label>
        <Tabs defaultValue="text">
          <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 bg-muted p-1">
            {TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5 text-xs">
                <tab.icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="text" className="mt-4">
            <TextSourceForm type="text" placeholder="Paste rough notes or an incomplete idea…" maxSources={maxSources} />
          </TabsContent>
          <TabsContent value="transcript" className="mt-4">
            <TextSourceForm
              type="transcript"
              placeholder="Paste a meeting transcript or minutes of meeting…"
              maxSources={maxSources}
            />
          </TabsContent>
          <TabsContent value="session-import" className="mt-4">
            <SessionImportForm maxSources={maxSources} />
          </TabsContent>
          <TabsContent value="audio" className="mt-4">
            <FileSourceForm
              type="audio"
              accept=".mp3,.wav,.m4a,.ogg"
              maxSizeMb={25}
              hint="MP3, WAV, M4A, or OGG — up to 25MB"
              descriptionPlaceholder="No transcription provider is configured — paste the transcript or describe what's in the recording…"
              maxSources={maxSources}
            />
          </TabsContent>
          <TabsContent value="image" className="mt-4">
            <FileSourceForm
              type="image"
              accept=".png,.jpg,.jpeg,.webp"
              maxSizeMb={10}
              hint="PNG, JPG, or WEBP — up to 10MB"
              descriptionPlaceholder="No vision provider is configured — describe the screenshot's layout and content…"
              imagePreview
              maxSources={maxSources}
            />
          </TabsContent>
          <TabsContent value="document" className="mt-4">
            <FileSourceForm
              type="document"
              accept=".pdf,.txt,.md,.docx"
              maxSizeMb={15}
              hint="PDF, TXT, MD, or DOCX — up to 15MB"
              descriptionPlaceholder="Paste the relevant text, or summarize what this document contains…"
              maxSources={maxSources}
            />
          </TabsContent>
          <TabsContent value="keywords" className="mt-4">
            <TextSourceForm
              type="keywords"
              placeholder="comma, separated, keywords, or, short, phrases"
              maxSources={maxSources}
            />
          </TabsContent>
          <TabsContent value="existing-prompt" className="mt-4">
            <TextSourceForm
              type="existing-prompt"
              placeholder="Paste a prompt you've already written, to refine or adapt it…"
              maxSources={maxSources}
            />
          </TabsContent>
        </Tabs>
      </div>

      <div className="space-y-3">
        <Label>
          Added sources ({sources.length}
          {Number.isFinite(maxSources) ? ` / ${maxSources}` : ""})
        </Label>
        <SourceList sources={sources} />
      </div>
    </div>
  );
}

function ProjectMemoryPanel() {
  const { user } = useAuth();
  const selectedProjectId = useWorkspaceStore((s) => s.selectedProjectId);
  const setSelectedProjectId = useWorkspaceStore((s) => s.setSelectedProjectId);
  const setProjectMemorySource = useWorkspaceStore((s) => s.setProjectMemorySource);

  const [projects, setProjects] = useState<Project[]>([]);
  const [facts, setFacts] = useState<MemoryFact[]>([]);
  const [factsLoading, setFactsLoading] = useState(false);
  const [newFact, setNewFact] = useState("");

  useEffect(() => {
    let cancelled = false;
    listProjects(user).then(({ data }) => {
      if (!cancelled) setProjects(data);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!selectedProjectId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFacts([]);
      setProjectMemorySource(null);
      return;
    }
    let cancelled = false;
    setFactsLoading(true);
    listProjectMemory(user, selectedProjectId).then(({ data }) => {
      if (cancelled) return;
      setFacts(data);
      setFactsLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // Re-run on project change (and once auth resolves); fact-level add/remove
    // updates `facts` directly without a refetch, so it's intentionally not a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProjectId, user]);

  useEffect(() => {
    setProjectMemorySource(facts.length > 0 ? facts.map((f) => `- ${f.content}`).join("\n") : null);
  }, [facts, setProjectMemorySource]);

  async function handleAddFact() {
    if (!selectedProjectId || !newFact.trim()) return;
    const { data, error } = await addProjectMemory(user, selectedProjectId, newFact);
    if (error || !data) {
      toast.error(error ?? "Couldn't save that.");
      return;
    }
    setFacts((prev) => [...prev, data]);
    setNewFact("");
  }

  async function handleRemoveFact(id: string) {
    const { error } = await removeProjectMemory(user, id);
    if (error) {
      toast.error(error);
      return;
    }
    setFacts((prev) => prev.filter((f) => f.id !== id));
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="project-select">Project</Label>
      <Select
        value={selectedProjectId ?? "none"}
        onValueChange={(v) => setSelectedProjectId(v === "none" ? null : v)}
      >
        <SelectTrigger id="project-select" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">No project</SelectItem>
          {projects.map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {projects.length === 0 && (
        <p className="text-xs text-muted-foreground">
          No projects yet —{" "}
          <Link href="/app/history" className="font-medium text-primary">
            create one from your saved prompts
          </Link>
          .
        </p>
      )}

      {selectedProjectId && (
        <div className="space-y-2 rounded-lg border border-border bg-stone/50 p-3">
          <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <Brain className="h-3.5 w-3.5" />
            Project memory ({facts.length})
          </p>
          <p className="text-xs text-muted-foreground">
            Facts remembered here are automatically included as context every time you
            generate a prompt in this project.
          </p>

          {factsLoading ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" /> Loading…
            </p>
          ) : (
            facts.length > 0 && (
              <ul className="space-y-1">
                {facts.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-start justify-between gap-2 rounded-md bg-background px-2 py-1.5 text-xs text-foreground"
                  >
                    <span className="min-w-0 flex-1 break-words">{f.content}</span>
                    <button
                      type="button"
                      aria-label={`Forget "${f.content}"`}
                      onClick={() => handleRemoveFact(f.id)}
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}

          <div className="flex gap-2">
            <Input
              value={newFact}
              onChange={(e) => setNewFact(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddFact()}
              placeholder="e.g. Our stack is Next.js and Supabase"
              className="h-8 text-xs"
            />
            <Button type="button" size="sm" disabled={!newFact.trim()} onClick={handleAddFact}>
              Remember
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TextSourceForm({
  type,
  placeholder,
  maxSources,
}: {
  type: InputSourceType;
  placeholder: string;
  maxSources: number;
}) {
  const [value, setValue] = useState("");
  const addSource = useWorkspaceStore((s) => s.addSource);

  function handleAdd() {
    if (!value.trim()) {
      toast.error("Add some content before attaching this source.");
      return;
    }
    if (useWorkspaceStore.getState().sources.length >= maxSources) {
      toast.error(`Your plan allows up to ${maxSources} sources per prompt — remove one, or upgrade for more.`);
      return;
    }
    const count = useWorkspaceStore.getState().sources.filter((s) => s.type === type).length + 1;
    addSource(type, `${sourceLabel(type)} ${count}`, value.trim());
    setValue("");
    toast.success("Source added.");
  }

  return (
    <div className="space-y-2">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="min-h-28"
      />
      <Button type="button" size="sm" onClick={handleAdd}>
        Add source
      </Button>
    </div>
  );
}

const FORMAT_LABELS: Record<string, string> = {
  "message-array": "chat export",
  "chatgpt-mapping": "ChatGPT export",
  "plain-text": "plain text",
};

function SessionImportForm({ maxSources }: { maxSources: number }) {
  const [value, setValue] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const addSource = useWorkspaceStore((s) => s.addSource);

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      setValue(typeof reader.result === "string" ? reader.result : "");
      setFileName(file.name);
    };
    reader.onerror = () => toast.error("Couldn't read that file.");
    reader.readAsText(file);
  }

  function handleAdd() {
    if (useWorkspaceStore.getState().sources.length >= maxSources) {
      toast.error(`Your plan allows up to ${maxSources} sources per prompt — remove one, or upgrade for more.`);
      return;
    }
    const result = parseSessionImport(value);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    const count = useWorkspaceStore.getState().sources.filter((s) => s.type === "transcript").length + 1;
    const label = fileName ?? `Imported session ${count}`;
    addSource(
      "transcript",
      label,
      result.text,
      fileName ? { name: fileName, size: new Blob([value]).size } : undefined
    );
    setValue("");
    setFileName(null);
    toast.success(
      result.messageCount > 0
        ? `Imported ${result.messageCount} messages (${FORMAT_LABELS[result.format]}).`
        : `Imported as ${FORMAT_LABELS[result.format]}.`
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Paste an exported chat session (ChatGPT&apos;s conversations.json, a JSON array of
        messages, or just the copied conversation text) — it&apos;s cleaned up into a readable
        transcript automatically.
      </p>
      <Textarea
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setFileName(null);
        }}
        placeholder="Paste JSON or plain conversation text here…"
        className="min-h-28 font-mono text-xs"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.txt"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
          Choose file (.json, .txt)
        </Button>
        <Button type="button" size="sm" onClick={handleAdd}>
          Add source
        </Button>
      </div>
    </div>
  );
}

function FileSourceForm({
  type,
  accept,
  maxSizeMb,
  hint,
  descriptionPlaceholder,
  imagePreview = false,
  maxSources,
}: {
  type: InputSourceType;
  accept: string;
  maxSizeMb: number;
  hint: string;
  descriptionPlaceholder: string;
  imagePreview?: boolean;
  maxSources: number;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const addSource = useWorkspaceStore((s) => s.addSource);

  function handleAdd() {
    if (!file) {
      toast.error("Choose a file first.");
      return;
    }
    if (!description.trim()) {
      toast.error("Add a short description — no automatic processing is configured for this file type.");
      return;
    }
    if (useWorkspaceStore.getState().sources.length >= maxSources) {
      toast.error(`Your plan allows up to ${maxSources} sources per prompt — remove one, or upgrade for more.`);
      return;
    }
    addSource(type, file.name, description.trim(), { name: file.name, size: file.size });
    setFile(null);
    setDescription("");
    toast.success("Source added.");
  }

  return (
    <div className="space-y-3">
      <FileDropZone
        accept={accept}
        maxSizeMb={maxSizeMb}
        hint={hint}
        file={file}
        onFile={setFile}
        onInvalid={(message) => toast.error(message)}
        imagePreview={imagePreview}
      />
      <Textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={descriptionPlaceholder}
        className="min-h-20"
      />
      <Button type="button" size="sm" onClick={handleAdd}>
        Add source
      </Button>
    </div>
  );
}
