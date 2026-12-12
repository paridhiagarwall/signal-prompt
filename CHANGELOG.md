# Changelog

Notable changes to SignalPrompt. Dates are when the PR merged to `main`.

## 2026-12-12

- **Docs: programmatic SEO pages gap.** `/templates/[slug]`, `/for/[provider]`, `robots.ts`, `sitemap.ts`, and `llms.txt` had been live since an earlier PR but were never added to README/PRD/BRD/ARCHITECTURE. (#87)
- **Docs: feature-gating gap.** Per-plan source limits (Free 3 / Pro 10 / Ultimate unlimited), category locking (6/15 free), template tier locking (6/12 free), version-history truncation (last 3 for Free), and the mid-cycle-switch confirmation were real, shipped, server/UI-enforced behavior with no mention anywhere in the docs. Added to README, PRD (FR-13/14/15), BRD, and ARCHITECTURE. (#87)
- **Removed dead `/app/payment-test` page.** Leftover Razorpay Standard Checkout smoke-test route; its own comment said to remove it once real checkout shipped. Unlinked anywhere in the app, used the legacy order-mode checkout props. (#88)
- **Docs: PRD non-goal wording.** "Automated paywall-conversion audit" read as if the topic was fully out of scope, contradicting a separate note that the one-time audit was already done. Scoped the non-goal to ongoing/automated tooling specifically. (#89)
- **Docs: `.env.example` clarity.** `RAZORPAY_KEY_ID`/`KEY_SECRET`'s comment called it "Standard Checkout" only — it's the same key pair Subscriptions uses too. (#90)
- **Fix: Pro-template CTA now locks correctly on its public detail page.** A signed-in Free user viewing a Pro template's `/templates/[slug]` page saw a normal, clickable "Use this template" button that just bounced them back from `/app` with a toast once clicked. Now shows the same disabled, lock-badged state `templates-browser.tsx`'s in-app card already did. Found during a content-accuracy review of the 22 SEO pages; also added `CHANGELOG.md` itself in the same PR. (#91)

---

*Started 2026-12-12. Earlier history is in the git log and PR list on GitHub.*
