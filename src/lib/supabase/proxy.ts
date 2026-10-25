import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, SESSION_COOKIE, SESSION_LIMIT_MS } from "./config";

/** Routes that require a real, signed-in user — everything else stays public. */
const PROTECTED_PREFIXES = ["/app", "/settings"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Pure so the 1-hour boundary math is unit-testable without a real Supabase session. */
export function isSessionExpired(sessionStartCookie: string | undefined, now: number): boolean {
  if (!sessionStartCookie) return true;
  const startedAt = Number(sessionStartCookie);
  if (!Number.isFinite(startedAt)) return true;
  return now - startedAt > SESSION_LIMIT_MS;
}

function redirectTo(request: NextRequest, path: string, carryCookiesFrom: NextResponse): NextResponse {
  const url = new URL(path, request.url);
  const redirect = NextResponse.redirect(url);
  for (const cookie of carryCookiesFrom.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}

/**
 * Lets Playwright's local/CI webServer (tests/e2e against port 3100 — see
 * playwright.config.ts) reach /app and /settings as a guest, the same way
 * the pre-auth-gating test suite always did, so that suite's real product
 * coverage (generation, settings, version history, projects, etc.) doesn't
 * have to be rewritten against a real Supabase session. navigation.spec.ts's
 * own gating tests opt back out per-test (`x-e2e-bypass-auth: "0"`) to verify
 * the real redirect behavior.
 *
 * Triple-gated so it can never activate on a real deployment: the env var is
 * set only in playwright.config.ts (never in Vercel's project env vars);
 * even if it were, Vercel always sets VERCEL=1 on every deployment it runs —
 * a platform-set value a dashboard misconfiguration can't remove; and the
 * header alone (client-controlled, so not itself a security boundary) does
 * nothing without the env var already active.
 */
export function isE2ETestBypassActive(request: NextRequest): boolean {
  if (process.env.E2E_TEST_BYPASS_AUTH !== "1" || process.env.VERCEL) return false;
  return request.headers.get("x-e2e-bypass-auth") === "1";
}

/**
 * Refreshes the Supabase auth session cookie on every request, and — since
 * every app feature now requires a real signed-in user — gates /app and
 * /settings behind that session, including a hard 1-hour absolute limit
 * tracked by SESSION_COOKIE (set at sign-in, independent of Supabase's own
 * token refresh, so a session can't silently renew itself forever). See
 * isE2ETestBypassActive() for the one, tightly-scoped exception.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  if (isE2ETestBypassActive(request)) {
    return response;
  }

  if (!isSupabaseConfigured()) {
    if (isProtectedPath(pathname)) {
      return redirectTo(request, "/accounts-required", response);
    }
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  // Required by @supabase/ssr to actually refresh the session — do not remove.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!isProtectedPath(pathname)) {
    return response;
  }

  if (!user) {
    const next = encodeURIComponent(pathname + request.nextUrl.search);
    return redirectTo(request, `/login?next=${next}`, response);
  }

  const sessionStart = request.cookies.get(SESSION_COOKIE)?.value;
  if (isSessionExpired(sessionStart, Date.now())) {
    await supabase.auth.signOut();
    const next = encodeURIComponent(pathname + request.nextUrl.search);
    const redirect = redirectTo(request, `/login?next=${next}&reason=session_expired`, response);
    redirect.cookies.delete(SESSION_COOKIE);
    return redirect;
  }

  return response;
}
