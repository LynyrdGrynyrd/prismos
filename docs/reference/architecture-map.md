# Architecture map

Where each route lives, and how data moves. `npm run lint:docs` checks every path here.

## Routes

Every app page is a thin `page.tsx` that renders one component. The `(app)` layout wraps all of them in `composition/shell/AppShell.tsx` and `composition/providers/StoreProvider.tsx`. A page renders its static title itself, so it is in the first HTML, and wraps the data-driven component in `composition/providers/HydrationGate.tsx`, which shows a skeleton until the store has loaded. Detail pages, titled by the project's name, gate everything; methodology and MFA setup read no store and are not gated.

| Route | Component |
|-|-|
| `/` | `modules/onboarding/ui/LandingPage.tsx` |
| `/case-study` | `modules/onboarding/ui/CaseStudy.tsx`, given the flagship from the static sample data (`composition/demo/demo-materials.ts`), not the store; every number computed at render |
| `/dashboard` | `modules/portfolio/ui/PrismDashboard.tsx`; the route passes the first-visit strip, `composition/data/ui/DemoDataBanner.tsx` (U-18): over sample data or an empty portfolio until dismissed, with the dismissal in the settings slice |
| `/pipeline` | `modules/projects/ui/PipelinePageContent.tsx`; `?stage=`, `?type=` and `?status=` (the dashboard chart links) seed its filters, and Clear filters drops them |
| `/pipeline/[id]` | `modules/projects/ui/project-page/ProjectDetailView.tsx` |
| `/pipeline/[id]/prism` | `modules/prism/ui/PrismScoringView.tsx` |
| `/pipeline/[id]/financials` | `modules/financials/ui/FinancialModelingView.tsx` |
| `/pipeline/[id]/one-pager` | `modules/gates/ui/GateOnePager.tsx` (print view) |
| `/portfolio` | `app/(app)/portfolio/portfolio-page-content.tsx` |
| `/portfolio/review` | `modules/portfolio/ui/PortfolioReview.tsx` (print view) |
| `/ideas` | `modules/ideas/ui/IdeasPageContent.tsx` |
| `/scenarios` | `modules/scenarios/ui/ScenarioPageContent.tsx` |
| `/methodology` | `modules/methodology/ui/MethodologyHub.tsx` |
| `/methodology/[frameworkId]` | `modules/methodology/ui/FrameworkDetail.tsx` |
| `/settings` | `composition/settings/SettingsTabs.tsx` |
| `/sign-in`, `/sign-up` | `platform/auth/ui/SignInForm.tsx`, `platform/auth/ui/SignUpForm.tsx` (DB mode) |
| `/auth/mfa-setup` | `platform/auth/ui/MfaSetupDialog.tsx`, `platform/auth/ui/PasskeyEnrollDialog.tsx` (DB mode) |

The four `/pipeline/[id]` views each open with `modules/projects/ui/ProjectHeader.tsx`: the Pipeline link, the project name as the h1, the Project nav (Overview, PRISM, Financials, One-pager) and that page's actions. It is screen only; each view still handles an unknown id itself.

API routes: `app/api/dal/` (the DB-mode DAL over HTTP), `app/api/auth/[...all]/route.ts` (Better Auth), and `app/api/health/route.ts` and `app/api/ready/route.ts` (probes). `proxy.ts` sets the nonce CSP and, in DB mode, gates pages behind sign-in. `app/global-error.tsx` replaces the root layout when it fails, `instrumentation.ts` logs each server error as one JSON line, and `app/robots.ts` keeps the site out of search engines.

## Data flow

**Load.** `StoreProvider` installs a DAL from `composition/data/dal-factory.ts`: the localStorage DAL (`composition/data/dal-client.ts`) by default, or the API DAL (`composition/data/dal-api.ts`) when `NEXT_PUBLIC_AUTH_ENABLED` is set. Then it loads the slices. The localStorage DAL parses every record with its Zod schema (in DB mode the server DAL does), and `loadPrismData` re-derives each project's financials. Gate decisions that older versions stored inside a project become gate reviews on the localStorage DAL's first read (`upgradeLegacyGateDecisions`); migration `drizzle/0002_gate_decisions_to_reviews.sql` does the same in DB mode. Projects are read with `StoredPrismProjectSchema` (`modules/projects/model/prism-project.ts`), on load and on import: a killed project saved before G-05 with its kill date only in `archivedAt` gets it as `killedAt`. A post-launch review saved before G-06 has no review type: it reads as Final when its project is completed, else Initial (`withReviewType`); the localStorage DAL stores that answer on its first read, and migration `drizzle/0003_post_launch_review_type.sql` does the same in DB mode. Once the projects and portfolio settings are in, `rederivePrism` (`composition/store/rederive-prism.ts`) re-derives every PRISM result with the current Ps model; `reloadSharedData` does the same after an import or a reset, and `updatePsModel` after a Ps model change. Those results stay in the store until the next edit of a project saves them. Before loading, `StoreProvider` calls `seedFirstVisit` (`composition/demo/seed.ts`): on a browser's very first visit it imports the first demo set and writes it through `replaceAll`. Only then do the demo records (`composition/demo/demo-sets.ts`) load; code that only names a set uses `composition/demo/demo-set-index.ts`. DB mode is seeded only by `npm run db:seed`.

**Edit a project.** Component → slice action → `updateProject` in `modules/projects/state/prism-project-write.ts` (which refuses a stage move outside `allowedStageMoves`, `modules/projects/model/stage-gate-map.ts`: crossing a gate takes a recorded Go, going back a Recycle) → `settleProject` in `modules/projects/model/project-lifecycle.ts` (a stage change moves the gate, status dates are set, financials are re-derived, `updatedAt` is stamped) → the store updates → the save is queued. The queue writes through the DAL 750 ms after the last edit, and at once when the page hides.

**Record a gate decision.** `GateReviewForm` → `recordGateDecision` (`modules/gates/state/gate-review-slice.ts`). One producer pushes the review at the gate that closes the project's stage, applies the decision's effect through `editProject` (`decisionOutcome`, `modules/gates/model/decision-outcome.ts`: Go and Conditional Go open the next stage, Kill, Hold, Recycle to a chosen stage), and stores the project's state before and after with a snapshot of its gate ECV. Decision, gate and date are fixed once saved. Undo decision, on the latest review and behind a confirm (`GateReviewHistory`), calls `deleteGateReview`, which deletes it and puts the project back, its next gate date included; a review recorded before the app kept that state has no Undo. No review is taken on a killed or completed project, or while the project form is in edit mode. A Conditional Go carries at least one condition: an owner, a due date, and either Mark met or a customer qualification stage that meets it when reached (`modules/gates/model/gate-conditions.ts`). Until met, a condition shows on the form at the next Go or Conditional Go, which needs it marked met or restated (same id, new due date); `ConditionsBadge` (`modules/gates/ui/GateConditions.tsx`) flags overdue or open conditions on the pipeline. At Gates 2, 3 and 4 the form also asks the supply and vulnerability checklist (`modules/gates/model/supply-check.ts`, G-12): each question Yes, No or Not applicable with an optional note, never blocking the decision; the answers are stored on the review as `supplyCheck`, and the one-pager (`modules/gates/ui/GateOnePager.tsx`) prints the latest.

**Gate monitor (G-11).** `monitorProject` (`modules/gates/model/gate-monitor.ts`) reads a project a review can still decide against the snapshot of its latest Go or Conditional Go at its current gate, the plan, and returns signals: ECV or PI more than 20% below plan, ECV turned negative, Ps more than 0.10 below (7 of 7 then and now), PRISM score below 65, the next gate date or the review gate's projected date passed, overdue conditions, a Hold over 3 months, MRL lagging TRL. `GateMonitorCard` on the dashboard and `GateMonitorPanel` on the project page (`modules/gates/ui/GateMonitor.tsx`) show them with "Request gate review", which sets the project's `gateReviewRequestedAt`; the next recorded decision clears it and Undo puts it back.

**Record a post-launch review.** The project page asks for one (`PostLaunchBanner`) while an active project at post-launch has no Final review. `PostLaunchReviewForm` → `addPostLaunchReview` (`modules/gates/state/post-launch-review-slice.ts`) writes the review's actual launch date and hit-rate flag to the project through `editProject`; a Final review completes the project. The form starts the gate-approved ECV at `approvedBaseline` (`modules/gates/model/post-launch-review.ts`): the Gate 3 Go's snapshot, else the latest Go's. `settleProject` clears the post-launch flags when a project leaves post-launch.

**Save anything else** (ideas, gate reviews, scenarios, post-launch reviews, portfolio): the slice calls `persist()` from `modules/projects/state/prism-project-write.ts`, which hands the write to the DAL and reports a failure with a toast.

**Replace everything** (import, demo load, Start Fresh, Clear all): `replaceAll` in `composition/data/replace-all.ts`. It parses the snapshot (`composition/data/replace-all-snapshot.ts`) before anything is written, then calls the DAL's `replaceAll`. The localStorage DAL copies the raw keys, writes, re-reads every key strictly and puts the copies back on any error. DB mode posts to `app/api/dal/replace-all/route.ts` (director only), which runs every delete and insert in one transaction. Settings stay, except that Start Fresh and Clear all drop the OKRs (portfolio content, where buckets and gate templates are configuration); `forgetBrowserData` also removes the reviewer name and analytics (Start Fresh, Clear all). Every `prismos-*` key is listed once in `platform/storage/client-storage.ts`. Import files are read by `readImportFile` (`composition/data/read-import-file.ts`), which refuses one over 4 MB before reading it. Every caller opens `ReplaceAllDialog` (`composition/data/ui/ReplaceAllDialog.tsx`) first; on confirm, `applyReplaceAll` reloads the store from the DAL (no page reload) and toasts the counts. The first-visit strip's Load Sample Data button, shown over an empty portfolio, is a composition slot (`composition/data/ui/ExploreDemoData.tsx`): it loads the first demo set at once when the store is empty, and asks first otherwise.

**Export JSON** (`composition/data/import-export.ts`, envelope 1.1.0) holds projects, ideas, the portfolio with its settings, gate reviews, post-launch reviews, scenarios and this browser's analytics (revenue, gridlock threshold). Export first loads any of the lazily loaded entities not loaded yet. Import reads 1.1.0 and 1.0.0, whose newer parts come in empty and whose missing analytics leave this browser's as they are. Gate decisions that older files store inside projects become gate reviews (`fromLegacyGateDecision`, `modules/gates/model/legacy-gate-decision.ts`), and a post-launch review saved before G-06 gets its review type (`withReviewType`, `modules/gates/model/post-launch-review.ts`). `applyReplaceAll` sets imported analytics through the portfolio slice after the replace.

**CSV.** Import (`composition/data/csv-import.ts`) reads the template's 19 columns (`public/prismos-import-template.csv`) by header, in any order, parsed per RFC 4180. It refuses an export CSV (it has `id` and `ecv`), since JSON is the restore path, and turns `expected_revenue` into a year-0 cash flow so the PV derived on load equals it. Both CSV downloads go through `downloadCsv` (`shared/lib/download-csv.ts`), which adds a UTF-8 byte-order mark so Excel reads accented names.

**A key that cannot be read** (localStorage mode): the DAL records it (`getStorageFailures` in `composition/data/dal-client.ts`) and every write to it throws, so the unread value is never saved over. `StorageErrorBanner` (`composition/data/ui/StorageErrorBanner.tsx`, in `AppShell` on every page) offers "Download raw data" and "Reset this data", which keeps the records that parsed and unblocks the key. A test that stores unreadable data calls `resetStorageFailuresForTests()` afterwards. After its first save, the localStorage DAL asks the browser once to keep the site's storage (`navigator.storage.persist()`).

**DB mode** (experimental): the API DAL calls `app/api/dal/`, which uses the Drizzle DAL in `composition/data/dal-server.ts` (schema in `db/schema.ts`). It maps rows only through the field maps in `composition/data/db-codec/`. A row the schema rejects is dropped and logged with its entity, id and failing paths, never values.

## Adding stored data

**A field** on a stored record ships in one change with its column: the schema key, a nullable column in `db/schema.ts`, its own migration (`npx drizzle-kit generate --name add_<table>_<field>`) and a codec entry in `composition/data/db-codec/`. `composition/data/db-codec/__tests__/codec-parity.test.ts` fails until the codec has it. Its frozen list of fields with no column may shrink, never grow.

**An entity:**

1. A Zod schema in the owning module's `model/`; the type is `z.output` of it.
2. `DataAccessLayer` methods in `composition/data/dal.ts`: `list`, `listByProject` when it has a `projectId`, `get`, `create`, `update`, `delete`. Implement them in all three adapters; the localStorage key goes beside the others in `composition/data/dal-client.ts`.
3. A table in `db/schema.ts` with one migration, and a codec in `composition/data/db-codec/<entity>.ts` listed in the parity test's `CODECS`.
4. `app/api/dal/<entity>/route.ts` and `app/api/dal/<entity>/[id]/route.ts`, each checking `requirePermission` (`app/api/dal/_helpers.ts`).
5. Contract cases in `app/api/dal/__tests__/dal-contract.test.ts`. Its coverage test fails on an entity with none.
6. If the entity belongs to a project: `onDelete: 'cascade'` in the DB, the localStorage `projects.delete` deletes it too, and the store's `deleteProject` (`composition/store/index.ts`) drops it from the store.
7. It joins `ReplaceAllSnapshotSchema` (`composition/data/replace-all-snapshot.ts`) and the export envelope (`composition/data/import-export.ts`), where its key defaults to empty so older exports still import.

## Modules

The layout and its import rules are in `docs/architecture/adr-0001-modular-monolith.md`. Each module under `modules/` has `model/` (types, schemas, pure functions; lint stops it from importing state, UI or `composition/`), `state/` (its slice) and `ui/`. A module's `model/index.ts` and `state/index.ts` list what other modules may import. Cooper formulas: `modules/prism/model/prism-calculator.ts`, `modules/financials/model/financial-calculator.ts`. Portfolio math: `modules/portfolio/model/portfolio-analytics.ts`, `modules/scenarios/model/scenario-engine.ts`, `modules/scenarios/model/optimizer-milp.ts`. Bucket and OKR math: `modules/strategy/model/`.
