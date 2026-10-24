/**
 * Central check for whether cloud persistence can be used at all. Every call site
 * that might touch Supabase checks this first and falls back to local-only storage
 * when it's false — the app must never claim cloud sync that isn't actually active.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
