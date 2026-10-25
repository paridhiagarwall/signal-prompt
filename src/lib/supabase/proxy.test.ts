import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** Defensive: covers both real client-library behaviors (network call or not)
 *  for an unauthenticated getUser() without actually hitting real Supabase. */
function stubNoSessionFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers(),
      json: async () => ({ code: 401, error_code: "not_authenticated", msg: "Auth session missing!" }),
      text: async () => "Auth session missing!",
    })
  );
}

function req(
  path: string,
  cookies: Record<string, string> = {},
  headers: Record<string, string> = {}
) {
  const request = new NextRequest(new URL(path, "http://localhost:3000"), { headers });
  for (const [name, value] of Object.entries(cookies)) {
    request.cookies.set(name, value);
  }
  return request;
}

describe("isProtectedPath / isSessionExpired", () => {
  it("treats /app and /settings (and their subpaths) as protected, everything else as public", async () => {
    const { isProtectedPath } = await import("./proxy");
    expect(isProtectedPath("/app")).toBe(true);
    expect(isProtectedPath("/app/history")).toBe(true);
    expect(isProtectedPath("/app/usage")).toBe(true);
    expect(isProtectedPath("/app/settings")).toBe(true);
    expect(isProtectedPath("/settings")).toBe(false); // retired route, see next.config.ts redirects()
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/templates")).toBe(false);
    expect(isProtectedPath("/pricing")).toBe(false);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/appearance")).toBe(false); // prefix collision guard
  });

  it("treats a missing session-start cookie as expired", async () => {
    const { isSessionExpired } = await import("./proxy");
    expect(isSessionExpired(undefined, Date.now())).toBe(true);
  });

  it("treats a malformed session-start cookie as expired", async () => {
    const { isSessionExpired } = await import("./proxy");
    expect(isSessionExpired("not-a-number", Date.now())).toBe(true);
  });

  it("is not expired just under the 1-hour mark", async () => {
    const { isSessionExpired } = await import("./proxy");
    const now = 1_000_000_000_000;
    const startedAt = now - (60 * 60 * 1000 - 1000);
    expect(isSessionExpired(startedAt.toString(), now)).toBe(false);
  });

  it("is expired just over the 1-hour mark", async () => {
    const { isSessionExpired } = await import("./proxy");
    const now = 1_000_000_000_000;
    const startedAt = now - (60 * 60 * 1000 + 1000);
    expect(isSessionExpired(startedAt.toString(), now)).toBe(true);
  });
});

describe("isE2ETestBypassActive", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is false with neither the env var nor the header set", async () => {
    const { isE2ETestBypassActive } = await import("./proxy");
    expect(isE2ETestBypassActive(req("/app"))).toBe(false);
  });

  it("is false with the header but no env var — a client can't turn this on by itself", async () => {
    const { isE2ETestBypassActive } = await import("./proxy");
    expect(isE2ETestBypassActive(req("/app", {}, { "x-e2e-bypass-auth": "1" }))).toBe(false);
  });

  it("is false with the env var but no header", async () => {
    vi.stubEnv("E2E_TEST_BYPASS_AUTH", "1");
    const { isE2ETestBypassActive } = await import("./proxy");
    expect(isE2ETestBypassActive(req("/app"))).toBe(false);
  });

  it("is true with both the env var and the header", async () => {
    vi.stubEnv("E2E_TEST_BYPASS_AUTH", "1");
    const { isE2ETestBypassActive } = await import("./proxy");
    expect(isE2ETestBypassActive(req("/app", {}, { "x-e2e-bypass-auth": "1" }))).toBe(true);
  });

  it("is false once VERCEL is set, even with the env var and header both present (the real deployment guard)", async () => {
    vi.stubEnv("E2E_TEST_BYPASS_AUTH", "1");
    vi.stubEnv("VERCEL", "1");
    const { isE2ETestBypassActive } = await import("./proxy");
    expect(isE2ETestBypassActive(req("/app", {}, { "x-e2e-bypass-auth": "1" }))).toBe(false);
  });
});

describe("updateSession", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("when Supabase isn't configured, sends protected-route visitors to /accounts-required without any network call", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/app"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/accounts-required");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("when Supabase isn't configured, leaves public routes alone", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubGlobal("fetch", vi.fn());
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/templates"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("when configured but no session exists, sends protected-route visitors to /login with a next= back to where they came from", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    stubNoSessionFetch();
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/app/history"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("next")).toBe("/app/history");
  });

  it("when configured, leaves public routes alone even with no session", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fake.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fake-anon-key");
    stubNoSessionFetch();
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/pricing"));
    expect(res.headers.get("location")).toBeNull();
  });

  it("the E2E test bypass lets a protected route through with no session and no network call at all", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("E2E_TEST_BYPASS_AUTH", "1");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/app", {}, { "x-e2e-bypass-auth": "1" }));
    expect(res.headers.get("location")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("the E2E test bypass env var alone, without the header, still redirects normally", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("E2E_TEST_BYPASS_AUTH", "1");
    const { updateSession } = await import("./proxy");

    const res = await updateSession(req("/app"));
    expect(res.headers.get("location")).toBe("http://localhost:3000/accounts-required");
  });
});
