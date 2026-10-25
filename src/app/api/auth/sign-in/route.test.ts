import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: () => [], set: () => {} }),
}));

function mockFetchOnce(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers(),
      json: async () => body,
      text: async () => JSON.stringify(body),
    })
  );
}

function req(body: unknown) {
  return new Request("http://localhost/api/auth/sign-in", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/auth/sign-in", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns the honest not-configured message without touching Supabase at all", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "whatever" }));
    const json = await res.json();

    expect(json).toEqual({ error: "Cloud accounts aren't configured in this deployment yet." });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects a malformed JSON body with 400, never reaching Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("./route");

    const res = await POST(req("not valid json"));
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    { email: 123, password: "x" },
    { email: "a@example.com", password: null },
    {},
  ])("rejects non-string email/password ($email, $password)", async (body) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("./route");

    const res = await POST(req(body));
    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("forwards a real Supabase error message verbatim", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    mockFetchOnce(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "wrong" }));
    const json = await res.json();
    expect(json).toEqual({ error: "Invalid login credentials" });
  });

  it("returns error: null on a real successful sign-in", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    mockFetchOnce(200, {
      access_token: "x",
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: "y",
      user: { id: "1", aud: "authenticated", email: "a@example.com" },
    });
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "correct" }));
    const json = await res.json();
    expect(json).toEqual({ error: null });
  });
});
