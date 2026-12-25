# Gates: one decision model, decisions that act, Conditional Go and the gate monitor

Scope: the gate decision and what it does to a project. One stored gate-decision record replaces the two in use today; the stage-to-gate mapping becomes variant-aware; Go, Conditional Go, Kill, Hold and Recycle change the project; the edit form, status actions and post-launch review stop producing states the stage-gate process does not allow; Conditional Go, the gate monitor, the supply and vulnerability check, the eco-design checklist and the MRL-lags-TRL flag are added; customer qualification records what was actually reached. Modules: gates (`modules/gates/model|state|ui`), projects lifecycle (`modules/projects/model|state|ui`) and qualification (`modules/qualification/ui`), with small reads in portfolio (`modules/portfolio/model`), financials (`modules/financials/model`) and composition (`composition/data`, `composition/demo`). Every path below under "Change" is a TARGET path from the ADR module map; "Today" cites CURRENT files. The ADR module move lands first. Thresholds that Cooper did not publish are labeled "PrismOS convention".

Sources: "Cooper C1-C18" are the feature candidates and N1-N36 the source inventory of the 2026-12-09 Cooper research, which P-12 commits as `docs/research/30-cooper-ai-era-2024-2026.md`. "UI" ids (C1, S3, K7, D2, ...), SM-, PERF- and F ids are findings in the 2026-12-09 review, in git history (`git show 80889d4:docs/architecture/review-2026-12-09/README.md`). Item ids: G- gates, P- PRISM and AI, S- strategy, X- platform, U- UX and showcase. "PLAN" ids (7A, 7C.4, Open issues, ...) name sections of the maintainer's working plan, which is not in the repo; each item restates what it needs. File paths and line numbers are as of commit 582e2ec, before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` gives each file's new path.

## Items

### G-01. One gate-decision model, with a snapshot at every decision
- Tier: 1, first gates item. It follows X-08 and X-09, which carry gate reviews through replace-all and export.
- Source: SM-17; UI K7 (flagship HFFR shows no gate reviews); pre-launch F11 (export omits gate reviews); ADR module order (projects model may not import gates model).
- Today: two models. `GateReviewRecordSchema` (`types/gate-review.ts:22-34`, decisions `go|kill|hold|recycle` at `:19`) is what the form writes (`components/gates/GateReviewForm.tsx:127`) and lives in its own collection and DB table (`db/schema.ts:150-166`, FK cascade at `:154`). `project.gateDecisions` (`types/prism-project.ts:521`, schema `types/gate.ts:81-109`) is what the demo data and the analytics use: `calculateGateHealth` reads `p.gateDecisions` (`lib/portfolio-analytics.ts:244`) and so does `buildEcvTimeSeries` (`:294`). A review recorded in the app never reaches gate health or the ECV series, and the demo's recorded decisions never reach the review history ("No gate reviews recorded yet", `components/gates/GateReviewHistory.tsx:213`). `types/prism-project.ts:15` imports `GateDecisionModelSchema` from `./gate`, a projects-to-gates import the ADR order forbids. DB `create` writes `conditions: null` (`lib/dal-server.ts:497`), `update` skips minutes and conditions (`:503-519`), and the table has no `minutesSummary` or `updatedAt` column (`db/schema.ts:150-166`).
- Change: `GateReviewRecord` (`modules/gates/model/gate-review.ts`) is the only decision record. It absorbs the fields of `GateDecisionModel` and gains a snapshot: `mustMeet`, `shouldMeet`, `committedFtes`, `committedBudget`, `decidedBy`, `prismEvaluationId`, `before` and `after` (`{ stage, gateNumber, status }`), `nextGateDate`, `conditions` (G-10), `supplyCheck` (G-12), `ecoCheck` (G-13) and `snapshot`. `GateSnapshot` = `EcvSnapshot` (`modules/financials/model/ecv.ts`) plus `ps` (null unless 7 of 7 criteria are scored, P- rule), `prismScore` (same rule), `pi`, `resourcesRemaining`. The snapshot is taken in the producer that records the decision, from the project after the decision's effect (G-03), so a Go at Gate G stores the Gate G ECV. `calculateGateHealth(projects, reviews)` (removed on 2026-12-15, report 31) and `buildEcvTimeSeries(reviews)` (`modules/portfolio/model/portfolio-analytics.ts`) read reviews; `conditional-go` counts as a Go; kill rate still counts kill plus recycle as today (`lib/portfolio-analytics.ts:251-253`). Then delete `gateDecisions`, `GateDecisionModel*` and `types/gate.ts` with a zero-caller proof.
- Data: a pure converter `fromLegacyGateDecision(projectId, d)` (`modules/gates/model/`) runs at the DAL boundary (`composition/data`: localStorage load, JSON import, demo seed). Ids are deterministic (`gr-legacy-<projectId>-<gate>-<date>`) so the step is idempotent; `notes` becomes `rationale` (decision label when empty), `ecvSnapshot` becomes `snapshot` with `ps`, `pi`, `prismScore` null. Demo sets ship as reviews in `composition/demo`. `replaceSharedData` (`lib/shared-data-client.ts:27-56`) and the seed accept `gateReviews`. DB: one column per new scalar field on `gateReviews` (minutes, updated-at, FTEs, budget, decided-by, evaluation id, before/after stage, gate and status, next gate date, snapshot ECV, Ps, PI, score, resources remaining, captured-at), list fields as JSON columns like `attendees` today; `conditions` keeps its column with the G-10 shape (always null today, so no conversion). A migration copies `projects.gateDecisions` rows into `gateReviews` with `json_each`, then drops the column; check it by migrating a copy of an older database. Export and import carry `gateReviews`; an import with legacy `gateDecisions` is converted.
- UI: no new controls. The HFFR review history lists its Gate 3 and Gate 4 decisions.
- Checks: unit: converter maps every field and is idempotent; `calculateGateHealth` counts a review added through `addGateReview` (fails today: it reads `gateDecisions`; the function was removed on 2026-12-15, report 31); `buildEcvTimeSeries` returns the Cooper demo's snapshots from reviews. Component (vitest-axe): `GateReviewHistory` for HFFR lists two decisions (fails today: empty state). e2e: record a review, the dashboard gate-health total rises by one, reload keeps it (localStorage and DB mode). DB: migration test on a copy of a database with `gateDecisions` rows.
- Depends on: X- (per-field columns, export includes gate reviews F11, one replace path with confirm and rollback); ADR module move.
- Effort: L

### G-02. Variant-aware stage-to-gate mapping (SM-08, SM-13, SM-15)
- Tier: 1, with G-01; G-03 needs it. Waits for the owner answer on gate numbering (Open question 1).
- Source: SM-08 (owner decision 2026-12-09: variant-aware, demo data stays), SM-13, SM-15; PLAN Open issues "Stage vs gate semantics"; Cooper, Winning at New Products 5th ed. (Lite: three stages, Gate 3 scorecard, development and testing combined; XPress: two stages; TD: three stages, four gates, Gate 4 the Applications Path Gate).
- Today: one table for every variant: discovery 1, scoping 2, business-case 3, development 3, testing 4, launch 5, post-launch 5 (`lib/stage-gate-linker.ts:3-6`). `settleProject` re-derives the gate on a stage change only when the edit left the gate equal to before (`lib/project-lifecycle.ts:31-32`), so an edit that means to keep the gate is overridden (SM-15). The Add Project modal takes stage and gate as two free fields (`components/pipeline/AddPrismProjectModal.tsx:53-54`, written at `:136`). The canvas tables number lite gates 1-3 and xpress gate 1 (`components/prism/canvas-validation.ts:67-91`, `maxGateFor` `:214-225`), which do not line up with the gate numbers the ECV formulas use.
- Change: `modules/projects/model/stage-gate-map.ts` holds, per variant, the gates held, the gate that opens each stage, and the closing gate of each stage. Convention (Open question 1): `gateNumber` is the last gate passed, the gate that opened the current stage (discovery = 1, whose ECV is null). Gates keep full-process numbers so `calculateAllFinancials` dispatch is unchanged; the Gate N formula then covers exactly the costs still ahead. `reviewGate(project)` is derived: the closing gate of the current stage.

  | Variant | Gates | gateNumber by stage (discovery, scoping, business-case, development, testing, launch, post-launch) | Gate-free forward moves |
  |-|-|-|-|
  | full | 1-5 | 1, 1, 2, 3, 4, 5, 5 | launch to post-launch |
  | lite | 1, 3, 5 | 1, 1, 1, 3, 3, 5, 5 | scoping to business-case, development to testing, launch to post-launch |
  | xpress | 1, 3 | 1, 1, 1, 3, 3, 3, 3 | scoping to business-case; development to testing to launch to post-launch |
  | td | 1-4 | 1, 1, 2, 3 (testing onward not offered) | none |

  Cooper names Lite's Gate 3; the 1/3/5 and 1/3 sets and the TD stage fit are PrismOS readings. A TD Go at Gate 4 completes the TD project (hand-off). Stored gates stand on load (demo data stays: ThermalShield lite testing G4, Low-VOC lite business-case G3, Bio-TPE full business-case G3 keep their values); the map applies at the next transition. `settleProject(edited, before, now, { gateEdited })` takes an explicit flag; without it a stage or variant change re-derives the gate from the map (SM-15). The Add Project modal drops its gate field and derives the gate from stage and variant (SM-13). `canvas-validation` (`modules/prism/ui/`) re-keys lite to {1, 3, 5} and xpress to {1, 3} and looks up the highest key at or below the gate.
- Data: no stored field changes; no migration. AGENTS.md key-fields row, GLOSSARY ("xpress (1)" becomes "xpress (2)") and `docs/research/03-stage-gate-process.md` Q4 updated in the same change.
- UI: the Stage card reads "Gate N · Next: Gate M · lite process" (today "Gate N · variant process", `components/pipeline/ProjectDetailView.tsx:563-566`); the modal shows stage and variant only.
- Checks: unit: the table above, row by row; `settleProject` with `gateEdited` keeps an explicit gate equal to before (fails today); a variant change from lite to full at business-case moves gate 1 to 2 (fails today: variant is ignored); the Robo-Picker Gate 3 fixture stays green. Component (vitest-axe): the modal has no gate field and stores gate 3 for lite development (fails today: stores the field value).
- Depends on: none.
- Effort: M

### G-03. Gate decisions act on the project (SM-01)
- Tier: 1
- Source: SM-01; review C5 (reviews recorded on killed projects); Cooper, Winning at New Products 5th ed. (Go agrees "a date for the next gate"; Recycle: "Go back and redo or fix some tasks in the previous stage").
- Today: `addGateReview` only pushes and persists (`store/gate-review-slice.ts:61-76`); the form calls nothing else (`components/gates/GateReviewForm.tsx:126-139`) with Go preselected (`:75`). A Kill leaves the project active at its stage. "New Review" (`components/pipeline/ProjectDetailView.tsx:236-241`) is available while the project form is in edit mode, and Save sends the whole draft including stage and status (`:393-416`), so it would overwrite any effect. Killed and completed projects accept reviews.
- Change: `recordGateDecision(input)` (`modules/gates/state/gate-review-slice.ts`) runs one Immer producer: push the review, apply the effect through `editProject` (`modules/projects/state/prism-project-write.ts`), take the G-01 snapshot from the settled project, write `before`, `after` and `snapshot` onto the review, then persist the review and the project. Effects, using the G-02 map: Go and Conditional Go set `gateNumber` to the review gate and `stage` to the first stage it opens, status `active` (from red-flag or on-hold), and `nextGateDate` from the form; Kill sets `killed`; Hold sets `on-hold`; Recycle sets the chosen stage (current or earlier in the variant), its opening gate, status `active`. Decision, gate and date are read-only after save; only the latest review can be deleted, and deleting it restores `before` through `editProject`. "New Review" is disabled while the project form is in edit mode. Reviews are refused for killed and completed projects (restore or reopen first).
- Data: `before`, `after`, `nextGateDate` on the review (G-01 columns). No project schema change.
- UI: the form adds "Next gate date" (required for Go and Conditional Go when a later gate exists) and "Return to stage" for Recycle (variant stages up to the current one). The success toast names the effect ("Gate 4: Go. Now in Launch."). Gate Reviews section hides "New Review" on killed and completed projects.
- Checks: unit: one case per decision and variant (full testing Go at 5 goes to launch; lite business-case Go at 3 goes to development; Kill sets killed and `killedAt`; Recycle to scoping sets gate 1); the snapshot equals `calculateAllFinancials` at the new gate; a review on a killed project is refused; deleting the latest review restores `before`. All fail today. Component (vitest-axe): "New Review" disabled in edit mode (fails today). e2e: on HFFR record a Kill; the status badge reads Killed, the pipeline row moves to killed, reload keeps both.
- Depends on: G-01, G-02.
- Effort: L

### G-04. Guard stage moves (SM-02, SM-03)
- Tier: 1
- Source: SM-02, SM-03.
- Today: the edit form's stage select lists all seven stages for every project and status (`components/pipeline/ProjectDetailView.tsx:526-541`, options at `:536`), so a killed project can be moved to launch and an active one can skip gates with no decision; `settleProject` then re-derives the gate (`lib/project-lifecycle.ts:31-32`). The status-action Recycle moves the stage without a review (`components/pipeline/ProjectStatusActions.tsx:53-61`).
- Change: `allowedStageMoves(project)` (`modules/projects/model/stage-gate-map.ts`) returns the current stage plus the gate-free forward moves of G-02. The select offers only those. Backward moves go through Recycle and forward moves across a gate through a recorded Go (G-03). The status-action Recycle opens the review form with Recycle selected, so every recycle is recorded. `editProject` refuses a stage change outside `allowedStageMoves` unless called by `recordGateDecision`. The select is disabled when the project is killed or completed.
- Data: none.
- UI: the stage select shows the allowed options only and is disabled for killed and completed projects.
- Checks: unit: `allowedStageMoves` per variant; `editProject` rejects development to launch for full (fails today). Component (vitest-axe): HFFR (full testing) offers Testing only; Low-VOC (killed) select is disabled (both fail today). e2e: the Recycle status action leaves a Recycle entry in the review history (fails today).
- Depends on: G-02, G-03.
- Effort: M

### G-05. Mark Complete at launch only, and a restore window that holds (SM-04, SM-09)
- Tier: 1
- Source: SM-04, SM-09.
- Today: Mark Complete is offered at any stage for active (`components/pipeline/ProjectStatusActions.tsx:99-122`) and red-flag projects (`:214-236`). The restore check reads `killedAt` only (`:49-51`); the Cooper demo's SynFlow has `archivedAt` 2025-09-08 and no `killedAt`, so its Restore never expires. `archivedAt` has no reader beyond its schema (`types/prism-project.ts:527`, `:589`) and `settleProject` never clears it (`lib/project-lifecycle.ts:29-42`).
- Change: Mark Complete shows only at launch or post-launch. At the DAL boundary a killed project with no `killedAt` takes it from `archivedAt`; then `archivedAt` is deleted (zero-caller proof). The 30-day restore window stays (PrismOS convention); with no date at all, Restore stays available.
- Data: `archivedAt` removed from the Zod schema; legacy value mapped as above on load and import. DB `killedAt` and `completedAt` columns come from X-.
- UI: no new elements.
- Checks: component (vitest-axe): HFFR (testing) shows no Mark Complete, PCR color (launch) does; SynFlow's Restore is disabled. All fail today. Unit: the loader maps `archivedAt` to `killedAt` for killed projects only.
- Depends on: X- (per-field `killedAt`, `completedAt` columns).
- Effort: S

### G-06. Post-launch review writes the launch date and can close the project (SM-05, SM-10, SM-16)
- Tier: 1
- Source: SM-05, SM-10, SM-16 (default answer: Open question 2); Cooper, Winning at New Products 5th ed. (PLR "often twelve to eighteen months later ... marks the end of the project"; results "compared to projections made at Gates 3 and 5"; many firms hold an early and a final PLR).
- Today: `addPostLaunchReview` sets only `postLaunchReviewComplete` and `hitRateMet` (`store/post-launch-review-slice.ts:69-92`). The form asks for the actual launch date (`components/post-launch/PostLaunchReviewForm.tsx:279-280`) but the project's `actualLaunchDate` stays empty, so median cycle time (`lib/rd-metrics.ts:87-90`) and time to market (`lib/time-to-market.ts:33`, `:52`) never count it. "Met financial objectives" defaults to yes (`PostLaunchReviewForm.tsx:106`); "gate-approved ECV" defaults to today's ECV (`:108`), not the approved one. The banner shows for any post-launch project without a review, killed ones included (`ProjectDetailView.tsx:506`).
- Change: the review writes `actualLaunchDate` to the project through `editProject`. New required `reviewType` (Initial, Final) with no default; a Final review sets status `completed`. "Met financial objectives" has no default and is required. Gate-approved ECV and date default from the Gate 3 Go snapshot (G-01), else the latest Go snapshot. The banner shows only for active projects at post-launch without a Final review. `settleProject` clears `postLaunchReviewComplete` and `hitRateMet` when the stage leaves post-launch.
- Data: `PostLaunchReviewSchema.reviewType` (`modules/gates/model/post-launch-review.ts`); DB column and migration; legacy reviews load as Final when the project is completed, else Initial. Export and import carry it.
- UI: two radio groups in the form (Review type; Met financial objectives) with nothing preselected.
- Checks: unit: the review sets `actualLaunchDate`; Final sets `completed` and `completedAt`; leaving post-launch clears both flags (all fail today). Component (vitest-axe): submit without a "Met" choice is blocked (fails today). e2e: PCR color (lite, launch) moves to post-launch, a Final review is saved, the status reads Completed and the median cycle-time KPI changes.
- Depends on: G-01, G-04.
- Effort: M

### G-07. Deleting a project cleans its reviews and idea link (SM-07, SM-12)
- Tier: 1 (owner decision 2026-12-10: wave 2, after G-01)
- Source: SM-07, SM-12.
- Today: `deletePrismProject` removes the project only (`store/prism-project-slice.ts:146-155`). In localStorage its gate and post-launch reviews stay (DB cascades them, `db/schema.ts:154`, `:195`). The promoting idea keeps `promotedToProjectId`, and its card links to the deleted project (`components/ideas/PrismIdeaCard.tsx:150-152`).
- Change: `deletePrismProject` (`composition/` orchestration, since ideas sit after projects in the module order) also removes the project's gate and post-launch reviews and clears `promotedToProjectId` on linked ideas (status stays promoted, without the link). Promotion refuses an idea already promoted to a live project (`components/ideas/IdeaReviewDialog.tsx:72`).
- Data: none new.
- UI: the idea card shows "Promoted" without a link once the project is gone.
- Checks: unit: delete leaves no review with that `projectId` and no idea pointing at it (fails today). e2e: delete a promoted project; the idea card has no link.
- Depends on: G-01.
- Effort: S

### G-08. On-time gate rate per gate (SM-14)
- Tier: 2
- Source: SM-14.
- Today: `calculateOnTimeGateRate` judges every gate a project has passed by one date, its last `stageChangedAt` (`lib/rd-metrics.ts:45-63`). HFFR's Gate 3 Go on 2025-12-10 (projected 2025-12-15) counts as late because the project last changed stage on 2026-08-13: HFFR scores 0 of 2. The KPI tone follows (`components/dashboard/Phase2KpiCards.tsx:61-69`).
- Change (PrismOS convention): arrival at Gate G is the review date of the Go or Conditional Go at G. On time when arrival is on or before `projectedGateDates[G]`. A not-killed, not-completed project still before G with a projected date in the past counts as late. Other cases are skipped.
- Data: none.
- UI: unchanged KPI card.
- Checks: unit: HFFR fixture gives 1 of 2 (fails today: 0 of 2); chem-recycled PE counts Gate 4 (projected 2026-11-30) late with a fixed clock of 2026-12-09.
- Built (backlog wave B1), where it differs from the above:
  - A gate passed more than once (after a Recycle) takes its latest Go or Conditional Go.
  - The card is on /portfolio (`modules/portfolio/ui/Phase2KpiCards.tsx`); it loads the gate reviews and stays out until they have loaded.
- Depends on: G-01.
- Effort: S

### G-09. Monte Carlo summary goes stale after a gate move (SM-06)
- Tier: 2
- Source: SM-06.
- Today: the stored summary has no gate (`types/monte-carlo.ts:63-71`), and the optimizer uses its p10/p50/p90 after the gate has changed (`lib/optimizer-milp.ts:257-261`).
- Change: `StoredMonteCarlo.gateNumber` (`modules/financials/model/monte-carlo.ts`); `settleProject` drops `financials.monteCarlo` when the gate changes; `ecvAt` (`modules/scenarios/model/optimizer-milp.ts`) ignores a summary whose gate differs and uses point ECV.
- Data: field inside the stored financials record; legacy summaries are stamped with the project's gate on load so demo values stay.
- UI: the Monte Carlo panel shows the run button again after a gate move.
- Checks: unit: a Go that changes the gate removes the summary; `ecvAt` with a mismatched gate returns point ECV (both fail today).
- Built (backlog wave B1), where it differs from the above:
  - Legacy summaries are not stamped on load. `gateNumber` is optional, and a summary without one counts as run at the project's gate (`settleProject`, `ecvAt`). Stamping would take code at each load path (localStorage, JSON import, the DB codec) and a DB migration, and rows the localStorage-to-DB copy writes raw would still fail to parse.
  - Follow-up (backlog wave B2, owner default 2026-12-11): `settleProject` no longer drops the summary. It keeps the gate it was run at (a summary without one takes the gate the project leaves), and `ecvAt` and the panel count it only at that gate. Undoing a Go makes it current again.
  - The panel's Run button was always there; after a gate move, "Last Saved Results" goes. The panel shows a saved summary only at its own gate, as `ecvAt` reads it, so one imported from another gate is not shown either.
- Depends on: G-03.
- Effort: S

### G-10. Conditional Go
- Tier: 1 (showpiece)
- Source: Cooper C3 (report row); Cooper & Zhao (kHUB, 2026-08-05): "Default to Conditional Go"; Winning at New Products 5th ed. ("approved ... subject to a condition being met within a specified time frame"; the risk "that the condition is never met and the project continues unchecked"; the gatekeeper makes sure the condition is met).
- Today: the decision enum has no Conditional Go (`types/gate-review.ts:19`); the one-pager offers four blank boxes and a blank "Conditions" line (`components/pipeline/GateOnePager.tsx:200-213`); the DB `conditions` column is always written null (`lib/dal-server.ts:497`); only the AI prompt mentions "Go with conditions" (`lib/prompt-generator.ts:354`, `:650`).
- Change: `conditional-go` joins the enum; its effect is a Go (G-03). The form lists Go, Conditional Go, Kill, Hold, Recycle and preselects nothing (owner decision, 2026-12-10, over "Default to Conditional Go"); a Conditional Go requires at least one condition. `GateCondition = { id, text, owner, dueDate, metAt?, qualificationLink?: { customerQualificationId, stage } }` (`modules/gates/model/gate-review.ts`). A linked condition is met when that customer has reached the target stage (G-15), derived, not stored; an unlinked one is met by "Mark met" (`metAt`). Overdue = not met and `dueDate` before today. Open conditions from earlier gates carry into the next review form, where each must be marked met or restated.
- Data: `GateConditionSchema`; `conditions` JSON column (G-01). Demo (Open question 3): HFFR Gate 4 becomes Conditional Go, "Spec approval at Tier 1 battery-pack supplier", due 2027-02-15, linked to spec-approval; chemically recycled PE Gate 3 becomes Conditional Go, "Plant trial at flexible-packaging converter", due 2026-09-30, linked to plant-trial, so it shows overdue. Stages and gates unchanged.
- UI: review history rows list conditions with Met, Open or Overdue (icon and text) and "Mark met"; pipeline row badge "2 open" or "1 overdue" (icon and text); one-pager Conditions section (G-16); gate monitor signal (G-11).
- Checks: unit: schema rejects Conditional Go with no condition; linked condition met when the customer reaches plant-trial; overdue with a fixed clock; `calculateGateHealth` treats it as a Go (the function was removed on 2026-12-15, report 31). Component (vitest-axe): the form preselects no decision and blocks a Conditional Go with no condition; the badge has an icon and text. e2e: chemically recycled PE shows "1 overdue" in the pipeline; moving the converter to plant-trial turns it Met. All fail today.
- Depends on: G-01, G-03, G-15.
- Effort: M

### G-11. Gate monitor
- Tier: 1 (showpiece)
- Source: Cooper C2 (report row); Cooper & Zhao (kHUB, 2026-08-05): dynamic gate metrics "Go/kill recommendation. On-time performance. Economic value ... Likelihood of success. Project Productivity Index", gatekeepers "convene gate reviews when signals indicate negative information or heightened risk"; Cooper (June 2026): the plan "is agreed by the project team and managers at the previous gate"; Cooper, RTM 2023: traffic lights "should not be the main go/no go criterion"; Winning at New Products 5th ed.: Hold "up or out" after three months.
- Today: nothing watches a project between gates. `nextGateDate` is a date in Key Dates (`components/pipeline/ProjectDetailView.tsx:921-922`); `projectedGateDates` feeds only the on-time rate (`lib/rd-metrics.ts:45-63`); the dashboard has no project-level signals (`components/dashboard/PrismDashboard.tsx:79-173`).
- Change: `monitorProject(project, reviews, today)` (`modules/gates/model/gate-monitor.ts`) returns signals for active, red-flag and on-hold projects. Plan = the latest Go or Conditional Go snapshot. Value signals first: ECV down more than 20% from plan or turned negative; PI down more than 20%; Ps down more than 0.10 (only when 7 of 7 are scored then and now); PRISM score below 65 (P- reference line, the go/kill recommendation proxy). Then: `nextGateDate` passed; projected date of the review gate passed; condition overdue (G-10); on hold over 3 months (Cooper); MRL lags TRL (G-14). Band widths are PrismOS convention, stored as constants with a `@see` to this spec. "Request gate review" sets `gateReviewRequestedAt` on the project; the next recorded decision clears it.
- Data: `gateReviewRequestedAt` (Zod optional ISO date; DB column and migration; export and import). Demo (Open question 3): chemically recycled PE's Gate 3 snapshot carries authored plan values so its ECV drift shows.
- UI: dashboard card titled from the data ("2 projects need a gate review"), one row per flagged project with its signals (icon and text) and "Request gate review"; project page panel next to the Stage card with plan, now and change per metric, signals and the same action; the Gate Reviews section shows "Review requested" with its date.
- Checks: unit: one case per signal at and past each threshold; no Ps signal at 6 of 7 scored; hold age with a fixed clock. Component (vitest-axe): dashboard card lists chemically recycled PE with "Gate 4 date passed" text and icon (fails today: no card). e2e: "Request gate review" shows the request on the project; recording a decision clears it.
- Depends on: G-01, G-10, G-14; P- (n of 7 rule, 65-point line); U- (dashboard layout, project sub-navigation D2).
- Effort: L

### G-12. Supply and vulnerability gate check (C5)
- Tier: 2
- Source: Cooper C5 (report row); Cooper, "Managed Instability" (July 2026): "backup suppliers, alternative materials, and regional sourcing options", "explicit attention at gates to project vulnerability"; Cooper (June 2026) Table 1 item 6 "Source of Supply Assessment".
- Today: gate templates hold must-meet and should-meet text only (`types/prism-portfolio.ts:118-124`); the charter has `hseNotes` (`types/prism-project.ts:451`); no supply record exists.
- Change: a checklist, no score, in the review form at Gates 2, 3 and 4 (PrismOS convention): material availability, sourcing options or backup supplier, alternative materials, regional sourcing, manufacturability, backup technical path, vulnerability reviewed. Each answer Yes, No or Not applicable, with an optional note. It informs the decision and never blocks it.
- Data: `supplyCheck: { item, answer, note? }[]` on the review (`modules/gates/model/supply-check.ts`); JSON column with migration; export and import.
- UI: a fieldset in the review form at those gates; a "Supply and vulnerability" section on the one-pager with the last answers (icon and text per answer).
- Checks: unit: the item list by gate. Component (vitest-axe): the fieldset shows at Gate 3 and not at Gate 1; the one-pager prints the answers (both fail today).
- Depends on: G-01, G-16.
- Effort: M

### G-13. Eco-design gate checklist and LCA status (C6)
- Tier: 2
- Source: Cooper C6 (report row); Cooper, IEEE EMR 53(5), Oct 2025, Table 2 (questions per stage; LCA preliminary at Concept, full and updated at Development, redone with test data at Testing; certifications; "ahead of legislation" at post-launch). Built from the October 2024 PDI version (`docs/research/sources/cooper-2024-ecostage-gate-pdi.md`): there the stage items are in Figures 1a and 1b, and Table 2 is the Strategy-Reward-Win scorecard.
- Today: sustainability attributes exist (`types/prism-project.ts:167-174`); there is no checklist and no LCA status.
- Change: question sets from the stage items by gate (mapping is PrismOS convention; the owner chose "each gate checks the stage just finished" on 2026-12-12): Gate 1 idea screening; Gate 2 Concept & Scoping; Gate 3 Business Case; Gate 4 Development; Gate 5 Testing and Validation; post-launch review Launch and Post-Launch. Answers Yes, No or Not applicable; no score. Project field `lcaStatus`: none, preliminary, full, updated with test data. The label is "Eco-design" everywhere; "Eco-Stage-Gate" never appears in the UI.
- Data: `ecoCheck` on the review and on the post-launch review (`modules/gates/model/eco-design.ts`, each question with `@see` to the paper); `lcaStatus` on the project; DB columns and migrations; export and import.
- UI: a fieldset in the review and post-launch forms; LCA status on the project's sustainability card and the one-pager.
- Checks: unit: questions by gate. Component (vitest-axe): Gate 4 shows the Development questions and the LCA select (fails today). Text test: no UI source contains "Eco-Stage-Gate".
- Depends on: G-01, G-06, G-16.
- Effort: M
- Status: done. Part a (wave B7): `lcaStatus` on the project with its column (migration 0006), the Markets & Goals card, the one-pager, CSV export, and the "Eco-Stage-Gate" text test. Part b (wave B10): `ecoCheck` on gate reviews and post-launch reviews (migrations 0007 and 0008), the Eco-design fieldset in both forms with the LCA status select in the gate review (Undo puts back a status the review changed), and the one-pager's Eco-design section. A gate asks every stage it closes for the project's variant (Lite Gate 3: Concept & Scoping and Business Case; Lite Gate 5: Development and Testing); XPress asks nothing for its ungated development and testing, and TD asks by stage as the full process does. The post-launch review's answers are stored and exported; no screen shows post-launch review content yet. The checklist UI is shared with G-12 (`modules/gates/ui/Checklist.tsx`, `modules/gates/model/checklist.ts`).

### G-14. MRL-lags-TRL flag
- Tier: 1 (owner-approved quick fix, 2026-12-09; size S)
- Source: owner decision 2026-12-09 (2 or more levels); PLAN 7C.3; research report 28 (cost-overrun risk of a TRL-MRL gap, suggests 3).
- Today: the Readiness card prints "TRL 6 · MRL 4" with no flag (`components/pipeline/ProjectDetailView.tsx:724`).
- Change: `mrlLagsTrl(p)` = `p.mrl` defined and `p.trl - p.mrl >= 2` (PrismOS convention, owner; `modules/projects/model/`). In the materials demo only chemically recycled PE (TRL 6, MRL 4) is flagged.
- Data: none. `docs/research/wiki/technology-readiness-levels.md` updated.
- UI: "MRL lags TRL by 2" with an icon on the Readiness card, the pipeline row and the one-pager; also a G-11 signal.
- Checks: unit: 6/4 flags, 7/6 and 9/10 do not. Component (vitest-axe): chemically recycled PE's Readiness card shows the flag text and icon (fails today).
- Depends on: none.
- Effort: S

### G-15. Customer qualification: check marks only for steps reached (SM-11)
- Tier: 1 (Conditional Go reads it; the card is on the HFFR demo page)
- Source: SM-11.
- Today: any step button sets the stage (`components/pipeline/CustomerQualificationCard.tsx:276-284`), and every step before the current one gets a check mark (`:282`), so a jump from sample request to spec approval shows lab and plant trials as done with no trial logged.
- Change: each qualification records `stageHistory: { stage, at, skipped }[]`. A step shows a check only when reached; a forward move of more than one step asks to confirm and records the steps in between as skipped (own icon and text). Moving back keeps the history. "Reached" for G-10 means reached, not skipped.
- Data: field inside `customerQualifications` (`modules/projects/model`); legacy records load with every earlier step reached (demo stays). Export and import carry it.
- UI: skipped steps show a skip icon and "skipped" in their accessible name; the confirm names the skipped steps.
- Checks: unit: skipping two steps records two skipped entries. Component (vitest-axe): after a jump, lab trial shows no check (fails today).
- Depends on: none.
- Effort: S

### G-16. One-pager decision boxes once decisions act
- Tier: 2 (owner decision 2026-12-10: the backlog)
- Source: PLAN 7C.5 ("the one-pager's decision boxes are for paper"); SM-01 follow-on.
- Today: the one-pager uses the stored gate (`components/pipeline/GateOnePager.tsx:56`) and shows "ECV (Gate N)" for it (`:65`); decisions are four empty boxes (`:195-205`) and "Conditions" and "Next review" are blank lines (`:207-213`).
- Change: header and ECV use `reviewGate` (G-02), computed for display with `calculateAllFinancials(financials, reviewGate)`; HFFR's one-pager becomes "Gate 5". When a decision is recorded at the review gate (Kill, Hold, Recycle stay at it), its box is checked with icon and label and the date; otherwise all five boxes, Conditional Go included, stay blank for paper. Conditions list the open conditions (text, owner, due, status). "Next review" shows `nextGateDate`, else a blank line. Supply and eco-design sections from G-12 and G-13. Print stays light.
- Data: none.
- UI: as above; blank boxes and lines remain only where no data exists.
- Checks: component (vitest-axe): HFFR one-pager reads "ECV (Gate 5)" (fails today: Gate 4); chemically recycled PE lists its overdue condition (fails today: blank line); a project with a recorded Hold at its review gate shows Hold checked. e2e: print emulation of the one-pager has no dark background.
- Depends on: G-02, G-03, G-10.
- Effort: M

## Open questions for the owner

1. Gate numbering. Should `gateNumber` mean the last gate passed (recommended: the ECV formula then covers exactly the costs still ahead, it matches the Glossary "decision point before a stage" and the FlexSeal and Robo-Picker cases), with Lite holding Gates 1, 3, 5 and XPress Gates 1, 3? Consequence: a new full project in scoping has no ECV until its Gate 2 Go (the one-pager still shows the Gate 2 ECV for the review). Stored demo gates stay as they are. Default: yes.
2. Does a post-launch review complete the project? Default: only a Final review (Cooper's final PLR "marks the end of the project"); an Initial review records results and leaves the project active.
3. Demo content under "demo data stays": add the two Conditional Go conditions (HFFR Gate 4, chemically recycled PE Gate 3) and authored plan values on chemically recycled PE's Gate 3 snapshot so the gate monitor has something to show, leaving every stage and gate unchanged? Default: yes.
