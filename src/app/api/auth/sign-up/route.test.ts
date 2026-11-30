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
  return new Request("http://localhost/api/auth/sign-up", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const FLAT_USER = {
  id: "11111111-1111-1111-1111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "a@example.com",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("POST /api/auth/sign-up", () => {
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

  it("forwards a real Supabase error message verbatim (e.g. already registered)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    mockFetchOnce(400, { code: 400, error_code: "user_already_exists", msg: "User already registered" });
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "a-valid-password" }));
    const json = await res.json();
    expect(json).toEqual({ error: "User already registered" });
  });

  it("needsEmailConfirmation is true when Supabase returns a user with no session", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    mockFetchOnce(200, FLAT_USER); // no access_token/refresh_token present -> no session
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "a-valid-password" }));
    const json = await res.json();
    expect(json).toEqual({ error: null, needsEmailConfirmation: true });
  });

  it("sends emailRedirectTo through /auth/callback and the /app/welcome detour", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => FLAT_USER,
      text: async () => JSON.stringify(FLAT_USER),
    });
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("./route");

    await POST(req({ email: "a@example.com", password: "a-valid-password", next: "/app/team" }));

    const signUpCall = fetchSpy.mock.calls.find((call) => (call[0] as string).includes("/signup"))!;
    const redirectParam = new URL(signUpCall[0] as string).searchParams.get("redirect_to");
    expect(redirectParam).toContain("/auth/callback?next=");
    expect(decodeURIComponent(redirectParam!)).toContain("/app/welcome?next=");
    expect(decodeURIComponent(decodeURIComponent(redirectParam!))).toContain("/app/team");
  });

  it("falls back to /app when next isn't a safe internal path", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => FLAT_USER,
      text: async () => JSON.stringify(FLAT_USER),
    });
    vi.stubGlobal("fetch", fetchSpy);
    const { POST } = await import("./route");

    await POST(req({ email: "a@example.com", password: "a-valid-password", next: "https://evil.example.com" }));

    const signUpCall = fetchSpy.mock.calls.find((call) => (call[0] as string).includes("/signup"))!;
    const redirectParam = new URL(signUpCall[0] as string).searchParams.get("redirect_to");
    const decoded = decodeURIComponent(decodeURIComponent(redirectParam!));
    expect(decoded).toContain("/app/welcome?next=/app");
    expect(decoded).not.toContain("evil.example.com");
  });

  it("needsEmailConfirmation is false when Supabase returns an immediate session", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    mockFetchOnce(200, {
      access_token: "x",
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: "y",
      user: FLAT_USER,
    });
    const { POST } = await import("./route");

    const res = await POST(req({ email: "a@example.com", password: "a-valid-password" }));
    const json = await res.json();
    expect(json).toEqual({ error: null, needsEmailConfirmation: false });
  });
});
