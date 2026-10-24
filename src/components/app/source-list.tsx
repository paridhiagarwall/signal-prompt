"use client";

import { Mic, FileText, Image as ImageIcon, FileUp, Hash, MessageSquareQuote, X, Inbox } from "lucide-react";
import type { InputSource } from "@/lib/prompt-engine";
import { INPUT_SOURCE_LABELS } from "@/lib/prompt-engine";
import { useWorkspaceStore } from "@/store/workspace-store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const ICONS = {
  text: FileText,
  transcript: MessageSquareQuote,
  audio: Mic,
  image: ImageIcon,
  document: FileUp,
  keywords: Hash,
  "existing-prompt": FileText,
} as const;

export function SourceList({ sources }: { sources: InputSource[] }) {
  const removeSource = useWorkspaceStore((s) => s.removeSource);

  if (sources.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center">
        <Inbox className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
        <p className="text-sm text-muted-foreground">
          No source material yet. Add one above, or write your objective directly.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {sources.map((source) => {
        const Icon = ICONS[source.type];
        return (
          <li
            key={source.id}
            className="flex items-start gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
          >
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
              <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-foreground">{source.label}</p>
                <Badge variant="outline" className="shrink-0 text-[10px]">
                  {INPUT_SOURCE_LABELS[source.type]}
                </Badge>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                {source.fileName ? `${source.fileName} — ${source.content}` : source.content}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => removeSource(source.id)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={`Remove ${source.label}`}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
