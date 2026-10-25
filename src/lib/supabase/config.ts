/**
 * Central check for whether cloud persistence can be used at all. Every call site
 * that might touch Supabase checks this first and falls back to local-only storage
 * when it's false — the app must never claim cloud sync that isn't actually active.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Cookie that marks when the current session began. Checked by proxy.ts on every
 * request to /app and /settings: once it's older than SESSION_LIMIT_MS (or absent),
 * the session is force-signed-out — independent of Supabase's own token refresh,
 * so a session can't silently renew itself past the limit. Set by the sign-in and
 * sign-up Route Handlers on success.
 */
export const SESSION_COOKIE = "sp_session_start";
export const SESSION_LIMIT_MS = 60 * 60 * 1000;
