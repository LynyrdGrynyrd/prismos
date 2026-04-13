# PrismOS Codebase Audit

Date: 2026-04-10

## Summary

This audit focused on security, correctness, architecture, performance, and tooling quality for `/home/john/prismos`.

Baseline results:

- `npm install`: succeeded
- `npm run build`: succeeded
- `npx tsc --noEmit`: succeeded
- `npm run test`: 64 files, 1025 tests passed cleanly after jsdom/axe compatibility shims
- `npm run lint`: passed on the ESLint CLI after replacing deprecated `next lint`
- `npm audit`: reduced from 11 findings (6 moderate, 5 high) to 4 moderate findings, all in `drizzle-kit`'s `@esbuild-kit` chain

The highest-risk issues are not style problems. They are authorization gaps in DB mode, a data-integrity bug that can duplicate projects in the database, and continued storage of shared data in `localStorage` even when auth/database mode is enabled.

## Quick Wins Completed

- Removed the accidental DB `bulkCreate` replay path from [store/prism-storage.ts](/home/john/prismos/store/prism-storage.ts).
- Added permission-enforced DAL mutation routes for projects, ideas, gate reviews, scenarios, post-launch reviews, and portfolio writes.
- Restricted DAL settings access to an allowlisted key instead of arbitrary key reads/writes.
- Cleared shared PrismOS browser cache on sign-out in DB mode via [client-storage.ts](/home/john/prismos/lib/client-storage.ts) and [UserMenu.tsx](/home/john/prismos/components/auth/UserMenu.tsx).
- Removed DB-mode shared-data browser persistence and fallback across the PrismOS slices; DB mode now reloads shared data from the DAL instead of `localStorage`.
- Moved DB-mode import, demo-reset, and clear-all flows to DAL-backed replacement logic in [shared-data-client.ts](/home/john/prismos/lib/shared-data-client.ts).
- Added regression coverage for DB-mode shared-data hydration, DB-mode data-management UI flows, and route-level authorization checks.
- Consolidated the DAL contract in [lib/dal.ts](/home/john/prismos/lib/dal.ts), removed the duplicate interface from [lib/dal-server.ts](/home/john/prismos/lib/dal-server.ts), and aligned the local, API, and Drizzle implementations around the full `Portfolio` container shape.
- Tightened CSP by removing `unsafe-eval` and replacing inline script allowances with per-request nonces.
- Replaced deprecated `next lint` with the ESLint CLI.
- Fixed the noisy `vitest-axe` and jsdom test harness so the suite passes cleanly.
- Ran `npm audit fix`, which removed all previously reported high-severity advisories and left 4 moderate `drizzle-kit`-related findings.

## Findings

### 1. High: DB-mode project writes can duplicate the entire project set

Status: fixed

Evidence:

- [store/prism-storage.ts](/home/john/prismos/store/prism-storage.ts#L15) writes the full project array to `localStorage` and also calls `projects.bulkCreate(projects)` whenever the DAL is initialized.
- [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts#L246) calls `saveProjectsToStorage(state.prismProjects)` during add.
- [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts#L260) calls `saveProjectsToStorage(state.prismProjects)` during update.
- [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts#L291) calls `saveProjectsToStorage(state.prismProjects)` during delete.
- Those same mutations also call the specific DAL mutation (`create`, `update`, `delete`) immediately afterward.

Risk:

- In DB mode, add/update/delete can replay the entire current project array into the database via `bulkCreate`, then perform the point mutation again.
- The likely outcome is duplicate rows, integrity drift between local and server state, and hard-to-debug behavior after a few edits.

Recommended fix:

- Make `saveProjectsToStorage()` local-only and remove DAL writes from it entirely.
- Reserve `bulkCreate` for explicit seed/import/migration paths.
- Add DB-mode integration tests for add, update, and delete to assert row counts stay stable.

Effort: `S`

### 2. High: server-side authorization is effectively “any authenticated user can mutate”

Status: fixed

Evidence:

- [app/api/dal/_helpers.ts](/home/john/prismos/app/api/dal/_helpers.ts#L3) exposes both `requireAuth` and `requireDirector`.
- [app/api/dal/projects/route.ts](/home/john/prismos/app/api/dal/projects/route.ts#L21) protects project creation with `requireAuth`, not a role/permission check.
- [app/api/dal/projects/[id]/route.ts](/home/john/prismos/app/api/dal/projects/[id]/route.ts#L23) and [app/api/dal/projects/[id]/route.ts](/home/john/prismos/app/api/dal/projects/[id]/route.ts#L34) protect update/delete with `requireAuth`, not a role/permission check.
- [app/api/dal/settings/route.ts](/home/john/prismos/app/api/dal/settings/route.ts#L24) allows any authenticated user to write arbitrary settings keys.
- [lib/permissions.ts](/home/john/prismos/lib/permissions.ts#L1) defines a role/permission model that is not referenced by the app code.

Risk:

- In DB mode, `viewer` and `evaluator` users can mutate portfolio data through the server routes if they are authenticated.
- The app currently has a permissions model on paper but not at the actual trust boundary.

Recommended fix:

- Completed: enforce authorization at every DAL route based on explicit permission checks, not only “is signed in”.
- Completed: added route-level helpers `requirePermission` and `requireDirector`.
- Completed: locked down settings writes to an allowlist.
- Completed: added full API authorization matrix in [app/api/dal/__tests__/auth-matrix.test.ts](/home/john/prismos/app/api/dal/__tests__/auth-matrix.test.ts) — 112 tests covering `director`, `evaluator`, `viewer`, and unauthenticated callers against every DAL route and method.

Effort: `M`

### 3. High: DB mode still mirrors shared data into browser `localStorage`, and sign-out does not clear it

Status: fixed for the current shared-data slice and UI flows

Evidence:

- [store/prism-storage.ts](/home/john/prismos/store/prism-storage.ts#L15) always writes shared project data to `localStorage`, even when DAL is initialized.
- [store/prism-project-slice.ts](/home/john/prismos/store/prism-project-slice.ts#L193) falls back to `localStorage` in DB mode and also seeds/saves ideas and portfolio locally.
- [components/providers/StoreProvider.tsx](/home/john/prismos/components/providers/StoreProvider.tsx#L58) migrates from browser storage into the DB on first boot, reinforcing the browser copy as a long-lived data source.
- [components/auth/UserMenu.tsx](/home/john/prismos/components/auth/UserMenu.tsx#L26) signs out the Better Auth session but does not clear any persisted portfolio data.

Risk:

- Shared or previously used devices can retain portfolio and financial data after sign-out.
- DB mode can drift from the server of record because stale browser copies remain available as fallback input.
- This undermines the stated security posture of the authenticated mode.

Recommended fix:

- Completed: clear sensitive cached data on sign-out.
- Completed: remove shared-data browser persistence and fallback behavior in DB mode for the current PrismOS slice and import/reset paths.

Effort: `M`

### 4. Medium: CSP is too permissive for a production app

Status: mostly fixed

Evidence:

- [middleware.ts](/home/john/prismos/middleware.ts#L1) now generates a per-request nonce and applies a nonce-based CSP to app routes, including public auth pages.
- [middleware.ts](/home/john/prismos/middleware.ts#L18) now narrows stylesheet execution to `style-src 'self'` while allowing only inline style attributes via `style-src-attr 'unsafe-inline'`.
- [next.config.ts](/home/john/prismos/next.config.ts#L8) no longer ships a static `script-src 'unsafe-inline'` policy.

Risk:

- Static `script-src 'unsafe-inline'` and `unsafe-eval` materially reduce CSP’s value as an XSS mitigation.
- Residual CSP risk remains on inline style attributes because React/SVG components still rely on style props, but inline stylesheet blocks are no longer broadly allowed.
- This is especially hard to justify in an app that handles authenticated business data.

Recommended fix:

- Completed: removed `unsafe-eval`.
- Completed: replaced broad inline script allowances with per-request nonces in middleware.
- Completed: narrowed stylesheets to `style-src 'self'` and limited the remaining inline-style exception to `style-src-attr 'unsafe-inline'`.
- Remaining: evaluate whether the app's current inline style attributes can be reduced enough to drop `style-src-attr 'unsafe-inline'` as well.

Effort: `S`

### 5. Medium: auth gating is split across middleware, client guard, and API checks with inconsistent semantics

Status: fixed

Evidence:

- [lib/auth-session.ts](/home/john/prismos/lib/auth-session.ts#L1) now provides the shared verified-session lookup for DAL route helpers.
- [lib/auth-session-middleware.ts](/home/john/prismos/lib/auth-session-middleware.ts#L1) verifies middleware sessions through the Better Auth endpoint without importing the server auth bundle into the Edge runtime.
- [middleware.ts](/home/john/prismos/middleware.ts#L10) now verifies the Better Auth session instead of trusting raw cookie presence.
- [app/api/dal/_helpers.ts](/home/john/prismos/app/api/dal/_helpers.ts#L1) now uses that same shared helper for DAL route auth checks.
- [components/shared/AppShell.tsx](/home/john/prismos/components/shared/AppShell.tsx#L1) no longer wraps app routes in a client-side auth boundary.
- [middleware.test.ts](/home/john/prismos/middleware.test.ts#L1) covers missing-session, stale-cookie, valid-session, and matcher-bypass behavior.

Risk:

- Before this change, expired or invalid cookies could pass middleware and only fail later in the client or API layer.
- Residual risk remains in broader auth UX behavior, especially around signed-out state transitions and route-specific authorization coverage outside the currently tested paths.

Recommended fix:

- Completed: consolidated route protection around verified server-side session checks.
- Completed: removed the client-side auth guard from the active route path.
- Completed: added regression coverage for missing cookie, stale cookie, and valid session middleware behavior.
- Completed: expanded route-level authorization matrix coverage (112 tests, see Finding 2).
- Completed: added signed-out redirect regression coverage — `UserMenu` sign-out behavior and `SignInForm` callbackUrl redirect tests in [components/auth/__tests__/](/home/john/prismos/components/auth/__tests__/).
- Completed: fixed `SignInForm` to respect the `callbackUrl` search param set by middleware after successful sign-in (email and passkey paths).

Effort: `M`

### 6. Medium: DAL contracts have drifted across files

Status: fixed

Evidence:

- [lib/dal.ts](/home/john/prismos/lib/dal.ts#L14) defines the primary DAL interface.
- [lib/dal-server.ts](/home/john/prismos/lib/dal-server.ts#L1) now imports the shared `DataAccessLayer` contract instead of redeclaring it.
- [lib/dal-client.ts](/home/john/prismos/lib/dal-client.ts#L397) and [lib/dal-api.ts](/home/john/prismos/lib/dal-api.ts#L16) now implement the same async method surface as the server DAL.
- The portfolio contract is now consistent across all three layers: [lib/dal.ts](/home/john/prismos/lib/dal.ts#L53), [lib/dal-api.ts](/home/john/prismos/lib/dal-api.ts#L178), and [lib/dal-server.ts](/home/john/prismos/lib/dal-server.ts#L287) all model the full shared `Portfolio` container.
- [lib/__tests__/dal-contract.test.ts](/home/john/prismos/lib/__tests__/dal-contract.test.ts) now exercises the same behavior across localStorage, API-route-backed, and Drizzle DALs using shared fixtures and an in-memory libsql database.

Risk:

- The compiler no longer guarantees that local, API, and server DAL layers mean the same thing.
- Future refactors can break one implementation while leaving the others apparently valid.

Recommended fix:

- Completed: made [lib/dal.ts](/home/john/prismos/lib/dal.ts) the only DAL contract.
- Completed: removed the inline interface from [lib/dal-server.ts](/home/john/prismos/lib/dal-server.ts).
- Completed: normalized the portfolio/settings contract so local, API, and Drizzle DALs share one exact shape.
- Completed: added shared DAL contract tests across localStorage, API, and Drizzle adapters (21 tests in [lib/__tests__/dal-contract.test.ts](/home/john/prismos/lib/__tests__/dal-contract.test.ts)).
- Completed: fixed the API/Drizzle idea and review-route mismatches those contract tests surfaced (`promotedToProjectId` null normalization plus route-level support for full gate-review and post-launch-review listings).

Effort: `S`

### 7. Medium: the app is highly client-heavy, and some route bundles are already large

Status: mostly fixed

Evidence:

- The latest production build shows the major authenticated bundle hotspots have been cut substantially: `/portfolio` has dropped from `296 kB` to `167 kB`, `/pipeline/[id]/prism` from `345 kB` to `196 kB`, `/pipeline/[id]/financials` to `220 kB`, and `/scenarios` remains near `202 kB`.
- [app/(app)/layout.tsx](/home/john/prismos/app/(app)/layout.tsx) now scopes `StoreProvider` and `AppShell` to authenticated app routes instead of wrapping landing and auth pages globally.
- [components/providers/StoreProvider.tsx](/home/john/prismos/components/providers/StoreProvider.tsx#L44) no longer branches on pathname to special-case auth routes.
- [components/shared/AppShell.tsx](/home/john/prismos/components/shared/AppShell.tsx#L1) no longer runs client-side pathname bypass logic; route-group layout decides shell vs. non-shell rendering.
- [components/scenarios/ScenarioPageContent.tsx](/home/john/prismos/components/scenarios/ScenarioPageContent.tsx#L1) now lazy-loads `ScenarioMetrics`, keeping the heavy Recharts-based metrics panel out of the initial `/scenarios` client bundle.
- [components/scenarios/ScenarioProjectList.tsx](/home/john/prismos/components/scenarios/ScenarioProjectList.tsx#L1) now receives `activeProjects` as props instead of subscribing to the project store separately.
- [components/financials/FinancialModelingView.tsx](/home/john/prismos/components/financials/FinancialModelingView.tsx#L1) now lazy-loads the Fuzzy Pay-Off and Monte Carlo tabs instead of bundling those panels into the initial financials route payload.
- [components/financials/MonteCarloTab.tsx](/home/john/prismos/components/financials/MonteCarloTab.tsx#L1) now lazy-loads `MonteCarloHistogram`, keeping the Recharts dependency out of the route until simulation results are actually rendered.
- [components/prism/PrismScoringView.tsx](/home/john/prismos/components/prism/PrismScoringView.tsx#L1) now lazy-loads the PRISM charts, group-scoring workspace, and AI modal flows instead of shipping those secondary experiences in the initial route bundle.
- [app/(app)/portfolio/portfolio-page-content.tsx](/home/john/prismos/app/(app)/portfolio/portfolio-page-content.tsx#L1) now centralizes the portfolio route's store reads and lazy-loads the three visualization panels instead of bundling all charting/matrix code into the initial page load.
- The component tree contains a very large number of `'use client'` modules, including major route content and charts.

Risk:

- Large client bundles and global hydration increase startup cost, route transition cost, and complexity around state ownership.
- The current architecture limits how much Next.js can help with server rendering and code splitting.

Recommended fix:

- Completed: moved landing and auth pages out of the global app shell/store wrapper by splitting the App Router into `(public)` and `(app)` route groups.
- Completed: simplified `AppShell` and `StoreProvider` so they no longer need pathname-based client branching to bypass shell rendering.
- Completed: reduced `/scenarios` route JS from `317 kB` to `201 kB` by lazy-loading the metrics/chart panel and removing a duplicate project-store subscription.
- Completed: reduced `/pipeline/[id]/financials` route JS from `344 kB` to `220 kB` by lazy-loading the Fuzzy Pay-Off and Monte Carlo tab panels and deferring the histogram/Recharts chunk until a simulation result exists.
- Completed: reduced `/pipeline/[id]/prism` route JS from `345 kB` to `196 kB` by lazy-loading the Recharts panels, the group-scoring panel, and the AI prompt/rater modal flows so the base scoring route only ships the individual-workflow UI.
- Completed: reduced `/portfolio` route JS from `296 kB` to `167 kB` by centralizing route-level data reads and lazy-loading the strategic-buckets chart, newness/risk matrix, and bubble chart panels.
- Remaining: move more route shells and data-free layout pieces back to server components inside the heavy authenticated routes.
- Remaining: keep charting and interactive editors client-only, but isolate them behind smaller route-level boundaries.
- Remaining: profile Zustand subscriptions and split state access more aggressively where pages read large slices.

Effort: `L`

### 8. Low: baseline quality tooling has drift and blind spots

Status: mostly fixed

Evidence:

- [package.json](/home/john/prismos/package.json#L12) still uses deprecated `next lint`.
- The build warns about multiple lockfiles and an inferred workspace root outside the repo.
- [playwright.config.ts](/home/john/prismos/playwright.config.ts#L21) requires an already running dev server, which weakens repeatability in CI.
- [vitest.setup.ts](/home/john/prismos/vitest.setup.ts#L1) enables `vitest-axe`, but the test run emits repeated `HTMLCanvasElement.prototype.getContext` “not implemented” errors from jsdom/axe even though the suite passes.
- `npm audit` reported 11 vulnerabilities, including advisories affecting `next` and `vite` transitives.

Risk:

- CI and local gates can appear healthy while still carrying deprecated tooling, noisy test output, and dependency exposure.
- The noise in test output makes real accessibility regressions easier to miss.

Recommended fix:

- Completed: migrated linting to the ESLint CLI.
- Completed: fixed the workspace-root warning in Next config.
- Completed: made Playwright self-start the app in CI.
- Completed: patched the canvas and pseudo-element jsdom/axe gaps in the test environment.
- Completed: upgraded audited dependencies enough to remove all reported high-severity findings.
- Completed with accepted residual risk: evaluated the current `drizzle-kit` beta line, which removes the `@esbuild-kit` chain but requires a riskier ORM/tooling jump in this repo; keep the stable `drizzle-kit` line for now and accept the 4 moderate dev-tool advisories.

Effort: `S`

## Prioritized Backlog

### Quick wins

1. Done: remove DAL writes from [store/prism-storage.ts](/home/john/prismos/store/prism-storage.ts).
2. Done: enforce role/permission checks on DAL mutation routes.
3. Done: restrict settings access to an explicit allowlist.
4. Done: clear sensitive browser-cached data on sign-out in DB mode.
5. Done: tighten CSP by removing `unsafe-eval` and replacing inline script allowances with per-request nonces.
6. Done: replace `next lint` with the ESLint CLI.
7. Done: clean up the vitest jsdom/axe environment so passing tests are quiet.
8. Done with accepted residual risk: patch direct dependency vulnerabilities enough to remove all high-severity findings; 4 moderate `drizzle-kit` findings remain on the stable line, and the beta line was rejected as too risky for now.

### Medium refactors

1. Done: added full API authorization matrix — 112 tests across all routes, methods, and roles.
2. Done: added DAL contract tests that exercise the local, API, and Drizzle adapters against the same behavior-level expectations.
3. Done: added signed-out redirect and callbackUrl regression coverage for `UserMenu` and `SignInForm`; fixed the callbackUrl bug in `SignInForm`.

### Strategic work

1. Mostly done: moved public routes out of the global shell/store wrapper via `(public)` and `(app)` route groups, then reduced the heaviest authenticated routes by isolating charts, editors, and modal flows behind smaller client islands.
2. Remaining: continue rebalancing server/client boundaries inside authenticated routes where layout chrome or static explanatory content can move back to server components.
3. Remaining: revisit the store architecture to reduce global hydration and broad state coupling across unrelated route areas.

## Suggested Test Additions

- DB-mode integration test: add/update/delete project does not change row count unexpectedly.
- Done: DB-mode shared-data hydration does not read from browser storage when auth mode is enabled.
- Done: DB-mode data-management flows use DAL-backed replacement for demo load, clear-all, and start-fresh flows.
- Done: route-level authorization coverage now exists for project mutation permissions and settings-key restrictions.
- Done: middleware auth coverage now exists for missing cookie, stale cookie, valid session, and matcher exclusions.
- Done: API authorization matrix: `director`, `evaluator`, `viewer`, and unauthenticated against every DAL route and method (112 tests in [app/api/dal/__tests__/auth-matrix.test.ts](/home/john/prismos/app/api/dal/__tests__/auth-matrix.test.ts)).
- Done: Sign-out regression: DB-mode sign-out clears browser-cached shared data, redirects to /sign-in, and shows a success toast.
- Done: Auth flow regression: `SignInForm` reads `callbackUrl` from URL params after sign-in (email and passkey); `UserMenu` sign-out clears data only in DB mode.
- Done: Contract tests: local DAL, API DAL, and Drizzle DAL satisfy the same interface shape and semantics under shared fixtures (21 tests in [lib/__tests__/dal-contract.test.ts](/home/john/prismos/lib/__tests__/dal-contract.test.ts)).
