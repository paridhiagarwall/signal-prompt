/**
 * Turns a pasted or uploaded AI chat session export into clean "Role: text"
 * transcript content, so it can be attached as a transcript source without
 * the user hand-cleaning a raw JSON export first. Pure, client- and
 * server-safe — no I/O.
 */

export type SessionImportFormat = "message-array" | "chatgpt-mapping" | "plain-text";

export interface SessionImportResult {
  text: string;
  format: SessionImportFormat;
  messageCount: number;
}

export interface SessionImportError {
  error: string;
}

interface SimpleMessage {
  role: string;
  content: string;
}

function roleLabel(role: string): string {
  const normalized = role.toLowerCase();
  if (normalized === "user") return "User";
  if (normalized === "assistant" || normalized === "model") return "Assistant";
  if (normalized === "system") return "System";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function renderMessages(messages: SimpleMessage[]): string {
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => `${roleLabel(m.role)}: ${m.content.trim()}`)
    .join("\n\n");
}

/** Generic `[{role, content}]` or `{messages: [...]}` — the most common
 * portable export/share shape (Claude, many third-party export tools). */
function tryMessageArray(data: unknown): SimpleMessage[] | null {
  const arr = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { messages?: unknown }).messages)
      ? (data as { messages: unknown[] }).messages
      : null;
  if (!arr) return null;

  const messages: SimpleMessage[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content ?? (item as { text?: unknown }).text;
    if (typeof role !== "string") return null;
    if (typeof content === "string") {
      messages.push({ role, content });
    } else if (Array.isArray(content)) {
      // Some exports nest content as parts: [{text: "..."}] or ["...", "..."]
      const text = content
        .map((part) => (typeof part === "string" ? part : (part as { text?: string })?.text ?? ""))
        .filter(Boolean)
        .join("\n");
      messages.push({ role, content: text });
    } else {
      return null;
    }
  }
  return messages.length > 0 ? messages : null;
}

/** ChatGPT's "Export data" conversations.json shape: a node graph in
 * `mapping`, each node holding a message with author.role and content.parts. */
function tryChatGptMapping(data: unknown): SimpleMessage[] | null {
  if (!data || typeof data !== "object") return null;
  const mapping = (data as { mapping?: unknown }).mapping;
  if (!mapping || typeof mapping !== "object") return null;

  type Node = {
    message?: {
      author?: { role?: string };
      content?: { parts?: unknown[] };
      create_time?: number | null;
    } | null;
  };

  const nodes = Object.values(mapping as Record<string, Node>);
  const withMessages = nodes
    .filter((n) => n.message?.author?.role && n.message.content?.parts)
    .sort((a, b) => (a.message?.create_time ?? 0) - (b.message?.create_time ?? 0));

  if (withMessages.length === 0) return null;

  const messages: SimpleMessage[] = withMessages.map((n) => ({
    role: n.message!.author!.role!,
    content: (n.message!.content!.parts ?? [])
      .map((p) => (typeof p === "string" ? p : ""))
      .filter(Boolean)
      .join("\n"),
  }));
  return messages;
}

const MAX_INPUT_CHARS = 200_000;

export function parseSessionImport(raw: string): SessionImportResult | SessionImportError {
  const trimmed = raw.trim();
  if (!trimmed) return { error: "Nothing to import — paste or upload a session export first." };
  if (trimmed.length > MAX_INPUT_CHARS) {
    return { error: `That's too large to import (${trimmed.length.toLocaleString()} characters, limit ${MAX_INPUT_CHARS.toLocaleString()}).` };
  }

  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    // Not JSON — treat as an already-readable pasted transcript, unmodified.
    return { text: trimmed, format: "plain-text", messageCount: 0 };
  }

  const chatgpt = tryChatGptMapping(data);
  if (chatgpt) {
    const text = renderMessages(chatgpt);
    if (!text) return { error: "That export parsed, but contained no readable message text." };
    return { text, format: "chatgpt-mapping", messageCount: chatgpt.length };
  }

  const generic = tryMessageArray(data);
  if (generic) {
    const text = renderMessages(generic);
    if (!text) return { error: "That export parsed, but contained no readable message text." };
    return { text, format: "message-array", messageCount: generic.length };
  }

  return {
    error: "Recognized this as JSON, but not a known chat export format. Paste the conversation as plain text instead.",
  };
}
