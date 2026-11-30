import { test, expect, type Page, type Route } from "@playwright/test";

/**
 * Runs only against the "auth-*" projects, a separate local build (see
 * playwright.config.ts) whose NEXT_PUBLIC_SUPABASE_* values are fake but
 * truthy — just enough for AuthShell to render the real SignInForm/
 * SignUpForm instead of its "not configured" fallback (src/components/auth/
 * auth-shell.tsx checks those vars client-side at build time).
 *
 * Every test here mocks our own /api/auth/sign-in and /api/auth/sign-up
 * Route Handlers via page.route() — a genuine browser-initiated fetch(),
 * intercepted before it ever leaves the browser. No Supabase client, real
 * or fake, is ever actually invoked. (The forms originally called Server
 * Actions, which run Supabase calls inside the Next.js *server* process —
 * invisible to page.route(), which only sees browser-initiated requests.
 * An earlier version of this suite silently made real calls against
 * production Supabase instead of being intercepted; see
 * src/app/api/auth/sign-in/route.ts for the fix.)
 *
 * Error message text below matches the real documented GoTrue error-code
 * taxonomy (node_modules/@supabase/auth-js/.../error-codes.d.ts) — these
 * exact messages are what a real Supabase response would eventually
 * produce, which is why distinct wording per case is worth asserting
 * rather than one generic "shows an error" case. invalid_credentials was
 * additionally verified with a live, side-effect-free probe (wrong
 * password against a nonexistent user) before being used here.
 */

const SIGNIN_ENDPOINT = "**/api/auth/sign-in";
const SIGNUP_ENDPOINT = "**/api/auth/sign-up";

async function mockAuthResponse(page: Page, endpoint: string, body: Record<string, unknown>) {
  await page.route(endpoint, (route: Route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) })
  );
}

async function mockNetworkFailure(page: Page, endpoint: string) {
  await page.route(endpoint, (route: Route) => route.abort("failed"));
}

const alert = (page: Page) => page.locator('p[role="alert"]');

test.describe("sanity — the real forms actually render on this build", () => {
  test("/login shows the real sign-in form, not the \"not configured\" fallback", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByText("Accounts aren't configured")).not.toBeVisible();
  });

  test("/signup shows the real sign-up form, not the \"not configured\" fallback", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByText("Accounts aren't configured")).not.toBeVisible();
  });
});

test.describe("Google OAuth button", () => {
  // signInWithOAuth() navigates the tab itself to Supabase's own
  // /auth/v1/authorize endpoint — intercepted here (never actually reaches
  // Google) purely to confirm the right provider/redirect params were sent,
  // consistent with this file's zero-real-Supabase-traffic approach.
  async function interceptAuthorize(page: Page) {
    let requestUrl: URL | null = null;
    await page.route("**/auth/v1/authorize**", (route) => {
      requestUrl = new URL(route.request().url());
      // Fulfilling (not aborting) avoids an unhandled navigation-failed
      // console error for a URL that was never meant to really resolve.
      return route.fulfill({ status: 200, contentType: "text/plain", body: "" });
    });
    return () => requestUrl;
  }

  test("clicking it on /login requests Google OAuth via Supabase, with the right redirect", async ({ page }) => {
    const getUrl = await interceptAuthorize(page);
    await page.goto("/login");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(async () => expect(getUrl()).not.toBeNull()).toPass({ timeout: 5000 });
    const url = getUrl()!;
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toContain("/auth/callback");
  });

  test("clicking it on /signup requests Google OAuth via Supabase, with the right redirect", async ({ page }) => {
    const getUrl = await interceptAuthorize(page);
    await page.goto("/signup");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(async () => expect(getUrl()).not.toBeNull()).toPass({ timeout: 5000 });
    const url = getUrl()!;
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toContain("/auth/callback");
  });
});

const SIGNIN_ERROR_CASES: Array<{ errorCode: string; msg: string }> = [
  { errorCode: "invalid_credentials", msg: "Invalid login credentials" }, // verified against the real project
  { errorCode: "email_not_confirmed", msg: "Email not confirmed" },
  { errorCode: "user_banned", msg: "User is banned" },
  { errorCode: "over_request_rate_limit", msg: "Request rate limit reached" },
  { errorCode: "user_not_found", msg: "User not found" },
  { errorCode: "validation_failed", msg: "Invalid request body" },
  { errorCode: "email_address_invalid", msg: "Unable to validate email address: invalid format" },
  { errorCode: "bad_json", msg: "Could not parse request body as JSON" },
  { errorCode: "request_timeout", msg: "Request timed out" },
  { errorCode: "unexpected_failure", msg: "Unexpected failure, please check server logs for more information" },
  { errorCode: "email_provider_disabled", msg: "Email logins are disabled" },
  { errorCode: "captcha_failed", msg: "Captcha verification failed" },
];

test.describe("sign-in — every documented server error is surfaced to the user verbatim", () => {
  for (const { errorCode, msg } of SIGNIN_ERROR_CASES) {
    test(errorCode, async ({ page }) => {
      await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: msg });
      await page.goto("/login");
      await page.getByLabel("Email").fill("user@example.com");
      await page.getByLabel("Password").fill("whatever-password");
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(alert(page)).toHaveText(msg);
    });
  }
});

test.describe("sign-in — success, network failure, loading state", () => {
  test("a successful sign-in tries to redirect to /app, which then requires a real session", async ({ page }) => {
    // The mocked response proves the form correctly navigates to "next" (/app
    // by default) on success — it doesn't create a real Supabase session, so
    // src/lib/supabase/proxy.ts correctly bounces that follow-up request back
    // to /login?next=/app. That bounce is the expected, correct composition
    // of these two independently-tested pieces, not a bug.
    await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: null });
    await page.goto("/login");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("correct-password-123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/, { timeout: 10_000 });
  });

  test("a network failure shows a generic error rather than crashing or hanging", async ({ page }) => {
    await mockNetworkFailure(page, SIGNIN_ENDPOINT);
    await page.goto("/login");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("whatever-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(alert(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  test("the error clears on resubmission rather than persisting stale text", async ({ page }) => {
    await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: "Invalid login credentials" });
    await page.goto("/login");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(alert(page)).toBeVisible();

    await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: null });
    await page.getByRole("button", { name: "Sign in" }).click();
    // See the "tries to redirect to /app" test above for why /login?next= is correct here.
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/, { timeout: 10_000 });
  });

  test("the submit button shows a loading state and is disabled while the request is in flight", async ({
    page,
  }) => {
    await page.route(SIGNIN_ENDPOINT, async (route) => {
      await new Promise((r) => setTimeout(r, 1000));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: "Invalid login credentials" }) });
    });
    await page.goto("/login");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("whatever-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  });

  test("Enter in the password field submits the form", async ({ page }) => {
    await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: null });
    await page.goto("/login");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("correct-password-123");
    await page.getByLabel("Password").press("Enter");
    // See the "tries to redirect to /app" test above for why /login?next= is correct here.
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/, { timeout: 10_000 });
  });
});

const PASSWORD_TOO_SHORT = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => "a".repeat(n));
const PASSWORD_LONG_ENOUGH_LENGTHS = [8, 9, 10, 16, 32, 64, 128, 255, 256, 500];
const PASSWORD_CONTENT_VARIANTS = [
  { label: "8 spaces", value: " ".repeat(8) },
  { label: "unicode accented, 8 chars", value: "pàsswòrd" },
  { label: "emoji password", value: "🔒🔑🔐password" },
  { label: "leading/trailing whitespace preserved", value: "  pass12  " },
  { label: "tabs and newlines", value: "a\tb\nc\td123" },
];

test.describe("sign-up — password length validation runs entirely client-side (no network call under 8 chars)", () => {
  for (const password of PASSWORD_TOO_SHORT) {
    test(`"${password}" (${password.length} chars) is rejected without ever reaching the server`, async ({ page }) => {
      let serverWasCalled = false;
      await page.route(SIGNUP_ENDPOINT, (route) => {
        serverWasCalled = true;
        route.abort();
      });
      await page.goto("/signup");
      await page.getByLabel("Email").fill("user@example.com");
      await page.getByLabel("Password").fill(password);
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(alert(page)).toHaveText("Password must be at least 8 characters.");
      expect(serverWasCalled, "the server action must never be called for a too-short password").toBe(false);
    });
  }
});

test.describe("sign-up — passwords at or above the 8-character boundary reach the server", () => {
  for (const length of PASSWORD_LONG_ENOUGH_LENGTHS) {
    test(`${length} characters crosses the boundary and reaches the server`, async ({ page }) => {
      await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: "Password is too weak for this test fixture." });
      await page.goto("/signup");
      await page.getByLabel("Email").fill("user@example.com");
      await page.getByLabel("Password").fill("a".repeat(length));
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(alert(page)).toHaveText("Password is too weak for this test fixture.");
    });
  }

  for (const { label, value } of PASSWORD_CONTENT_VARIANTS) {
    test(`content variant: ${label}`, async ({ page }) => {
      await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: true });
      await page.goto("/signup");
      await page.getByLabel("Email").fill("user@example.com");
      await page.getByLabel("Password").fill(value);
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(page.getByText("Check your email")).toBeVisible();
    });
  }
});

const SIGNUP_ERROR_CASES: Array<{ errorCode: string; msg: string }> = [
  { errorCode: "user_already_exists", msg: "User already registered" }, // documented in GoTrueClient.js's own signUp() JSDoc
  { errorCode: "weak_password", msg: "Password should contain at least one character of each: abcdefghijklmnopqrstuvwxyz, ABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789" },
  { errorCode: "email_address_invalid", msg: "Unable to validate email address: invalid format" },
  { errorCode: "signup_disabled", msg: "Signups not allowed for this instance" },
  { errorCode: "over_email_send_rate_limit", msg: "Email rate limit exceeded" },
  { errorCode: "validation_failed", msg: "Invalid request body" },
  { errorCode: "bad_json", msg: "Could not parse request body as JSON" },
  { errorCode: "unexpected_failure", msg: "Unexpected failure, please check server logs for more information" },
  { errorCode: "identity_already_exists", msg: "Identity is already linked to another user" },
];

test.describe("sign-up — every documented server error is surfaced to the user verbatim", () => {
  for (const { errorCode, msg } of SIGNUP_ERROR_CASES) {
    test(errorCode, async ({ page }) => {
      await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: msg });
      await page.goto("/signup");
      await page.getByLabel("Email").fill("user@example.com");
      await page.getByLabel("Password").fill("a-valid-length-password");
      await page.getByRole("button", { name: "Create account" }).click();
      await expect(alert(page)).toHaveText(msg);
    });
  }
});

test.describe("sign-up — success paths, network failure, and loading state", () => {
  test("success requiring email confirmation shows the real entered email in the confirmation message", async ({
    page,
  }) => {
    await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: true });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("unique-signup-marker@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
    await expect(page.getByText(/unique-signup-marker@example\.com/)).toBeVisible();
  });

  test("the confirmation screen's \"Back to sign in\" link goes to /login", async ({ page }) => {
    await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: true });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
    await page.getByRole("link", { name: "Back to sign in" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("success with an immediate session (no confirmation required) detours through the plan-choice screen, which then requires a real session", async ({
    page,
  }) => {
    // Sign-up (unlike sign-in) goes through /app/welcome first so a brand-new
    // user can pick a plan before landing on their real destination — see
    // welcomeDetour() in sign-up-form.tsx. /app/welcome is itself under the
    // protected /app/* prefix, so with no real session (this test only mocks
    // the sign-up API response) the proxy bounces it to /login, same as the
    // sign-in describe block above, just with /app/welcome?next=/app as the
    // encoded destination instead of /app directly.
    await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: false });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fwelcome%3Fnext%3D%252Fapp$/, { timeout: 10_000 });
  });

  test("a network failure shows a generic error rather than crashing or hanging", async ({ page }) => {
    await mockNetworkFailure(page, SIGNUP_ENDPOINT);
    await page.goto("/signup");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(alert(page)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();
  });

  test("the submit button shows a loading state and is disabled while the request is in flight", async ({
    page,
  }) => {
    await page.route(SIGNUP_ENDPOINT, async (route) => {
      await new Promise((r) => setTimeout(r, 1000));
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ error: "too weak" }) });
    });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByRole("button", { name: "Creating account…" })).toBeDisabled();
  });

  test("Enter in the password field submits the form", async ({ page }) => {
    await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: true });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("user@example.com");
    await page.getByLabel("Password").fill("a-valid-length-password");
    await page.getByLabel("Password").press("Enter");
    await expect(page.getByText("Check your email")).toBeVisible();
  });
});

test.describe("navigation between sign-in and sign-up", () => {
  test("/login's \"Create one\" link goes to /signup", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: "Create one" }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });

  test("/signup's \"Sign in\" link goes to /login", async ({ page }) => {
    await page.goto("/signup");
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("AuthShell shows the correct title and subtitle on /login", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByText("Sync your prompts across devices.")).toBeVisible();
  });

  test("AuthShell shows a heading on /signup", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("accessibility and field correctness", () => {
  for (const path of ["/login", "/signup"]) {
    test(`${path} has no unlabeled icon-only controls`, async ({ page }) => {
      await page.goto(path);
      const unlabeled = await page.evaluate(() => {
        const controls = Array.from(document.querySelectorAll<HTMLElement>("button, a[href]"));
        return controls
          .filter((el) => {
            const text = (el.textContent ?? "").trim();
            if (text.length > 0) return false;
            const svg = el.querySelector("svg");
            if (!svg) return false;
            return !el.getAttribute("aria-label")?.trim() && !el.getAttribute("aria-labelledby");
          })
          .map((el) => el.outerHTML.slice(0, 120));
      });
      expect(unlabeled).toEqual([]);
    });
  }

  test("/login: Email is type=email with autocomplete=email, Password is type=password with autocomplete=current-password", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Email")).toHaveAttribute("autocomplete", "email");
    await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");
    await expect(page.getByLabel("Password")).toHaveAttribute("autocomplete", "current-password");
  });

  test("/signup: Password has autocomplete=new-password (not current-password) so password managers offer to generate one", async ({
    page,
  }) => {
    await page.goto("/signup");
    await expect(page.getByLabel("Password")).toHaveAttribute("type", "password");
    await expect(page.getByLabel("Password")).toHaveAttribute("autocomplete", "new-password");
  });

  test("the sign-in form is fully reachable and operable by keyboard alone", async ({ page }) => {
    await mockAuthResponse(page, SIGNIN_ENDPOINT, { error: null });
    await page.goto("/login");
    await page.getByLabel("Email").click();
    await page.keyboard.type("user@example.com");
    await page.keyboard.press("Tab");
    await page.keyboard.type("correct-password-123");
    const submitButton = page.getByRole("button", { name: "Sign in" });
    let guard = 0;
    while (!(await submitButton.evaluate((el) => el === document.activeElement)) && guard < 10) {
      await page.keyboard.press("Tab");
      guard += 1;
    }
    await page.keyboard.press("Enter");
    // See the sign-in success describe block above for why /login?next= is correct here.
    await expect(page).toHaveURL(/\/login\?next=%2Fapp$/, { timeout: 10_000 });
  });

  test("the sign-up form is fully reachable and operable by keyboard alone", async ({ page }) => {
    await mockAuthResponse(page, SIGNUP_ENDPOINT, { error: null, needsEmailConfirmation: true });
    await page.goto("/signup");
    await page.getByLabel("Email").click();
    await page.keyboard.type("user@example.com");
    await page.keyboard.press("Tab");
    await page.keyboard.type("a-valid-length-password");
    const submitButton = page.getByRole("button", { name: "Create account" });
    let guard = 0;
    while (!(await submitButton.evaluate((el) => el === document.activeElement)) && guard < 10) {
      await page.keyboard.press("Tab");
      guard += 1;
    }
    await page.keyboard.press("Enter");
    await expect(page.getByText("Check your email")).toBeVisible();
  });
});
