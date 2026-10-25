import { describe, expect, it } from "vitest";
import { parseSessionImport } from "./session-import";

describe("parseSessionImport", () => {
  it("rejects empty input", () => {
    const result = parseSessionImport("   ");
    expect("error" in result).toBe(true);
  });

  it("passes plain-text paste through unmodified", () => {
    const text = "You: hey\nChatGPT: hi there";
    const result = parseSessionImport(text);
    expect(result).toEqual({ text, format: "plain-text", messageCount: 0 });
  });

  it("parses a generic [{role, content}] array", () => {
    const raw = JSON.stringify([
      { role: "user", content: "What's the capital of France?" },
      { role: "assistant", content: "Paris." },
    ]);
    const result = parseSessionImport(raw);
    expect(result).toEqual({
      text: "User: What's the capital of France?\n\nAssistant: Paris.",
      format: "message-array",
      messageCount: 2,
    });
  });

  it("parses a {messages: [...]} wrapper", () => {
    const raw = JSON.stringify({ messages: [{ role: "user", content: "hi" }] });
    const result = parseSessionImport(raw);
    expect(result).toEqual({ text: "User: hi", format: "message-array", messageCount: 1 });
  });

  it("parses nested content parts (e.g. [{text: '...'}])", () => {
    const raw = JSON.stringify([{ role: "assistant", content: [{ text: "part one" }, { text: "part two" }] }]);
    const result = parseSessionImport(raw);
    expect(result).toEqual({
      text: "Assistant: part one\npart two",
      format: "message-array",
      messageCount: 1,
    });
  });

  it("parses ChatGPT's conversations.json mapping export", () => {
    const raw = JSON.stringify({
      title: "Test chat",
      mapping: {
        a: { message: { author: { role: "user" }, content: { parts: ["Hello"] }, create_time: 1 } },
        b: { message: { author: { role: "assistant" }, content: { parts: ["Hi there"] }, create_time: 2 } },
        root: { message: null },
      },
    });
    const result = parseSessionImport(raw);
    expect(result).toEqual({
      text: "User: Hello\n\nAssistant: Hi there",
      format: "chatgpt-mapping",
      messageCount: 2,
    });
  });

  it("orders ChatGPT mapping messages by create_time, not object key order", () => {
    const raw = JSON.stringify({
      mapping: {
        second: { message: { author: { role: "assistant" }, content: { parts: ["second"] }, create_time: 2 } },
        first: { message: { author: { role: "user" }, content: { parts: ["first"] }, create_time: 1 } },
      },
    });
    const result = parseSessionImport(raw);
    expect(result).toEqual({
      text: "User: first\n\nAssistant: second",
      format: "chatgpt-mapping",
      messageCount: 2,
    });
  });

  it("rejects recognized-but-unknown JSON shapes with a clear error", () => {
    const result = parseSessionImport(JSON.stringify({ foo: "bar" }));
    expect("error" in result).toBe(true);
  });

  it("rejects input over the size limit", () => {
    const huge = "a".repeat(200_001);
    const result = parseSessionImport(huge);
    expect("error" in result).toBe(true);
  });

  it("filters out messages with empty content", () => {
    const raw = JSON.stringify([
      { role: "user", content: "" },
      { role: "assistant", content: "real content" },
    ]);
    const result = parseSessionImport(raw);
    expect(result).toEqual({ text: "Assistant: real content", format: "message-array", messageCount: 2 });
  });
});
