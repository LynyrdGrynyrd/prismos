# PrismOS pre-launch check: 25 behind-the-page items

> Dated audit (history, not instructions). Run on 2026-12-09 against the production build of `claude/phase7-showcase`; report only, nothing was fixed in the run. Evidence files (`<audit-evidence>/...`) stayed in the audit session and are not in the repo. Commit hashes are remapped to the rewritten history.

## Scope
This is a report-only pre-launch check of PrismOS at /home/user/prismos (branch claude/phase7-showcase, HEAD 69250a1). It follows the copybook.page prompt "Pre-launch check: 25 behind-the-page items" (https://copybook.page/t/check-25-things-behind-the-scenes-before-shipping). The launch under review is a public demo link in localStorage mode: no auth env vars, all data in the visitor's browser, served by the Next 16.5.1 standalone server (for example on Vercel). Evidence comes from five sources: reading the code; read-only git over all 161 commits; `npm audit --omit=dev`; curl against the production build at http://localhost:3100; and three Playwright probes, each in a fresh isolated browser context. DB mode (Drizzle + libsql + Better Auth) is experimental and will not be deployed, so its findings have their own section. Items already in PLAN.md "Open issues" or "Decisions log" are marked known. Nothing in the repo was changed. Raw evidence is in <audit-evidence>/: headers.txt, api-probe.txt, npm-audit-prod.json, large-blobs.txt, probe-out/probe-result.json, probe-out/probe2-result.json, probe3-stdout.txt, and the scripts probe.js, probe2.js, probe3.js.

## The 25 items ("launch" = the localStorage demo)

| # | Item | Applies? | Result | Evidence |
|-|-|-|-|-|
| 1 | Secret keys server-side; none in frontend or git history | Yes | pass | Only .env.example is in the tree, and its values are placeholders (BETTER_AUTH_SECRET line 10 says "Generate: openssl rand -base64 32"). Only .env.example and .env.local.example were ever added in history; the old Clerk keys in 038f274 end in "..." (placeholders). A pattern scan of every added line in 161 commits (AWS, GitHub, OpenAI/Anthropic, Stripe/Clerk, Slack, Google, JWT, private keys, DB URLs with credentials, *SECRET= literals) found 0 hits. The only password literal is a throwaway test account (lib/__tests__/auth-sign-up.test.ts:31). The client chunk 3erqeztejj4t3.js names BETTER_AUTH_SECRET only inside Better Auth's env getter, with no value. Client env holds only NEXT_PUBLIC_AUTH_ENABLED and NEXT_PUBLIC_GIT_SHA. |
| 2 | Server-side auth on every endpoint; server-side input validation | Yes | pass (launch) / warn (DB) | api-probe.txt: as an anonymous caller, every /api/dal/* method answers 401, 405 or 501 (optimize stub), and /api/auth/* answers 503 "Auth not configured". Only /api/health and /api/ready answer 200. DB-mode writes are not validated (D3). |
| 3 | Row-level security / per-user data rules | No | N/A | Launch has no server DB; data lives in each browser's localStorage (lib/dal-client.ts:42-49). DB mode is single-tenant by design (view:all for every role) with one account. |
| 4 | Upload storage private, expiring links | No | N/A | Nothing is uploaded to a server. Import reads the file in the browser (DataManagementTab.tsx:75,103), and no app/api route reads formData or multipart. |
| 5 | Secure flags on login cookies | Launch: no login | pass | The only cookie is sidebar_state: a UI preference set by JS (components/ui/sidebar.tsx:93), SameSite=Lax, not sensitive. DB mode uses Better Auth's cookies: httpOnly, SameSite=lax, Secure on https (better-auth/dist/cookies/index.mjs:23-37). |
| 6 | No secrets in logs | Yes | pass | Shipped code has no console.log or debug calls. scripts/setup.ts:33 prints "(generated)", and env-check prints names only. |
| 7 | Spending caps on pay-per-use services | Hosting only | warn | No paid APIs are called; the AI features are copy-to-clipboard prompts (lib/prompt-generator.ts:4), and the CSP sets connect-src 'self'. Every HTML page is no-store and dynamic, and the image optimizer is live (F9). |
| 8 | Rate limits on sign-up, login, verification; AI caps | Launch: no auth, no AI | warn | There is no sign-up or login (503) and no AI calls. Nothing in the app limits request rates (grep for rateLimit and upstash finds nothing). See F9 and D4. |
| 9 | Upload size and file-type limits | Yes (client import) | fail | The inputs only filter by accept=".json"/".csv" (DataManagementTab.tsx:212,220), and no size is checked. An oversized import wipes the data (F1). |
| 10 | CAPTCHA; credits only after email verification | No | N/A | Launch has no sign-up (503). DB mode closes sign-up after the first account (lib/auth.ts:26-31); there is no email verification (D4). No credits exist. |
| 11 | Payment webhook signatures | No | N/A | `git grep -iE 'stripe\|paddle\|lemonsqueezy\|braintree\|paypal\|checkout'` and `'webhook'` over app, components, lib, store, hooks, db and package.json find nothing. |
| 12 | Process duplicate webhooks once | No | N/A | Same grep: no webhooks. |
| 13 | Trust only server-calculated prices | No | N/A | Same grep: no prices. |
| 14 | Test refunds, cancellations, failed charges | No | N/A | Same grep: no payments. |
| 15 | Revoke access when trials or subscriptions end | No | N/A | There are no subscriptions. |
| 16 | Error monitoring | Yes | warn | Nothing is wired up: no Sentry or similar, no instrumentation.ts, no onRequestError, no app/global-error.tsx. app/error.tsx:13 only calls console.error, and the CSP has no report-to (F8). |
| 17 | Daily backup and a tested restore | Launch: the user's export | warn | There is no server DB. The visitor's only backup is Export JSON, which leaves out gate reviews, scenarios and post-launch reviews (F11, known). Restoring with Import deletes everything first, so a failed restore loses all data (F1). DB mode has no backup docs (D5). |
| 18 | Alerts when scheduled jobs fail | No | N/A | grep for cron, schedule( and setInterval finds nothing, and there is no vercel.json. |
| 19 | External uptime monitor | Yes | warn | /api/health answers 200 with {"status":"ok","mode":"localStorage","authEnabled":false}. Nothing shows a monitor is set up (F8). |
| 20 | One-click ban of abusive accounts | No | N/A | Launch has no accounts. DB mode has one account and no admin plugin (lib/auth.ts:45-51). |
| 21 | Debug off; test accounts and data removed | Yes | warn | The build is production (nodeEnv production, 0 .map files, no console.log or debugger), and the demo data is deliberate. Left over: third-party logos (F2), live auth pages (F7), X-Powered-By (F5), and a tracked .observer.lock (F16). |
| 22 | Payments live; live keys and webhook secret | No | N/A | There are no payments. One env value that looks safe bricks the demo (F4). |
| 23 | 2FA on hosting, payment and DB dashboards | Hosting, GitHub, registrar | not checked | Owner dashboard step. |
| 24 | Domain and certificate auto-renew | Only with a custom domain | not checked | app/layout.tsx:30 hard-codes https://prismos.vercel.app as the OG URL (F14). |
| 25 | Dependency audit | Yes | pass (now) / warn (ongoing) | npm audit --omit=dev: 0 vulnerabilities across 247 prod deps. CI has no audit step and there is no Dependabot config (F17). |

## Findings: launch (localStorage demo)

Severity counts across launch and DB mode: 0 critical, 1 high, 3 medium, 21 low. Launch has 1 high, 2 medium and 15 low; DB mode has 1 medium and 6 low.

### F1. A failed JSON import deletes all existing data (medium, new)
- Evidence: lib/shared-data-client.ts:43-55 (replaceSharedData) deletes every post-launch review, gate review, scenario, idea and project before it writes the imports. lib/dal-client.ts:79-82 lets QuotaExceededError propagate. DataManagementTab.tsx:85-92 catches it, shows "Import failed." and returns, and nothing restores the old data.
- Probe 1 (importTest):
  - 10 projects before the import.
  - The import was a 12,639,896-byte export.
  - Console: "JSON import failed QuotaExceededError ... 'prismos-prism-projects' exceeded the quota".
  - 0 projects and 0 ideas afterwards, still 0 after a reload; /pipeline shows "No projects match your filters".
- Steps to reproduce:
  1. Settings > Data > Export JSON.
  2. Set one description to about 12M characters.
  3. Import the file.
  4. Reload /pipeline.
- Fix (not applied):
  - In replaceSharedData, wrap the deletes and writes in try/catch. On error, write back the existing* arrays read at lines 34-41, then rethrow.
  - Reject files over about 4 MB in handleImportJson and handleImportCsv.

### F2. 48 third-party company logos are tracked and served (medium, new; owner decision 2026-12-09: keep them)
- Evidence: `git ls-files public/logos | wc -l` gives 48. The files include goodyear.png, bridgestone.png, braskem.png, lg-chem.png and cornerstone/city-of-akron.png.
- A logo under /logos/investing/ returns 200 image/png.
- No code uses them: `git grep -E "/logos/|PIC_Logo|PC3_Logo|logo\.jpg"` over app, components, lib and data finds nothing.
- They came with the fork scaffold 038f274, together with public/PIC_Logo_Lockup.png, PC3_Logo.svg and logo.jpg (also unused, also served).
- Steps to reproduce: open any file under /logos/investing/.
- Fix proposed: `git rm -r public/logos public/PIC_Logo_Lockup.png public/PC3_Logo.svg public/logo.jpg`. Not applied: the owner keeps them.

### F3. Research PDFs remain in git history, and the demo links to the repo (high, known)
- Evidence: size-pack is 233.23 MiB, with 55 blobs over 1 MiB, all docs/research/sources/pdfs/*.pdf (about 254 MiB; large-blobs.txt).
- They include whole books (Cooper-2004-Winning-at-New-Products.pdf, Noble-2023-PDMA-Innovation-Handbook.pdf) and ITONICS-2024-* vendor material.
- They were added in 34a556a and untracked in ddc88bf; 0 are tracked at HEAD.
- Known: PLAN.md Open issues says "Rewrite before going public".
- New detail: the demo links to the repo from LandingPage.tsx:24,64,122,185 and the sidebar ("GitHub · v0.4.0", Sidebar.tsx:110). If the repo is public, copyrighted files are one click from the demo; if it is private, those links 404.
- Steps to reproduce: `git rev-list --objects --all | git cat-file --batch-check=... | awk '$3>1000000'`.
- Fix: run `git filter-repo --path docs/research/sources/pdfs --invert-paths` before making the repo public, or retarget the links until then.

### F4. NEXT_PUBLIC_AUTH_ENABLED=false turns auth on and bricks the demo (low, new)
- Evidence: six sites use truthiness checks: proxy.ts:59, lib/dal-factory.ts:20, store/dal-provider.ts:37, StoreProvider.tsx:42, Sidebar.tsx:94 and UserMenu.tsx:29.
- runtime-health.ts:22 uses === 'true' instead.
- So "false" makes every page require a session. get-session answers 503, every page redirects to /sign-in, and sign-in also answers 503. /api/health still says authEnabled:false.
- Also, .env.example lines 5 and 14 set PRISMOS_DB and NEXT_PUBLIC_AUTH_ENABLED uncommented, so pasting the file into a host's env switches the demo to DB mode.
- This is a code-read finding: no build was allowed.
- Fix:
  - Use one helper, `authEnabled = process.env.NEXT_PUBLIC_AUTH_ENABLED === 'true'`, at all six sites.
  - Comment out the two lines in .env.example.

### F5. Headers are missing HSTS and send X-Powered-By and a response x-nonce (low, new)
- Evidence (headers.txt): the CSP is otherwise strong (nonce with strict-dynamic, object-src none, base-uri, form-action, frame-ancestors none, XFO DENY, nosniff, Referrer-Policy, Permissions-Policy). style-src 'unsafe-inline' is a known decision (0.1). The gaps:
  - No Strict-Transport-Security; next.config.ts:7-17 does not set it.
  - X-Powered-By: Next.js is sent.
  - The nonce is echoed in a response header (proxy.ts:40). That is not needed: the layout reads the request header.
  - There is no report-to.
- Steps to reproduce: `curl -sI http://localhost:3100/dashboard`.
- Fix:
  - In next.config.ts, set poweredByHeader: false and add Strict-Transport-Security: max-age=63072000; includeSubDomains.
  - Drop proxy.ts:40 (check proxy.test.ts first).

### F6. Zod 4's JIT probe causes a CSP eval violation on every app page (low, new)
- Evidence: probe 1 recorded a "script-src blocked=eval" securitypolicyviolation from chunk 2p0clsulty3qf.js on all 15 app routes.
- The source is Zod's allowsEval, `try{return Function(""),!0}catch...` (node_modules/zod/v4/core/util.js:218).
- It is harmless today, but it will flood CSP reports once reporting is added.
- Fix: call `z.config({ jitless: true })` once at client start, for example in StoreProvider.

### F7. Sign-in, sign-up and MFA pages are live in the no-auth demo (low, new)
- Evidence: /sign-in, /sign-up (with an "Invite Token" field) and /auth/mfa-setup answer 200.
- Submitting POSTs to /api/auth/*, which answers 503, and the page shows "Sign in failed. Check your credentials." or "Sign up failed." (probe 1).
- Fix: call notFound() in those 3 pages when auth is off, using the F4 helper.

### F8. No error monitoring, uptime monitor or global-error boundary (low, new)
- Evidence: a grep for sentry, datadog, bugsnag, rollbar, otel, instrumentation and onRequestError finds nothing. There is no app/global-error.tsx, and app/error.tsx:13 only logs to the console. Errors happen in visitors' browsers and go unseen.
- Fix:
  - Point an external uptime check at /api/health and alert unless it returns 200 with mode localStorage.
  - Add app/global-error.tsx.

### F9. Hosting has no spend or abuse guard (low, new)
- Evidence: every HTML page is "Cache-Control: private, no-cache, no-store", because the nonce CSP forces per-request rendering, and proxy.ts runs on every page.
- The unused image optimizer is live: /_next/image?url=%2Ficon-512.png&w=640&q=75 answers 200, while remote URLs answer 400, so it is no SSRF risk.
- The app has no rate limit of its own.
- Fix:
  - Set `images: { unoptimized: true }` (no page uses next/image).
  - Set a host spend limit or alert and a firewall rate rule (owner step).

### F10. LGPL libvips and CC-BY caniuse-lite ship in the build and are not in the licence ledger (low, new)
- Evidence: the non-dev lockfile has MIT 245, Apache-2.0 20, ISC 15, BSD 5 and 0BSD 2. The exceptions:
  - @img/sharp-libvips-* 1.3.5 is LGPL-3.0-or-later.
  - @img/sharp-wasm32 is "Apache-2.0 AND LGPL-3.0-or-later AND MIT", with libvips compiled into the wasm (the statically linked case AGENTS.md rejects).
  - caniuse-lite is CC-BY-4.0.
- .next/standalone/node_modules/@img contains sharp-libvips-linux-x64, sharp-libvips-linuxmusl-x64 and sharp-wasm32.
- docs/architecture/dependency-audit.md logs none of them.
- Fix:
  - Log the decision.
  - Add `outputFileTracingExcludes: {'*': ['node_modules/@img/**','node_modules/sharp/**']}` together with the F9 change.

### F11. Export leaves out gate reviews, scenarios and post-launch reviews (low, known: H4)
- Evidence: lib/import-export.ts:5,55-65. The exported keys are _type, _version, exportedAt, projects, ideas and portfolio. Settings and analytics keys are not exported either.
- Fix: as in PLAN H4.

### F12. No notice that data lives only in this browser (low, new)
- Evidence: a grep for privacy, "this browser" and "stored locally" in app and components finds only the Clear All card (DataManagementTab.tsx:278,294). The app does not call navigator.storage.persist().
- Fix: add one sentence near the demo banner or the Export button: "Your data stays in this browser. Export JSON to keep a copy."

### F13. "Clear All" leaves the reviewer's name in storage (low, new)
- Evidence: the dialog promises "Permanently delete all portfolio data from this browser" (:278), but handleClearAll (:167-181) calls only replaceSharedData.
- prismos-reviewer-name (written by useIdeaReviewDraft.ts:24 and PostLaunchReviewForm.tsx:167) survives. Probe 3: the same 5 keys exist before and after, with reviewerNameStillStored: true.
- Fix: remove that key in handleClearAll, or add it to lib/client-storage.ts and call clearSharedPrismosData().

### F14. Indexing and share previews are not set up (low, new)
- Evidence: /robots.txt and /sitemap.xml answer 404.
- layout.tsx:30 hard-codes openGraph.url, with no metadataBase.
- twitter summary_large_image (:33) has no image.
- /methodology/<unknown> returns 200 "Page not found" without noindex (a soft 404), while /<unknown> returns 404 with noindex.
- Fix:
  - Decide on indexing and add app/robots.ts.
  - Set metadataBase to the real URL.
  - Use card "summary" until an image exists.

### F15. Commit metadata holds non-noreply emails (low, new)
- Evidence: `git log --all --format='%ae%n%ce' | sort -u` gives 3 addresses: 2 on real domains and 1 noreply (not reproduced here). They become public with the repo.
- Fix: if unwanted, apply a --mailmap in the planned rewrite.

### F16. A stray .observer.lock is tracked (low, new)
- Evidence: git ls-files lists it. It came from the fork scaffold 038f274, holds an observer-script note, and is not ignored.
- Fix: `git rm --cached .observer.lock` and add it to .gitignore.

### F17. No automated dependency advisory check (low, new)
- Evidence: .github/workflows/ci.yml runs harness:workflow, verify and e2e only, and there is no .github/dependabot.yml.
- Fix: add dependabot.yml (npm, weekly), or a CI step `npm audit --omit=dev --audit-level=high`.

### F18. Import JSON, Import CSV and Load Demo replace all data without a confirm step (low, known)
- Evidence: PLAN.md Open issues lists it. At HEAD, the only AlertDialog wraps Clear All (DataManagementTab.tsx:282-304). Combined with F1, one wrong file pick loses data.
- Fix: reuse the AlertDialog before replaceSharedData.

### Checked and passing
- No HTML injection: probe 2 imported names, descriptions and leads containing `<img onerror><script>`. Across 8 pages, 0 dialogs fired and 0 img elements were injected; the text was shown escaped. The only dangerouslySetInnerHTML is KaTeX on static formulas (MathDisplay.tsx:17).
- CSV export prefixes formula characters (import-export.ts:110-117).
- Corrupted localStorage does not crash any of 5 pages.
- /nonexistent answers 404 with noindex.
- Clickjacking is blocked.
- There are no third-party requests: connect-src 'self', and Vercel Analytics is opt-in (layout.tsx:68).
- Personal data (sponsor, lead, team, stakeholders, submittedBy, reviewer name) lives only in localStorage; the server keeps no state in this mode.
- /api/health discloses only version, nodeEnv, mode and authEnabled. That is acceptable, and it serves as the post-deploy guard that mode is localStorage.

## DB-mode findings (experimental, not deployed; code read only)

### D1. The first sign-up becomes director, so anyone can claim a fresh deployment (medium, known)
- Evidence: lib/auth.ts:26-31; the Decisions log entry "(6) first account becomes the director"; the Open issues note on the race.
- New detail: until the owner signs up, anyone who reaches a public DB-mode URL first becomes director. docs/self-hosting.md:10 does not mention this window.
- Fix: document "sign up before exposing the URL", or allow the first sign-up only for an email given in an env var.

### D2. Known auth gaps (low, known)
- The 2FA dialog sends password '', twoFactorRedirect is ignored, invites answer 501 (invites/route.ts:15), sign-up redirects to /, and the invite-token field remains. All are as in PLAN.md.

### D3. Unvalidated write bodies and an open redirect after sign-in (low, new)
- Unvalidated writes:
  - POST, PUT and PATCH pass `await req.json()` straight to the DAL (for example projects/route.ts:26-27, projects/[id]/route.ts:29-30).
  - lib/dal-server.ts runs Zod only on read (:82), and create (:193-217) does not parse.
  - Invalid rows are stored and then silently dropped from list() (:181). Bad JSON gives an unhandled 500.
- Open redirect:
  - SignInForm.tsx:53-54,69-70 calls `router.push(callbackUrl)`.
  - Next turns an external URL into a full navigation (navigate-reducer.js:34; app-router.js:254-261 location.assign), so /sign-in?callbackUrl=https://evil.example leaves the site after a real sign-in. javascript: URLs are blocked.
- Fix:
  - safeParse each write body against its schema in types/ and answer 400 on failure; return 400 on bad JSON.
  - Accept callbackUrl only when it starts with "/" and not "//" or "/\".

### D4. Rate limiting is per instance; no email verification (low, new)
- Evidence: lib/auth.ts sets no rateLimit or advanced.ipAddress. Better Auth's production defaults (create-context.mjs:173-176; rate-limiter/index.mjs:305-311):
  - memory storage;
  - 100 requests per 10 s;
  - sign-in and sign-up limited to 3 per 10 s.
- Memory storage is per instance, and without a trusted IP header everyone shares one bucket (rate-limiter/index.mjs:245).
- There is no requireEmailVerification.
- Fix: set `rateLimit: { storage: 'database' }` and `advanced.ipAddress.ipAddressHeaders`.

### D5. No backup or restore docs for SQLite or Turso (low, new)
- Evidence: a grep for backup, restore and snapshot in self-hosting.md, persistence.md and README.md finds nothing.
- Fix: document a daily `sqlite3 .backup` (or Turso point-in-time restore) and a test restore followed by db:migrate.

### D6. A missing BETTER_AUTH_URL silently sets the passkey rpID to "localhost" (low, new)
- Evidence: lib/auth.ts:12,47. env-check.ts runs only from start.js, which is broken (known), so the documented `node .next/standalone/server.js` path skips the check. A missing secret is still caught by Better Auth in production (create-context.mjs:42-43).
- Fix: throw at module load when the DB is configured and BETTER_AUTH_URL is unset.

### D7. Docker has no .dockerignore, so .env* enters the build context, and the image is broken (low, known)
- As in PLAN.md Open issues; there is still no .dockerignore at HEAD.

### DB mode: passing
- Every handler in 13 of the 14 app/api/dal route files checks auth (handler and check counts match per file); the 14th is the optimize stub, which returns a static 501.
- Drizzle parameterizes every query.
- Session cookies are httpOnly, SameSite=lax and Secure on https.
- TOTP secrets are encrypted (better-auth two-factor/index.mjs:188 symmetricEncrypt). docs/research/wiki/auth-security.md:65, which says they are plaintext, is out of date.

## Not checked
- Host, GitHub and registrar dashboards (items 7, 8, 19, 23, 24): spend caps, firewall, 2FA, production env vars, monitors, domain and certificate renewal. These are owner steps.
- HSTS on the Vercel domain: no outside network was allowed.
- Repo visibility, branch protection and secret scanning on GitHub: no network access.
- The devDependency audit: only --omit=dev was allowed, and dev deps are not shipped.
- Builds with other env values: F4 and D1-D7 are code reads, because no build was allowed.
- Browser eviction of localStorage (Safari): cannot be tested here.
- Load and abuse testing: the server is shared with other agents.
- Docker: it is known broken, and there is no daemon here.