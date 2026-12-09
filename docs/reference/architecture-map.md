# Architecture map

Where each route lives, and how data moves. `npm run lint:docs` checks every path here.

## Routes

Every app page is a thin `page.tsx` that renders one component. The `(app)` layout wraps all of them in `components/shared/AppShell.tsx` and `components/providers/StoreProvider.tsx`.

| Route | Component |
|-|-|
| `/` | `components/landing/LandingPage.tsx` |
| `/dashboard` | `components/dashboard/PrismDashboard.tsx` |
| `/pipeline` | `components/pipeline/PipelinePageContent.tsx` |
| `/pipeline/[id]` | `components/pipeline/ProjectDetailView.tsx` |
| `/pipeline/[id]/prism` | `components/prism/PrismScoringView.tsx` |
| `/pipeline/[id]/financials` | `components/financials/FinancialModelingView.tsx` |
| `/pipeline/[id]/one-pager` | `components/pipeline/GateOnePager.tsx` (print view) |
| `/portfolio` | `app/(app)/portfolio/portfolio-page-content.tsx` |
| `/portfolio/review` | `components/portfolio/PortfolioReview.tsx` (print view) |
| `/ideas` | `components/ideas/IdeasPageContent.tsx` |
| `/scenarios` | `components/scenarios/ScenarioPageContent.tsx` |
| `/methodology` | `components/methodology/MethodologyHub.tsx` |
| `/methodology/[frameworkId]` | `components/methodology/FrameworkDetail.tsx` |
| `/settings` | `components/settings/SettingsTabs.tsx` |
| `/sign-in`, `/sign-up` | `components/auth/SignInForm.tsx`, `components/auth/SignUpForm.tsx` (DB mode) |
| `/auth/mfa-setup` | `components/auth/MfaSetupDialog.tsx`, `components/auth/PasskeyEnrollDialog.tsx` (DB mode) |

API routes: `app/api/dal/` (the DB-mode DAL over HTTP), `app/api/auth/[...all]/route.ts` (Better Auth), and `app/api/health/route.ts` and `app/api/ready/route.ts` (probes). `proxy.ts` sets the nonce CSP and, in DB mode, gates pages behind sign-in.

## Data flow

**Load.** `StoreProvider` installs a DAL from `lib/dal-factory.ts`: the localStorage DAL (`lib/dal-client.ts`) by default, or the API DAL (`lib/dal-api.ts`) when `NEXT_PUBLIC_AUTH_ENABLED` is set. Then it loads the slices. The localStorage DAL parses every record with its Zod schema (in DB mode the server DAL does), and `loadPrismData` re-derives each project's financials. In localStorage mode, demo data is seeded once, on the very first visit; DB mode is seeded only by `npm run db:seed`.

**Edit a project.** Component → slice action → `updateProject` in `store/prism-project-write.ts` → `settleProject` in `lib/project-lifecycle.ts` (a stage change moves the gate, status dates are set, financials are re-derived, `updatedAt` is stamped) → the store updates → the save is queued. The queue writes through the DAL 750 ms after the last edit, and at once when the page hides.

**Save anything else** (ideas, gate reviews, scenarios, post-launch reviews, portfolio): the slice calls `persist()` from `store/prism-project-write.ts`, which hands the write to the DAL and reports a failure with a toast.

**Replace everything** (import, Start Fresh, Clear all): `replaceSharedData` in `lib/shared-data-client.ts`.

**DB mode** (experimental): the API DAL calls `app/api/dal/`, which uses the Drizzle DAL in `lib/dal-server.ts` (schema in `db/schema.ts`).

## Pure logic

`lib/` holds pure functions; lint stops it from importing `store/` or `components/` (except `lib/shared-data-client.ts`). Cooper formulas: `lib/prism-calculator.ts`, `lib/financial-calculator.ts`. Portfolio math: `lib/portfolio-analytics.ts`, `lib/scenario-engine.ts`, `lib/optimizer-milp.ts`.
