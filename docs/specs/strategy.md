# Strategy: OKRs, strategic buckets and scorecards

This spec creates a new module, `strategy`, and puts it third in the ADR's model order: financials, projects, **strategy**, prism, gates, qualification, ideas, scenarios, portfolio, methodology, onboarding. Its model imports only the `financials` and `projects` model indexes. Every later module can then read objectives, bucket shares and scorecard totals. The module owns four things. (1) Objectives and key results, as records of their own, with a page to manage them and links from projects to key results. (2) Strategic buckets: the target editor, and an "actual" that becomes a share of resources remaining. (3) Cooper's Value-Based Scorecard. (4) The AI-adoption track: the SPARK scorecard and the RAPID process. Paths are TARGET paths after the ADR move (`modules/<m>/model|state|ui`, `composition/`). "Today" lines cite current paths. Changes reach `projects` (two enum values, one optional field, one financial-derivation rule), `portfolio` (the page cards and the review pack), `composition` (seeding, hydrate order, replace paths, DAL wiring) and `db/` plus `drizzle/` (new tables).

Sources: "Cooper C1-C18" are the feature candidates and N1-N36 the source inventory of the 2026-12-09 Cooper research, which P-12 commits as `docs/research/30-cooper-ai-era-2024-2026.md`. "UI" ids (C1, S3, K7, D2, ...), SM-, PERF- and F ids are findings in the 2026-12-09 review, in git history (`git show 80889d4:docs/architecture/review-2026-12-09/README.md`). Item ids: G- gates, P- PRISM and AI, S- strategy, X- platform, U- UX and showcase. "PLAN" ids (7A, 7C.4, Open issues, ...) name sections of the maintainer's working plan, which is not in the repo; each item restates what it needs. File paths and line numbers are as of commit 582e2ec, before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` gives each file's new path.

## Items

### S-01. Create the `strategy` module and move the bucket and OKR code into it
- Tier: 0
- Source: ADR 0001 ("New modules from the roadmap (for example `strategy` …) take a place in this order when their spec is written", adr-0001-modular-monolith.md:48); owner decision (full OKR management, bucket resource share, Cooper scorecards).
- Today: bucket and OKR code is spread across layers, and the module map sends all of it to `portfolio`, which is 8th in the order:
  - schemas: types/prism-portfolio.ts:16-32 (StrategicBucket), :89-100 (Okr); map row 312;
  - logic: lib/portfolio-analytics.ts:38-96 (calculateBucketAllocation), :467-479 (calculateOkrCoverage); lib/portfolio-balance.ts:39-61; map rows 265-266;
  - UI: components/portfolio/StrategicBucketsChart.tsx, OkrCoverage.tsx (map rows 98, 101); the bucket card in components/settings/PortfolioSettingsTab.tsx:88-124 (map row 148).
  - The map sends `PortfolioSettingsTab.tsx` to `modules/portfolio/ui/` but its test to `composition/settings/__tests__/` (rows 148 and 151).
- Change: one refactor commit after the main move, with no behavior change.
  - Add `modules/strategy/{model,state,ui}` and place it 3rd in the ADR list. Update the ADR text: the line at :44 drops "buckets, OKR coverage" from `portfolio`. Add the module to the per-module `no-restricted-imports` blocks and to `scripts/check-module-graph.mjs`.
  - Moves:
    - `StrategicBucketSchema` and `OkrSchema` go to `modules/strategy/model/strategic-buckets.ts` and `objectives.ts`. S-04 replaces `OkrSchema`. `PortfolioSettingsSchema` stays in `modules/portfolio/model/` and imports the bucket schema from `modules/strategy/model/index.ts`.
    - `calculateBucketAllocation` goes to `strategy/model/bucket-allocation.ts`, and `calculateOkrCoverage` to `strategy/model/okr-coverage.ts`. Their cases move out of `portfolio-analytics.test.ts`.
    - `portfolio-balance.ts` and its test become `strategy/model/bucket-balance.ts`.
    - `StrategicBucketsChart.tsx` and `OkrCoverage.tsx`, with their tests, go to `strategy/ui/`.
    - The bucket card leaves `PortfolioSettingsTab` and becomes `strategy/ui/BucketTargetsCard.tsx`, still rendered on the same tab until S-06 moves it. The tab's test sits beside its source in `modules/portfolio/ui/__tests__/`.
  - Stays put:
    - `updateBucketTargets` stays in the portfolio slice, because buckets persist on the portfolio record (store/prism-portfolio-slice.ts:179-194, :246-250).
    - `calculateEcvByEndMarket` and `EndMarketEcvChart` stay in `portfolio`.
- Data: none.
- UI: none (the screenshot sweep must be identical).
- Checks: `check-module-graph` reports 0 violations and 0 cycles with `strategy` at position 3. A lint fixture test fails when a file in `modules/strategy/model/` imports `modules/prism/model/index.ts`. Before the change the module does not exist, so the fixture test fails. The unit and e2e test counts are unchanged.
- Depends on: the ADR move.
- Effort: M

### S-02. Strategic bucket "actual" becomes the share of resources remaining
- Tier: 1. The demo's /portfolio and /portfolio/review show a negative share today.
- Source: owner decision 2026-12-09 ("strategic bucket 'actual' becomes resource share"); PLAN Open issues 7A (ECV share can go below 0 or above 100%; the bubble chart mixes dollars and person-days); UI review "A bucket share can go negative (-4%)" (ui-ux.md:262) and S3 (ui-ux.md:141).
- Today:
  - `calculateBucketAllocation` sums each bucket's ECV (lib/portfolio-analytics.ts:69) and divides by the matched total (:73, :85). It falls back to a count share when total ECV is 0 (:74, :82-83).
  - On the materials demo after re-derive, I ran the function on `DEMO_SETS[0]`: Incremental 33.5%, Adjacent 60.7%, Transformational 9.6%, Radical -3.9%. Radical is the on-hold Strain-Indicating Pigment at ECV -$807K.
  - The chart rounds the Radical share and labels it "-4%" (portfolio-page-content.tsx:85; StrategicBucketsChart.tsx:84). It extends the axis below 0 (:133, :168) and titles itself "Adjacent Is 26 Points Over Target" (:128-130).
  - The review pack prints the same chart (PortfolioReview.tsx:132).
  - Pipeline Balance (74%) reads the same shares (lib/portfolio-balance.ts:47; Phase2KpiCards.tsx:41). Its "Cooper bands" comment (Phase2KpiCards.tsx:83) credits Cooper with a PrismOS construct.
  - The scenario optimizer already treats a bucket fraction as a share of `resourcesRemaining` (lib/optimizer-milp.ts:94-103), so chart and optimizer disagree.
  - The default settings have no Radical bucket (store/prism-portfolio-slice.ts:34-53), so radical projects drop out without a word.
- Change (`strategy/model/bucket-allocation.ts`; `@see` Cooper, Edgett & Kleinschmidt 2001, Ch. 3):
  - Basis: `financials.resourcesRemaining`, the investment still to be made (types/prism-project.ts:313-320), which is also the PI denominator and the optimizer's basis. Cooper splits "resources" without naming a field, so the choice of field is a PrismOS convention.
    - Not the gate cost inputs (`devCost`, `commercializationCost`, `validationCost`, `feasibilityCost`): they include money already spent.
    - Not `plannedCostByStage` or `actualCostByStage`: optional, sparse, and they record past spend.
  - Projects counted: `isActiveProject`, minus `on-hold` (Open question 1), minus AI-adoption projects (S-12), and only those whose `innovationType` matches a bucket name (the rule today).
  - Units: `resourcesRemainingUnit` is `'dollars' | 'person-days'` (:320), and the two are never summed. The basis unit is dollars when any counted project uses dollars, otherwise person-days. Projects in the other unit are excluded and counted.
  - Share = bucket sum / basis total × 100, so it is always within 0-100. The count fallback is deleted. When the basis total is 0, every share is `null`.
  - Return type: `{ buckets: { bucketId, bucketName, targetPercent, actualPercent: number | null, projectCount, resources }[], unit, excluded: { onHold, aiAdoption, otherUnit, noBucket } }`.
  - With ECV out of the computation, the negative-ECV case is gone. Delete the negative-tick path and zero line (StrategicBucketsChart.tsx:132-135, :168) and the count-basis note (:131, :141-143).
  - The portfolio page stops precomputing `data` (portfolio-page-content.tsx:80-89); the chart reads the store, as the review pack does.
  - Pipeline Balance takes the same shares. A `null` share makes the balance `null`, and the tile is hidden, so an empty portfolio no longer shows "50%" (S3). The comment and `CITATIONS.strategicBuckets` say the balance score and its 50/80 bands are a PrismOS convention.
  - Fix the stale comment at InnovationTypePieChart.tsx:41-42.
  - Out of scope, flagged for scenarios: the optimizer's bucket rows sum across units too (optimizer-milp.ts:101).
- Data: no stored change.
- UI:
  - Title rule unchanged: name the bucket furthest from target when the gap is over 5 points, gap taken on the rounded share. Demo after the change: "Incremental Is 36 Points Under Target". Shares: Incremental 9% ($0.98M), Adjacent 60% ($6.90M), Transformational 31% ($3.60M), Radical 0% (only project on hold), of $11.48M. Pipeline Balance 59%.
  - Subtitle: "Share of resources remaining, dollars" (or "person-days").
  - Notes, only for exclusions that apply: "Excludes 1 on-hold project." / "Excludes 2 projects counted in person-days." / "Excludes 1 project whose innovation type has no bucket." / "Excludes 1 AI-adoption project."
  - Empty basis: the title is "No Active Project Has Resources Remaining", no plot is drawn, and the table shows "—".
  - The table adds a "Resources remaining" column (`formatResources`); the tooltip shows the amount.
  - The review pack prints the same chart, light.
- Checks:
  - Unit (each fails today): a project with negative ECV leaves every share within 0-100; on-hold is excluded and counted; a mix of units gives a dollar basis and counts the person-day projects; an all-person-day portfolio uses person-days; a 0 total gives `null` shares; shares sum to 100 ± 0.01; the materials fixture gives Incremental 8.5 ± 0.1.
  - Component, with vitest-axe: no tick below 0%; the subtitle and the exclusion notes render; the empty title renders with no SVG. Replace StrategicBucketsChart.test.tsx:72 (the negative-share case) and :111 (the ECV note).
  - Phase2KpiCards: with 0 projects there is no Pipeline Balance tile.
  - e2e: charts.spec.ts:34 expects the new subtitle and no "pipeline ECV" note; /portfolio/review contains no "-4%".
- Depends on: S-01; S-12 for the AI-adoption exclusion (S-02 ships without it, and S-12 adds it).
- Effort: M

### S-03. Remove the bucket color field and the settings swatch
- Tier: 2
- Source: PLAN Open issues 7A (bucket `color` ignored by every chart); UI review "Settings bucket swatches do not match the charts" (ui-ux.md:258).
- Today: `StrategicBucketSchema` requires `color` (types/prism-portfolio.ts:21-22). The default and demo buckets carry hex values (prism-portfolio-slice.ts:39-51; data/demo-materials.ts:1037-1040). Only the settings swatch reads the field (PortfolioSettingsTab.tsx:94-98); the charts use the `--viz-*` tokens.
- Change: delete `color` from the schema, the defaults, the demo data and the swatch. Zod strips the key from older stored records and imports, so no migration is needed. Charts keep the ChartFrame color rules.
- Data: the field is removed. Older exports still import.
- UI: each bucket row is its name and the % input.
- Checks: unit: parsing a bucket with `color: '#2563EB'` returns no `color` key. Component: the bucket card renders no element with an inline background color. vitest-axe.
- Depends on: S-01.
- Effort: S

### S-04. Objectives and key results become their own records
- Tier: 2
- Source: owner decision 2026-12-09 ("full OKR management: objectives, key results with targets and progress"); PLAN Open issues 7C.4 (no screen to create or edit OKRs).
- Today:
  - `Okr` is `{ id, objective, keyResults: string[] }` (types/prism-portfolio.ts:89-100), kept in `PortfolioSettings.okrs` (:125-126) and saved inside the portfolio record (prism-portfolio-slice.ts:179-194).
  - No action writes `okrs`. Only demo seeding (store/prism-project-slice.ts:108) and JSON import (lib/import-export.ts:37) supply them.
  - Projects link through `okrIds` (types/prism-project.ts:558-559). DB mode keeps settings as one JSON column (db/schema.ts:145), and its project mapper has no `okrIds`, so the links are lost there (lib/dal-server.ts:56-85).
- Change (`strategy/model/objectives.ts`; types come from `z.infer`):
  - Schemas:
    - `KeyResultSchema = z.object({ id, title: z.string().trim().min(1), unit: z.string(), baseline: z.number().nullable(), target: z.number().nullable(), current: z.number().nullable(), dueDate: IsoDate.nullable() })`
    - `ObjectiveSchema = z.object({ id, portfolioId, title: z.string().trim().min(1), owner: z.string(), period: z.string(), sortOrder: z.number().int(), keyResults: z.array(KeyResultSchema), createdAt, updatedAt })`
  - Progress (PrismOS convention; Cooper publishes no OKR method):
    - `keyResultProgress(kr)` is `null` unless baseline, target and current are all set and target ≠ baseline. Otherwise it is `clamp((current − baseline) / (target − baseline), 0, 1)`, which also covers targets below the baseline.
    - `objectiveProgress(o)` is the mean of the non-null key-result progress values, with a `measured` count; `null` when no key result is measured.
  - `objectivesFromLegacyOkrs(okrs, portfolioId, now)`:
    - Keeps each objective id, so existing `okrIds` still match.
    - Turns each string key result into `{ id: '<okrId>-kr-<n>', title, unit: '', baseline: null, target: null, current: null, dueDate: null }`.
  - DAL entity `objectives` (`list`, `get`, `create`, `update`, `delete`):
    - It lives in the `DataAccessLayer` interface, under the localStorage key `prismos-objectives`, in the server DAL, at `app/api/dal/objectives` and `[id]`, and in the DAL contract test.
    - Records are parsed once, at the DAL boundary.
  - Migration in `composition/data/`, run during hydrate: when `portfolio.settings.okrs` is non-empty and no objectives exist, write the converted objectives, then upsert the portfolio without `okrs`. `PortfolioSettingsSchema` keeps `okrs` as an optional legacy input that nothing writes.
  - State, `strategy/state/objective-slice.ts`: `objectives`, `loadObjectives`, `addObjective`, `updateObjective(id, edit)` (an Immer callback) and `deleteObjective(id)`. Deleting an objective removes its id and its key-result ids from every linked project through the store's `updatePrismProject` (which applies `settleProject`). The slice reaches it with `get()`, typed by `import type` of the root store, so `strategy/state` imports nothing from `projects/state`.
- Data:
  - DB, one migration per new table:
    - `objectives`: id pk, portfolioId, title, owner, period, sortOrder int, createdAt int, updatedAt int.
    - `keyResults`: id pk, objectiveId fk cascade, title, unit, baseline real, target real, current real, dueDate text, sortOrder int.
    - The server DAL nests the key results.
  - Projects: an `okrIds` column, text holding a JSON array like `tags`, unless X- adds it with the dropped fields; `keyResultIds` comes from S-07. Migrate a copy of an older database (AGENTS DB rule).
  - Export envelope 1.0.0 → 1.1.0 adds `objectives`. A 1.0.0 file's `portfolio.settings.okrs` is converted on import. Bump the version once, together with X-'s export completeness (gate reviews, scenarios, post-launch reviews).
  - CSV: `keyResultIds` is appended after `okrIds` (import-export.ts:175, :227); objectives are not in the CSV.
- UI: none here (S-06, S-07, S-08).
- Checks:
  - Unit: progress up, progress down, no target gives `null`, clamping at both ends, target = baseline gives `null`, the objective mean, and the converter keeping ids.
  - Contract: objectives round-trip through both DALs (dal-contract.test.ts).
  - Hydrate: a store holding `settings.okrs` and no objectives ends with 4 objectives and settings without `okrs`; a second hydrate adds none.
  - Import: a 1.0.0 fixture with okrs yields objectives.
  - DB: an older database copy migrates and reads the objectives back.
- Depends on: S-01; X- (per-field project columns, deployable DB mode, export completeness); ADR fix 1 (seeding in `composition/`).
- Effort: L
- Status: part 1 done (wave B20), storage only. `ObjectiveSchema`, `KeyResultSchema`, `keyResultProgress`, `objectiveProgress` and `objectivesFromLegacyOkrs` are in `modules/strategy/model/objectives.ts` (`dueDate` must be a real YYYY-MM-DD day). The `objectives` DAL entity is in all three adapters (localStorage key `prismos-objectives`), with tables `objectives` and `keyResults` (migrations 0009 and 0010; a key result is keyed by its objective and its id, which the schema keeps unique within an objective), codecs in the parity test, and `app/api/dal/objectives` routes that parse the body, refuse a PATCH whose record names another id, and need `edit:portfolio-config`, as portfolio settings do. DB writes are one transaction each, and an objective with an unreadable key result is dropped whole, as any invalid row is. Objectives join the replace-all snapshot, defaulting to none, so every replace clears them until part 2 passes them. Projects gain the `okrIds` column (0011), so DB mode keeps the links. Contract cases run on all three adapters, and an older database migrates and reads them back. Part 2 done (wave B21): `modules/strategy/state/objective-slice.ts`, whose delete unlinks projects through `updateProject` from `modules/projects/state`, as the PRISM, financials and gate slices write projects (`keyResultIds` waits for S-07); `composition/data/move-legacy-okrs.ts`, run in hydrate between seeding and the loads and before a first DB-mode boot copies a browser's data (each OKR not stored yet, so a move that stops part-way finishes on the next load; a failure shows a toast), with migration 0012 doing the same in DB mode; the localStorage DAL refuses an objective id already stored, as the DB key does; seeding, every replace path and `reloadSharedData` (S-05 part b); export 1.2.0 (1.1.0 was taken), whose import converts a file's legacy `okrs`; and the four OKR readers (project Markets & Goals, the gate one-pager, /portfolio and the review pack) read `objectives`, with screens unchanged. Demo key results carry the S-05 numbers; their project links wait for S-07.

### S-05. Objectives through first-visit seeding, the load order and every replace path (UI S5)
- Tier: 1 for (a), 2 for (b).
- Source: UI review S5 (ui-ux.md:149-151) and S1 (:126); Decisions log 7C.4 (settings load after seeding); review README theme 1 (data safety).
- Today:
  - A first visit seeds the demo portfolio, OKRs included, inside `loadPrismData` (prism-project-slice.ts:98-112). Settings load after it (StoreProvider.tsx:62-65, the 7C.4 fix).
  - Start Fresh and Clear All build the empty portfolio from the current settings, OKRs included (DemoDataBanner.tsx:29-33; DataManagementTab.tsx:169-172; shared-data-client.ts:8-20). /portfolio then reads "4 of 4 OKRs Have No Project Behind Them", and nothing can remove them.
- Change:
  - (a) Before S-04: Start Fresh and Clear All pass the settings with `okrs` removed. Buckets and gate templates stay, because they are configuration. CSV import keeps the OKRs, because the file carries only projects.
  - (b) With S-04:
    - `replaceSharedData` takes `objectives` and deletes and writes them through the DAL, like ideas:
      - Start Fresh and Clear All pass `[]`.
      - Load Demo passes the set's objectives.
      - JSON import passes the file's objectives, or the converted legacy OKRs.
      - CSV import keeps the current objectives; links do not carry over, because the projects are new.
    - Seeding (in `composition/`, ADR fix 1) writes the demo objectives with the demo projects.
    - The hydrate order is seed, then projects, ideas and portfolio, then portfolio settings, then objectives: the 7C.4 rule, extended. `reloadSharedData` (DataManagementTab.tsx:27-36) also reloads objectives.
  - Demo key results get numbers and links. The values are fictional, like the rest of the materials demo.

    | Objective | Key result (unit) | baseline → target | current |
    |-|-|-|-|
    | okr-circular | New-product sales from recycled-content or bio-based grades (%) | 8 → 25 | 14 |
    | okr-circular | Grades with third-party recycled-content certification (grades) | 0 → 3 | 1 |
    | okr-electrify | Grades approved by Tier 1 battery-pack suppliers (grades) | 0 → 2 | 1 |
    | okr-electrify | Structural parts converted from metal (parts) | 0 → 3 | 0 |
    | okr-healthcare | Grades specified by device makers (grades) | 0 → 2 | 0 |
    | okr-healthcare | Healthcare grades with ISO 10993 data (%) | 40 → 100 | 70 |
    | okr-speed | Median sample-to-first-order (months) | 14 → 9 | 12 |
    | okr-speed | Lab-trial pass rate (%) | 55 → 70 | 61 |

    Key-result links follow today's objective links: PCR-Ready and Bio-TPE serve circular KR1, Chem-Recycled PE serves circular KR2, HFFR PA6 serves electrify KR1, Long-Glass serves electrify KR2, and Antimicrobial serves healthcare KR1. okr-speed stays uncovered, so the demo's finding and markets.spec.ts:27 still hold.
- Data: none beyond S-04.
- UI: after Start Fresh or Clear All, the OKR card shows its empty state (S-08).
- Checks:
  - e2e (fails today): in a fresh context, Start Fresh (confirming if U- adds a dialog), then /portfolio, shows no "Have No Project Behind" title; the same after Settings › Clear All.
  - Store: a first-visit hydrate ends with 4 objectives, which guards the load order the way 7C.4 does for settings; a hydrate with the seeded flag set does not reseed.
- Depends on: (a) none; (b) S-04 and U- (Start Fresh confirm, S1).
- Effort: S (a), M (b)
- Status: done. Part a in wave 1; part b with S-04 part 2 (wave B21); the demo's key-result links with S-07 (wave B23).

### S-06. Strategy page: create, edit and delete objectives and key results; bucket targets
- Tier: 2
- Source: owner decision 2026-12-09; PLAN Open issues 7C.4.
- Today: there is no OKR editor. Bucket targets are edited in Settings › Portfolio (PortfolioSettingsTab.tsx:88-124). The sidebar has 7 items (components/shared/Sidebar.tsx:36-42).
- Change:
  - Route `app/(app)/strategy/page.tsx` renders `strategy/ui/StrategyPage.tsx`. The sidebar gets "Strategy" (lucide `Target`) between Portfolio and Scenarios (`composition/shell/Sidebar.tsx`); see Open question 2.
  - Sections: "Objectives" and "Strategic Bucket Targets". The bucket section is `BucketTargetsCard` moved from Settings, keeping its sum-to-100 check. Settings › Portfolio keeps financial defaults, benchmarks and the Ps model.
  - Objective card:
    - Title, owner, period, and progress: an HTML bar, "62%" and "2 of 2 key results measured".
    - Linked projects, as names that link to the projects.
    - One row per key result: title, "8 → 25 %", current value, and a progress bar with its %.
    - Status with an icon: "Done" (check) at 100%, "No target" (minus) when progress is `null`.
  - "Add objective" opens a dialog (react-hook-form with the Zod resolver): title (required), owner, period, and a key-result repeater (title required, unit, baseline, target, current, due date). Edit opens the same dialog.
  - Delete opens an AlertDialog: "Delete “Win in vehicle electrification”? 2 projects link to it; their links are removed." Confirming calls `deleteObjective`.
  - Focus returns to the control that opened the dialog.
  - No reordering in this item: `sortOrder` is creation order.
- Data: S-04.
- UI: as above, with no helper text. The bars carry `[print-color-adjust:exact]`, and every status has an icon and a word.
- Checks:
  - Component, with vitest-axe: creating an objective with two key results lists both with progress; editing `current` updates the bar; deleting a linked objective names the project count and removes the link; an empty title blocks Save; bucket targets save from /strategy, and Settings › Portfolio has no bucket card.
  - e2e: create an objective, reload, and find one card, not two (the B1 double-write regression); the sidebar link is keyboard reachable.
- Depends on: S-04, S-01; U- (dialog focus return C3, darker destructive token).
- Effort: L
- Status: done (wave B22). `/strategy` (`modules/strategy/ui/StrategyPage.tsx`) sits between Portfolio and Scenarios in the sidebar and the breadcrumb. Each objective is a card named by its title (`ObjectiveCard`): owner and period, progress (a bar, a whole percent rounded down, so only a finished result reads 100%, and "n of m key results measured"), one row per key result ("8 → 25 % · Current 14 · Due …" and its bar), and its linked projects as links. Every status has an icon and a word: "Done" on a finished key result, and on the objective only when every key result is measured and finished; a key result without progress says why ("No target", "Not measured" or "Target equals baseline"), and an objective with none measured says "Not measured". `ObjectiveDialog` adds and edits (react-hook-form, `objective-form.ts`): the number fields are text, so an unreadable number is refused instead of saved as blank, and thousands commas read; blank numbers and dates save as null; a Save with no change writes nothing; one save per opening, and a held Enter neither adds twice nor reopens the dialog. The bucket chart's empty state links to /strategy. Delete confirms with the linked-project count, runs once the dialog has closed and moves focus to Add Objective. `BucketTargetsCard` moved from Settings › Portfolio with its own Save.

### S-07. Link projects to key results
- Tier: 2
- Source: owner decision 2026-12-09 ("link projects to key results").
- Today:
  - The project page shows objective toggles only, and only when OKRs exist (ProjectDetailView.tsx:267, :958-965). It saves `okrIds` (:413), and read mode lists objective names (:972-973).
  - The one-pager lists objective names (GateOnePager.tsx:40, :61, :112-113).
- Change:
  - `PrismProjectSchema` gains `keyResultIds: z.array(z.string()).optional()`. These are plain ids, so `projects` imports nothing from `strategy`.
  - Coverage rule (`strategy/model/okr-coverage.ts`):
    - A project serves an objective when `okrIds` holds the objective's id or `keyResultIds` holds one of its key results.
    - A project serves a key result when `keyResultIds` holds it.
    - Ids that match nothing are ignored.
  - Edit mode, under the objective toggles: each selected objective shows its key results as a second toggle row. Deselecting an objective clears its key-result ids from the form. With no objectives, the field shows "No objectives yet" and a link to /strategy.
  - Read mode and the one-pager: "Grow circular-economy sales (New-product sales from recycled-content…) · Qualify faster".
- Data: a `keyResultIds` column on `projects`, text holding a JSON array, in its own migration. CSV and JSON exports carry it (S-04).
- Checks: unit: an objective covered through a key result alone counts. Component, with vitest-axe: selecting a key result adds its id, and deselecting the objective clears it; the one-pager shows key-result titles. e2e: update markets.spec.ts:13 to link a key result and watch the OKR card change.
- Depends on: S-04, S-06.
- Effort: M
- Status: done (wave B23). `keyResultIds` is on `PrismProjectSchema`, in the DB (`drizzle/0013_add_projects_keyResultIds.sql`, codec and contract cases on all three adapters, an older database migrated and read back) and in the CSV export after `okrIds`. `servesObjective` and `okrLabels` (`modules/strategy/model/okr-coverage.ts`) hold the coverage rule; the OKR coverage card, the strategy page's linked projects and its delete count use it, deleting an objective removes its id and key-result ids from projects (its id even when the store no longer holds it), and an edit that removes a key result takes it off the projects that served it. Edit mode shows an objective as selected when the project names it or one of its key results, each selected objective's key results as a row under it ("<objective>: key results"), and deselecting the objective clears them. With no objectives, read mode links to /strategy; edit mode says so without a link, which would drop unsaved edits. Read mode and the one-pager use `okrLabels`. The objective dialog refuses a title another objective has (any case), so those rows stay distinct. JSON export moves to 1.3.0. The demo links six projects to key results, as the S-05 table says.

### S-08. OKR coverage and end-market cards on /portfolio and in the review pack
- Tier: 2
- Source: owner decision 2026-12-09; Decisions log 7C.4 (coverage list, end-market split); UI review S5.
- Today:
  - The OKR card has one row per OKR, with a project-count bar and ECV (OkrCoverage.tsx:36-58). Its title counts uncovered OKRs (:20-25), its empty state is "No OKRs in this portfolio." (:13-14), and the review pack prints the same card (PortfolioReview.tsx:142-147).
  - The end-market chart splits ECV evenly across a project's markets (portfolio-analytics.ts:441-462) and counts the projects it leaves out (EndMarketEcvChart.tsx:101-104). The two cards share a row on /portfolio (portfolio-page-content.tsx:117-126).
- Change:
  - OKR card (`strategy/ui/OkrCoverage.tsx`):
    - One row per objective, in `sortOrder`: the title (on screen, a link to `/strategy#<id>`), the coverage bar, "2 projects · $8.5M", and progress "62%" or "No target".
    - Coverage uses the S-07 rule. A null-ECV project counts as a project with $0, as decided in 7C.4.
    - Titles: "“Qualify Faster” Has No Project Behind It" / "2 of 4 Objectives Have No Project Behind Them" / "Every Objective Has a Project Behind It".
    - Notes: "Active projects linked to each objective or its key results. Progress is the mean of measured key results (PrismOS convention)."
    - Table: Objective, Projects, ECV, Progress.
    - Empty state: "No objectives yet." with an "Add objectives" link to /strategy (`print:hidden`).
  - Review pack: the OKR section adds a key-result table (Objective, Key result, Baseline → Target, Current, Progress) under the card, with `break-inside-avoid`, printing light.
  - End markets: the method is unchanged, and OKRs do not enter the chart. The one change is that AI-adoption projects are removed before counting (S-12). They are not product projects, so they do not join the "without an ECV" count.
- Data: none.
- Checks: component, with vitest-axe: coverage through a key-result link alone; progress shown; the empty state's link; on the demo, the review pack lists 8 key-result rows. e2e: print.spec.ts:47-48 still finds the bar with `print-color-adjust`; markets.spec.ts expects the new "Every Objective…" title.
- Depends on: S-04, S-07, S-12.
- Effort: M
- Status: done (wave B28). `OkrCoverage` (`modules/strategy/ui/`) names objectives in its titles and table (Objective, Projects, ECV, Progress), links each title to its card on /strategy (the card's id is `objective-` and the encoded objective id, so a legacy id never repeats another id on the page; the page scrolls to it once the cards render, so a link opened in a new tab or reloaded lands too), and gives each row its progress as the strategy page tells it (`objectiveProgressText`, `modules/strategy/ui/objective-text.ts`): "No key results", "Not measured" (where this item said "No target"), a whole percent rounded down (`progressPercent`), or, when only some key results are measured, "100% (1 of 3 measured)"; a row reads "45% progress". With no objectives, the frame is titled "No Objectives Yet" and holds an "Add objectives" link that does not print. The review pack adds a "Key Results" section under the card, one row per key result in the objectives' order, with the strategy page's range, current value and progress wording. End markets were done in wave B26 (S-12).

### S-09. Value-Based Scorecard (Cooper and Sommer, 2023)
- Tier: 2. It is the candidate for tier 1 if the owner wants a scorecard showpiece.
- Source: Cooper report C4 and §1c; owner decision (Cooper features: Value-Based Scorecard, 2023 published weights, cube-root total).
- Today: there is no VBS in the code (a search for "vbs" or "value-based" in .ts/.tsx finds nothing). The wiki page splits the items 3/4/3 instead of 2/2/6 and lists a reconstructed set of items (docs/research/wiki/vbs-scorecard.md:11, :19-45). It also says the weights are unpublished (:13) and proposes configurable S-R-W dimension weights instead of the multiplicative total (:14, :110-111).
- Change (`strategy/model/vbs.ts`; `@see` Cooper & Sommer, IEEE EMR 51(1), 2023, Table 2):
  - Ten items, each scored 0-10. The weights are Table 2 of the 2023 paper, checked against its text on 2026-12-09.

    | Factor | Item | Weight |
    |-|-|-|
    | Strategy and mission (S) | S1 strategic importance | 0.50 |
    | | S2 mission importance (for example ESG, customer experience) | 0.50 |
    | Reward vs risk (R) | R1 NPV at a risk-adjusted rate | 0.50 |
    | | R2 productivity index vs the portfolio average | 0.50 |
    | Likelihood of winning (W) | W1 unique superior product | 0.307 |
    | | W2 market attractiveness | 0.234 |
    | | W3 leverages core competencies | 0.200 |
    | | W4 value in use | 0.136 |
    | | W5 familiarity | 0.062 |
    | | W6 technical fit and feasibility | 0.060 |

  - Each factor is Σ weight × score (0-10). Total = 10 × ∛(S × R × W), out of 100, so a factor of 0 makes the total 0.
  - The Win weights as printed sum to 0.999, so all-10 scores total 99.97. Use them as printed.
  - No total until all 10 items are scored; the card shows "n of 10 scored". PrismOS convention, matching the owner's PRISM rule.
  - Raters: each rater has a name and a role, `gatekeeper` or `team`.
    - The average evaluator is the per-item mean over gatekeepers; factors and total are computed from it (the paper's method).
    - An item whose gatekeeper SD exceeds 2.0 is flagged "Disagreement" (the paper: an SD above 2.0 on a 0-10 scale means lack of agreement).
    - Team scores stay hidden until every gatekeeper has scored all items (the paper).
  - Bands: Cooper's case uses 60 as the minimum acceptable, and his Oct 2025 eco-design paper says "60 or 65 is considered acceptable". The card shows "Below 60" (warning icon), "60–65" (minus icon) or "65 or above" (check icon). The three-way split is a PrismOS convention built on those two numbers, and the card states no go or kill.
  - Reference figures beside R1 and R2: the project's gate ECV ("—" at Gate 1), and its PI with the mean PI of active projects in the same resource unit.
  - Kept apart from PRISM: the score, Ps and charts are untouched, and VBS never feeds Ps, ECV or PI.
  - Docs: P-12 step 6 rewrites vbs-scorecard.md (Table 2 structure, weights, cube root); add cross-reference notes in reports 19 and 24 in this change.
- Data:
  - `ScorecardRecordSchema` (`strategy/model/scorecards.ts`): `{ id, projectId, kind: 'vbs-2023' | 'spark-2025', gateNumber: 1-5, raters: { id, name, role, scores: Partial<Record<ItemId, 0..10 int>>, scoredAt }[], createdAt, updatedAt }`. There is one record per project, kind and gate.
  - DAL entity `scorecards` (`list`, `listByProject`, `get`, `create`, `update`, `delete`): localStorage key `prismos-scorecards`, the server DAL, and `app/api/dal/scorecards` routes.
  - DB, one migration per table:
    - `scorecards`: id, projectId fk cascade, kind, gateNumber, createdAt, updatedAt.
    - `scorecardRaters`: id, scorecardId fk cascade, name, role, scoredAt.
    - `scorecardScores`: raterId fk cascade, itemId, score int; pk (raterId, itemId).
  - The localStorage `projects.delete` also deletes the project's scorecards, matching the DB cascade. Gate reviews share the gap today (lib/dal-client.ts:400-401; flagged for X-).
  - `replaceSharedData` clears scorecards, and export 1.1.0 adds `scorecards`.
  - Demo: one VBS record for HFFR PA6 at Gate 4, with three fictional gatekeepers.
- UI:
  - On /pipeline/[id]/prism, a separate section with its own h2, "Value-Based Scorecard", sits below the PRISM tabs.
  - A rater select, then ten 0-10 button groups (S-10) grouped by factor. Each has three short anchors (0/5/10, PrismOS wording of Table 2) and a CitationLink.
  - Results panel: total, band (icon and word), the three factor scores, "n of 10 scored", per-rater totals and the Disagreement flags.
  - The one-pager adds "VBS (Gate 4)" beside the PRISM score.
- Checks:
  - Unit: all tens give 99.97; S = 0 gives 0; S items 8 and 8, R items 5 and 5, every W item 6 gives 62.12; 9 of 10 scored gives `null`; the SD > 2.0 flag; team scores are left out of the mean.
  - Component, with vitest-axe: no `input[type=range]`; every band shows an icon and text; the PRISM total is unchanged after scoring the VBS.
  - e2e: score the VBS on a demo project, reload, and find the total kept in one record.
- Depends on: S-01, S-10, P-12 (the corrected wiki page); X- (DAL, API and DB patterns; export); P- (PRISM page layout); U- (project sub-navigation, D2).
- Effort: L
- Status: part 1 done (wave B24), the math and the storage. `modules/strategy/model/vbs.ts` holds the items with the Table 2 weights, the factor sums, the total (null until 10 of 10), the gatekeepers' per-item mean (team left out), the Disagreement flag (sample SD above 2.0, as PRISM's debate zones use), when team scores may show, and the bands, read at one decimal. `ScorecardRecordSchema` (`modules/strategy/model/scorecards.ts`) refuses a rater id twice and a VBS score on an item the VBS does not have. The `scorecards` DAL entity is in all three adapters (localStorage key `prismos-scorecards`), with tables `scorecards`, `scorecardRaters` and `scorecardScores` (migrations 0014-0016). A rater is keyed by its scorecard and its id, and a score by its scorecard, rater and item, as key results are keyed within their objective, so two scorecards may reuse rater ids. A unique index, and the localStorage DAL, refuse a second scorecard for one project, kind and gate. Routes need `run:prism`, as gate reviews do. The localStorage project delete and the store's `deleteProject` drop the project's scorecards. A load-only `scorecard-slice` feeds export (envelope 1.4.0) and the replace-all dialog; replace-all carries scorecards, and a replace that passes none clears them. The replace-all snapshot refuses what the database's keys refuse (an id twice, a second scorecard for one project, kind and gate, a scorecard for a project it does not hold), so both adapters take the same files, and a first DB-mode boot copies the browser's scorecards. Open: the routes take the whole record, so two raters saving at once in DB mode can overwrite each other, and any `run:prism` user can change another rater's scores; part 2 should save one rater at a time, and DB-mode hardening (X-06) should tie a rater to the signed-in user. Part 2 done (wave B25). A scorecard belongs to the gate the project's review decides (`reviewedGate`, `modules/projects/model/project-lifecycle.ts`: the gate that closes its stage, else its last gate), the gate the one-pager shows and its ECV and PI use, so the demo's HFFR PA6 scorecard is at Gate 5 rather than the Gate 4 written above. `VbsScorecard` (`modules/strategy/ui/VbsScorecard.tsx`) sits below the PRISM tabs: add a rater by name and role, pick one, and score ten 0-10 rows grouped by factor, each with 0/5/10 anchors in PrismOS wording (`vbs-anchors.ts`) and one citation per section (`CITATIONS.vbs`). The results panel shows the gatekeepers' total and band (`StatusBadge`: a color, an icon and a word), the three factors, "n of 10 scored", each rater's total and the Disagreement items, also flagged beside their row. An item counts, and the total shows, only once every gatekeeper has scored it, so no item averages a different group. Team rows stay hidden until every gatekeeper is done, and until then a team member scores blind: their buttons show no value. Beside NPV and PI sit the gate ECV and the PI against the active mean in the same resource unit. Each save writes one rater into the latest copy of the scorecard (`saveScorecardRater`), and each scorecard's writes go to the DAL in order, so a score saved right after its rater cannot reach the database before the create. A rater can be removed after a confirm. The one-pager adds "VBS (Gate N)": the total, "n of 10 scored" or "Not scored" (also when only team members have scored). A 0-10 row is one row of 11 from a 30rem container, so no 10 sits alone (`ScoreButtonGroup`).

### S-10. A 0-10 range in the shared score control
- Tier: 2
- Source: needed by S-09 and S-11 (the VBS anchors start at 0; SPARK scores 0-10); UI review C6 (ui-ux.md:64-67).
- Today: `ScoreButtonGroup` offers 1-10 only (components/shared/ScoreButtonGroup.tsx:7, :37, :45).
- Change: add a `min: 0 | 1` prop, default 1, so PRISM is unchanged. At `min` 0 there are 11 buttons: `grid-cols-6` below `sm` (rows of 6 and 5, each 44 px) and `sm:grid-cols-11`, labeled "Score 0 of 10" through "Score 10 of 10". Keep `value === n` so that a 0 selects. Keys follow P-10, except that at `min` 0 the digit 0 sets 0 and End sets 10. The C6 keyboard fix covers both ranges.
- Data: none.
- Checks: component, with vitest-axe: `min={0}` renders 11 radios, and choosing 0 calls `onChange(0)` and marks it checked. e2e at 375 px: the group does not overflow.
- Depends on: P-10 (the C6 keyboard fix).
- Effort: S

### S-11. SPARK scorecard for AI-adoption projects
- Tier: 2
- Source: Cooper report C13; SPARK paper (IEEE EMR 53(5), Oct 2025, Table 1); RAPID paper (IEEE EMR, early access 2026, doi 10.1109/EMR.2026.3660823): SPARK at Gate 2 and revisited at Gate 3.
- Today: absent. lib/prompt-generator.ts:9 cites SPARK in a JSDoc only.
- Change (`strategy/model/spark.ts`, `@see` Cooper 2025):
  - Seven criteria, each scored 0-10, where 10 means strongly agree:
    - strategic alignment 2.0;
    - business impact 2.0;
    - technical feasibility 1.5;
    - data availability and quality 1.5;
    - cost and resource requirements 1.0;
    - ease of implementation 1.0;
    - ethical issues, risks and regulatory compliance 1.0.
  - Total = Σ weight × score, out of 100. "65 or above" is the paper's "positive project".
  - No total until all 7 are scored ("n of 7 scored").
  - Raters as in S-09. The SD > 2.0 Disagreement flag is a PrismOS convention borrowed from the VBS paper; the SPARK paper publishes none.
  - Not adopted:
    - the 2026 variant, in which strategic alignment is a yes/no check before the other six are scored;
    - any knock-out threshold: the paper says a low strategic-alignment score "could terminate the project" but gives no number.
- Data: a `ScorecardRecord` of kind `'spark-2025'` (S-09 storage). Demo: Open question 3.
- UI:
  - For an AI-adoption project, /pipeline/[id]/prism renders the SPARK card instead of PRISM. PRISM predicts new-product success, and SPARK is Cooper's tool for AI adoption.
  - The PRISM score, Ps, AI rater and prompt tools are hidden there, and the project sub-navigation reads "SPARK".
  - Results: the total, "65 or above" or "Below 65" (each with an icon), a per-criterion table and per-rater totals.
  - The one-pager shows "SPARK (Gate 2)" in place of PRISM and Ps.
- Checks: unit: the weights sum to 10; all tens give 100; scores 8, 7, 6, 5, 9, 6, 7 give 68.5; 6 of 7 scored gives `null`. Component, with vitest-axe: an AI-adoption project's scoring page has no PRISM score and no Ps text.
- Depends on: S-09, S-10, S-12.
- Effort: M
- Status: done (wave B27). `modules/strategy/model/spark.ts` holds the seven criteria with the Table 1 weights and statements, the total (null until 7 of 7), and "65 or above", read at one decimal as the VBS bands are. The gatekeeper mean, the Disagreement flag and team visibility are shared with the VBS (`modules/strategy/model/scorecard-raters.ts`), and `ScorecardRecordSchema` takes only SPARK criteria on a `spark-2025` record. One panel, `ScorecardPanel` (`modules/strategy/ui/`), draws both scorecards; `VbsScorecard` and `SparkScorecard` are its definitions. An AI-adoption project's scoring page shows the SPARK card alone: no PRISM tabs, score, Ps, AI rater, prompt or VBS, and no PRISM evaluation is created for it. The project sub-navigation reads "SPARK". Each criterion has 0/5/10 anchors in PrismOS wording of its Table 1 statement (`spark-anchors.ts`), as the VBS items do. The scorecard belongs to the gate the project's review decides, as the VBS does, so the one-pager reads "SPARK (Gate N)" for that gate (the "Gate 2" above was an example), and drops Ps, the PRISM score, the VBS and the PRISM strengths and weaknesses. Until that gate's scoring is complete, the last complete one stands (`latestSparkResult`): the one-pager shows it beside the gate under review, and the gate monitor reads it. `currentEvaluation` gives an AI-adoption project no PRISM evaluation, even one kept from a track it left, so no PRISM score, Ps or criterion score of it reaches a screen, the CSV export, the portfolio comparison scores or the weight recalibration. The scoring page's tab title is "Project Scoring", since the server cannot tell PRISM from SPARK.

### S-12. AI-adoption track: RAPID as a track and a process variant
- Tier: 2
- Source: Cooper report C13; RAPID paper 2026 (four stages and four gates); owner decision (variant-aware stage-to-gate mapping; SM-08, state-machine.md:230-240).
- Today:
  - `processVariant` is `full | lite | xpress | td` and `trackType` is `commercial | technology-development` (types/prism-project.ts:75, :83); Add Project offers those (AddPrismProjectModal.tsx:47-48).
  - Stage-to-gate is one table that ignores the variant (lib/stage-gate-linker.ts:3-6).
  - Every project's financials go through `calculateAllFinancials` (project-lifecycle.ts:39; prism-project-slice.ts:26-28).
  - The UI reads a null ECV as Gate 1 (GateOnePager.tsx:65; EcvDashboard.tsx:112, :132).
- Change:
  - Enums: `trackType` gains `'ai-adoption'` and `processVariant` gains `'rapid'`. A schema refine makes `ai-adoption` true exactly when `rapid` is. The track decides the scorecard and the ECV policy, and the variant decides the gates.
  - In Add Project and edit, choosing "AI adoption" sets the variant to RAPID and disables the variant select. Innovation type, TRL/MRL, end markets and sustainability are hidden; their stored defaults stay.
  - The RAPID row for G-'s variant-aware mapping lives in `modules/projects/model/stage-gate-map.ts`. Stored stage values are reused with RAPID labels, so the stage enum and the DB column do not change:

    | stored stage | RAPID label | gate before it |
    |-|-|-|
    | discovery | AI idea | none |
    | business-case | Due Diligence and Business Case (Stage 1) | Gate 1, Screen AI Ideas |
    | development | Acquisition and Testing (Stage 2) | Gate 2, Decision to Acquire |
    | testing | Pilot (Stage 3) | Gate 3, Go to Pilots |
    | launch | Scale to Production (Stage 4) | Gate 4 |
    | post-launch | Ongoing Production (not formally part of RAPID) | none |

    - `scoping` is not offered, and gates run 1-4. Which gate number a stage stores follows the convention G- settles for SM-08.
    - G-'s variant-aware gate templates get the RAPID criteria, citing the paper. Gate 1: strategic fit, economic value, technical feasibility. Gate 2: business case and SPARK. Gate 3: Stage 2 tests (POC, alpha, beta) and the updated business case. Gate 4: pilot performance, adoption and ROI.
  - No gate-specific ECV for RAPID: Cooper describes ECV at RAPID Gates 2-4 but publishes no formula.
    - `deriveFinancials(project)` (projects model) calls `calculateAllFinancials` for every other track. For `ai-adoption` it keeps PV and sets `ecv: null` and `productivityIndex` undefined.
    - `calculateEcvForGate` (lib/financial-calculator.ts:85) and the Robo-Picker fixture are untouched.
    - The one-pager and EcvDashboard say "Not computed for AI-adoption projects" where they now say Gate 1, and PI shows "—".
  - `isProductProject(p)` (projects model) is `trackType !== 'ai-adoption'`.
    - The product charts filter with it and say so in their note ("Excludes 1 AI-adoption project."): bucket share, innovation mix, newness/risk matrix, stage funnel, risk-return map, end markets and Average Ps.
    - These keep every project: pipeline, roadmap, OKR coverage, the PI ranking (a null PI is listed last) and the active counts.
  - G-'s gate monitor and Conditional Go read the SPARK total for these projects, since there is no ECV, Ps or PI plan.
- Data: enum values only. `processVariant` and `trackType` are already text columns (db/schema.ts:107-108), so there is no migration; CSV and JSON exports carry the values.
- UI: as above, plus a "RAPID" badge (text and icon) on pipeline cards.
- Checks:
  - Unit: `deriveFinancials` gives `ecv: null` at gates 1-4 for `ai-adoption`; the Robo-Picker Gate 3 case still gives $1,112,500; the refine rejects `ai-adoption` with `full`; bucket allocation drops AI-adoption projects.
  - Component, with vitest-axe: choosing AI adoption locks the variant to RAPID; the stage select offers the five RAPID stages; the financials page shows no ECV figure.
  - e2e: create an AI-adoption project; it is in the pipeline, absent from the risk-return map, and the map's note counts it.
- Depends on: G- (variant-aware mapping, variant gate templates, gate monitor, Conditional Go); S-11; S-02.
- Effort: L
- Status: part 1 done (wave B26); the gate monitor's SPARK reading and the demo project come with S-11 (wave B27). `trackType` ai-adoption and `processVariant` rapid, tied by `trackFitsVariant` (`modules/projects/model/prism-project.ts`), which the project schema refines on (every parse: localStorage, import, replace-all, the DB codec) and `editProject` checks, so an edit that splits them is refused with a toast. The RAPID row is in `stage-gate-map.ts` as the table above gives it; `getStageLabel(stage, variant)` names RAPID's stages, and "Ongoing Production" names post-launch. `deriveFinancials` keeps PV and gives ECV null and no PI at every gate; settle, load, the financial modeling preview and the one-pager use it. `isProductProject` takes AI-adoption projects out of bucket share (and so Pipeline Balance), innovation mix, newness/risk, the stage funnel, the risk-return map, end markets and Average Ps; each says "Excludes 1 AI-adoption project." (the Average Ps tile in its hint), and the active count keeps them. Add Project puts the track first (it picks the variant, which picks the stages), locks RAPID and hides innovation type and TRL; edit mode does the same, offers AI adoption only where RAPID has the stage (not scoping), and hides readiness, end markets, sustainability and LCA status. Pipeline rows carry a "RAPID" badge (icon and text) and show "—" for an AI project's innovation type and TRL, which also sort last and leave it out of an innovation-type filter. The financials page, its Monte Carlo and Fuzzy Pay-Off tabs and the one-pager say "Not computed for AI-adoption projects", with PI "—"; the project overview shows no PRISM score cards (which hold the ECV card) for these projects (S-11). There are no variant gate templates in G-, so RAPID's gate criteria are fixed in `modules/gates/model/rapid-criteria.ts` (owner default) and the one-pager prints them for RAPID projects. RAPID gates ask no supply or eco-design questions, and the one-pager drops readiness, end markets, LCA status and Eco-design for these projects. Wherever projects group by innovation type, an AI-adoption project's hidden stored type is never read: the dashboard's type chips and filter and the funnel's type filter leave it out, the roadmap and the scenario list give it an "AI Adoption" group (a gray bar on the roadmap), and the scenario innovation balance leaves it out with the same note. The Value-Based Scorecard's reference figures say "Not computed for AI-adoption projects" for one, and its active-mean PI leaves them out. The Fuzzy Pay-Off tab, seeded from the ECV, shows the same card as the Monte Carlo tab. `deriveFinancials` also drops the two-factor and agile ECV and the risk-return ratio. Deviation: the stage select offers six RAPID stages, Ongoing Production included, as the map does. Open: the pipeline's stage filter still names the stored stages (a RAPID project at "Pilot (Stage 3)" is under Testing), since one filter spans every variant. Part 2 done (wave B27, with S-11): the gate monitor flags an AI-adoption project whose latest SPARK total up to the gate under review is below 65, and the project panel shows no plan table for one; the Specialty Materials demo carries the AI Formulation Assistant at RAPID Stage 2 with a three-gatekeeper SPARK record for Gate 3 (69.8, split on data). Conditional Go is unchanged: its effect is a Go, and an AI-adoption project's snapshot simply holds no ECV, Ps or PI. The dashboard prints its chart cards with tighter headers so it stays on two pages with the AI-adoption notes.

## Open questions for the owner

1. Should on-hold projects count in a bucket's resource share? Recommended default: no. Cooper puts projects that fall below the resource line on hold, so their remaining spend is not allocated. The note counts them. This is the only place that departs from the one "active" rule; with them in, the demo title becomes "Incremental Is 38 Points Under Target".
2. Where should OKRs live? Recommended default: a new /strategy page in the sidebar, with the bucket targets moved there. The alternative is a "Strategy" tab in Settings, but objectives and key-result progress change every quarter, which makes them working data, not configuration.
3. Add an AI-adoption project to the default demo? Answered yes (roadmap decision 11): built in wave B27, with the SPARK record at Gate 3, the gate the project's review decides. The product charts exclude it, so their titles don't change; the dashboard's active count goes up by one, and the tests that pin it need updating.
