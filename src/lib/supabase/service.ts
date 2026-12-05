/**
 * Server-only, service-role Supabase client — bypasses Row Level Security.
 * Used ONLY by the Razorpay webhook (src/app/api/razorpay/webhook/route.ts),
 * which has no signed-in user session (it's a server-to-server call from
 * Razorpay, authenticated by its own HMAC signature, not a cookie) and so
 * cannot use the ordinary per-request client in server.ts to update another
 * user's payments/user_plans rows. Every other part of this app deliberately
 * has no service-role key configured (see .env.example) — keep it that way;
 * don't reach for this client anywhere else.
 */
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

export function isServiceConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error("Service client is not configured. Check isServiceConfigured() before calling this.");
  }
  return createSupabaseClient<Database>(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
