/** Shared by /app/welcome (self-skip for an older account landing back on
 * this URL) and the sign-in form (decide whether this login is effectively
 * a brand-new account's first session, which should still see the
 * plan-choice screen even though it arrived via /login rather than /signup
 * or the email-confirmation link). One constant, one definition of "fresh",
 * so the two call sites can never silently disagree on the window. */
export const FRESH_ACCOUNT_WINDOW_MS = 5 * 60 * 1000;

export function isFreshAccount(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() <= FRESH_ACCOUNT_WINDOW_MS;
}
