# PrismOS state-machine check: stages, gates, statuses (report only)

> Dated audit (history, not instructions). Run on 2026-12-09 against the production build of `claude/phase7-showcase`; report only, nothing was fixed in the run. Evidence files (`<audit-evidence>/...`) stayed in the audit session and are not in the repo. Commit hashes are remapped to the rewritten history.

Method: copybook.page "State machine check for wrong transitions", first prompt only (draw the states and transitions, mark the wrong ones, give file and line, run a small script for each bug you can reproduce). The fix prompt was not run: nothing in the repo was edited.

## Scope

I checked how a PrismOS project moves through **stage**, **gate number** and **status**, and the records that should drive those moves: **gate decisions** (go, kill, hold, recycle), **post-launch reviews**, **idea promotion** and **customer qualification stages**. The code is at `/home/user/prismos`, branch `claude/phase7-showcase`, HEAD 69250a1. I read the code end to end, from each UI control through the slice to `updateProject`/`editProject` and `settleProject`. I ran the existing unit tests (14 files, 128 tests, all pass; `existing-tests.txt`). I ran the real store slices under `tsx` with no DAL attached, so nothing was persisted (`store-probe*.ts`, output in `store-probe*.out.txt`). I also drove the production build at http://localhost:3100 with Playwright, using a fresh browser context for each scenario (`browser-probe*.cjs`, output in `browser-probe*.out.txt`, screenshots in `shots/`). All of these files are in `<audit-evidence>/`. The method asks for the chart as an HTML page; the brief asks for Mermaid, so the chart is the Mermaid below. Wrong transitions are drawn dashed and red and numbered with their finding id. A finding is "known" only if PLAN.md's "Open issues" or "Decisions log" already lists it. Line numbers are relative to `/home/user/prismos`.

## Transition tables

### A. Project status (`active`, `on-hold`, `red-flag`, `killed`, `completed`)

All status buttons live in `components/pipeline/ProjectStatusActions.tsx`. They only appear in edit mode, and they only change the draft form; the change takes effect on Save (`ProjectDetailView.tsx:384-418` → `updatePrismProject` → `updateProject` → `settleProject`).

| # | Event | From | Guard | Effect | Where |
|-|-|-|-|-|-|
| A1 | Put On Hold | active | button shown only when the draft status is active | status = on-hold | ProjectStatusActions.tsx:65-69 |
| A2 | Raise Red Flag | active | as A1 | status = red-flag | :70-72 |
| A3 | Discontinue | active, on-hold, red-flag | confirm dialog | status = killed, killedAt = now | :74-97, 160-182, 191-213; project-lifecycle.ts:37 |
| A4 | Mark Complete | active, red-flag | confirm dialog; **no stage guard** | status = completed, completedAt = now | :99-122, 214-236; project-lifecycle.ts:38 |
| A5 | Reactivate | on-hold, red-flag | none | status = active | :157, 188 |
| A6 | Restore | killed | disabled when now − killedAt > 30 d; **no guard when killedAt is missing** | status = active, killedAt cleared; **archivedAt kept** | :49-51, 240-250 |
| A7 | Reopen | completed | none | status = active, completedAt cleared | :252-256 |
| A8 | Recycle | active | an earlier stage exists | stage = the earlier stage, status = active (gate follows, see B) | :53-61, 124-151 |
| A9 | Gate review recorded (any decision) | any | rationale ≥ 20 chars | **no change** | GateReviewForm.tsx:126-139; gate-review-slice.ts:61-76 |
| A10 | Post-launch review submitted | any (banner keyed to stage only) | reviewer and date | status **unchanged**; sets postLaunchReviewComplete and hitRateMet | post-launch-review-slice.ts:69-92 |
| A11 | Delete project | any | type the name | project removed; **reviews and idea link kept** | prism-project-slice.ts:146-155 |

`isActiveProject` (project-lifecycle.ts:9-11) counts active, on-hold and red-flag as active.

### B. Stage and gate number

Mapping (`lib/stage-gate-linker.ts:3-6`): discovery 1, scoping 2, business-case 3, **development 3**, testing 4, launch 5, **post-launch 5**.

| # | Event | From | Guard | Effect | Where |
|-|-|-|-|-|-|
| B1 | Stage select in the edit form | any stage, **any status** | **none**: all 7 stages are offered | stage = chosen; gate = mapping(stage) unless the edit also set the gate; stageChangedAt = now; PV/ECV/PI re-derived | ProjectDetailView.tsx:526-541, 382; project-lifecycle.ts:29-40 |
| B2 | Recycle (A8) | any stage after discovery | status active | as B1, backwards only | ProjectStatusActions.tsx:46-61 |
| B3 | Gate review "go" at gate N | gate N | none | **no change** to stage or gate | GateReviewForm.tsx:126-139 |
| B4 | Gate review "recycle" | any | none | **no change** (the Glossary says recycle sends the project back to an earlier stage) | same |
| B5 | Non-stage edit | any | stage unchanged | stored gate stays (`nextGateNumber`) | project-lifecycle.ts:14-16 |
| B6 | Add Project modal | n/a | Zod: gate is an integer 1-5 | stage and gate are taken from **two independent fields** | AddPrismProjectModal.tsx:53-54, 135-138; prism-project-slice.ts:131-139 |
| B7 | Idea promoted | n/a | n/a | new project: discovery, gate 1, active | create-prism-project-from-idea.ts:32-35 |
| B8 | Load or import | as stored | Zod | gate as stored; financials re-derived for it | prism-project-slice.ts:117-118 |
| B9 | Status change (A1-A7) | any | n/a | stage and gate unchanged | project-lifecycle.ts:29-32 |

### C. Gate decisions

Two models exist. The UI writes only `GateReviewRecord` (types/gate-review.ts, `gateReviews` slice). The project's embedded `gateDecisions: GateDecisionModel[]` (types/gate.ts) is read by `calculateGateHealth` and `buildEcvTimeSeries` (lib/portfolio-analytics.ts:244, 294). No UI writes it, and nothing renders those two functions.

| # | Decision | Guard | Effect on the review store | Effect on the project | Where |
|-|-|-|-|-|-|
| C1 | go | date; rationale ≥ 20; the gate is fixed to `project.gateNumber` | appends a record (no ECV snapshot) | none | GateReviewForm.tsx:51, 126-139; ProjectDetailView.tsx:989 |
| C2 | kill | same | appends a record | none (the project stays in its status) | same |
| C3 | hold | same | appends a record | none | same |
| C4 | recycle | same | appends a record | none | same |
| C5 | any, on a killed or completed project | none | appends a record | none | the New Review button is always shown |

### D. Post-launch review

| # | Event | Guard | Effect | Where |
|-|-|-|-|-|
| D1 | Banner "Post-launch review due" | stage = post-launch and postLaunchReviewComplete !== true (**any status**) | opens the form | ProjectDetailView.tsx:506-514 |
| D2 | Submit review | reviewer and date; "met objectives" **defaults to Yes** | stores the review; project.postLaunchReviewComplete = true, hitRateMet = met; **status and actualLaunchDate unchanged** | PostLaunchReviewForm.tsx:106, 177-200; post-launch-review-slice.ts:83-86 |
| D3 | Stage leaves post-launch, then returns | none | postLaunchReviewComplete stays true, so no new review is asked for | project-lifecycle.ts (does not touch the flag) |
| D4 | Delete the project | none | review kept; still counted in the Value Realization KPIs | prism-project-slice.ts:146-155; ValueRealizationDashboard.tsx:27 |

### E. Idea (`submitted`, `under-review`, `promoted`, `declined`)

| # | Event | From | Guard | Effect | Where |
|-|-|-|-|-|-|
| E1 | Save review | submitted, under-review | fields valid | under-review | IdeaReviewDialog.tsx:55-70 |
| E2 | Promote to Project | submitted, under-review | fields valid; **no "already promoted" check** | creates a project (B7); idea = promoted with promotedToProjectId | IdeaReviewDialog.tsx:72-102 |
| E3 | Decline | submitted, under-review | reason required | declined | IdeaReviewDialog.tsx:104-118 |
| E4 | Reopen | declined | none | submitted; **declineReason kept** | IdeasPageContent.tsx:68-71 |
| E5 | Promoted project deleted | promoted | n/a | idea stays promoted and links to a missing project | prism-project-slice.ts:146-155 |

### F. Customer qualification (per customer)

| # | Event | From | Guard | Effect | Where |
|-|-|-|-|-|-|
| F1 | Add customer | n/a | name required | stage = sample-request | CustomerQualificationCard.tsx:219-224 |
| F2 | Click any step | any step | **none** (by design, PLAN 7C.3 row) | stage = the clicked step, forward or back; steps before it get a check mark | :276-288 |
| F3 | Log trial | any | date, grade | appends a trial; stage unchanged | :291-299 |
| F4 | Any edit on a killed or completed project | any | none | saved | the card is always rendered (ProjectDetailView.tsx:831) |

## Diagrams (Mermaid)

Solid edges are transitions the code allows. Red dashed edges are wrong or missing transitions, labeled with their finding id. No local Mermaid renderer was available, so the syntax was checked by hand, not rendered.

```mermaid
flowchart LR
  A([active]) -- "Put On Hold" --> H([on-hold])
  A -- "Raise Red Flag" --> R([red-flag])
  A -- "Discontinue: killedAt" --> K([killed])
  A -- "Mark Complete: completedAt" --> C([completed])
  A -- "Recycle to earlier stage" --> A
  H -- "Reactivate" --> A
  H -- "Discontinue" --> K
  R -- "Reactivate" --> A
  R -- "Discontinue" --> K
  R -- "Mark Complete" --> C
  K -- "Restore within 30 d" --> A
  C -- "Reopen" --> A
  A -. "SM-01 gate review Kill or Hold: no change" .-> A
  A -. "SM-04 Mark Complete at discovery..testing" .-> C
  K -. "SM-03 stage select still moves stage, gate, ECV" .-> K
  K -. "SM-09 Restore with no killedAt: never expires" .-> A
  K -. "SM-10 post-launch review asked of a killed project" .-> K
  linkStyle 12,13,14,15,16 stroke:#b91c1c,stroke-width:2px,stroke-dasharray:5 4
```

```mermaid
flowchart LR
  D["discovery G1"] -- "edit stage" --> S["scoping G2"]
  S -- "edit stage" --> B["business-case G3"]
  B -- "edit stage" --> V["development G3"]
  V -- "edit stage" --> T["testing G4"]
  T -- "edit stage" --> L["launch G5"]
  L -- "edit stage" --> P["post-launch G5"]
  P -- "post-launch review: flags only" --> P
  V -- "Recycle, status active only" --> B
  GR{{"gate review: go, kill, hold, recycle"}} -. "SM-01 no effect" .-> S
  D -. "SM-02 one save skips G2-G4, ECV null to 1.5M" .-> L
  P -. "SM-10 back to development keeps the review flag" .-> V
  P -. "SM-05 actualLaunchDate not copied, status stays active" .-> P
  B -. "SM-08 known: round trip via scoping moves NovaBind G2 to G3" .-> S
  linkStyle 8,9,10,11,12 stroke:#b91c1c,stroke-width:2px,stroke-dasharray:5 4
```

```mermaid
flowchart LR
  I1([submitted]) -- "Save review" --> I2([under-review])
  I1 -- "Promote" --> I3([promoted])
  I2 -- "Promote: new project at discovery G1" --> I3
  I1 -- "Decline with reason" --> I4([declined])
  I2 -- "Decline with reason" --> I4
  I4 -- "Reopen, keeps declineReason" --> I1
  I2 -. "SM-12 two clicks in one task: 2 projects" .-> I3
  I3 -. "SM-12 project deleted: idea links to nothing" .-> I3
  Q1[sample-request] --> Q2[lab-trial]
  Q2 --> Q3[plant-trial]
  Q3 --> Q4[spec-approval]
  Q4 --> Q5[first-order]
  Q1 -. "SM-11 one click, 0 trials, skipped steps checked" .-> Q5
  linkStyle 6,7,12 stroke:#b91c1c,stroke-width:2px,stroke-dasharray:5 4
```

## Findings

Counts: critical 0, high 1, medium 7, low 9. Known: 1 (SM-08). New: 16.

**SM-01. Gate decisions change nothing on the project (high, new)**
- **What:** Recording a gate review with Go, Kill, Hold or Recycle only appends a `GateReviewRecord`. A Kill leaves the project Active, still counted as active and still offered to the optimizers. A Go leaves the stage and gate (and so the ECV formula) where they were. Recycle does not send the project back, though GLOSSARY.md defines it that way. The toast reads "Gate 2 review recorded — decision: KILL" over an Active badge.
- **Evidence:**
  - Code: `GateReviewForm.tsx:126-139` calls only `addGateReview`; `store/gate-review-slice.ts:61-76` pushes the record and persists it, nothing else.
  - Store probe P1: after go, kill, hold and recycle, the project is still `{"stage":"scoping","gate":2,"status":"active"}`, with 4 reviews stored.
  - Browser S1/S1b: stored status after the Kill review is `active`. Screenshots: `shots/s1b-kill-review-in-history.png` and `shots/s1-gate-kill-project-still-active.png`.
- **Steps:**
  1. Open `/pipeline/proj-long-glass-pp`.
  2. Click New Review, then Kill, and enter a rationale of 20 characters or more.
  3. Click Record Review. Status stays Active and the stage stays Scoping, Gate 2.
- **Smallest fix (not applied):** In `addGateReview`, inside the same producer, call `editProject` for the decisions whose effect is unambiguous: kill → `status='killed'`, hold → `status='on-hold'`. For go and recycle, open the existing edit flow with the next or an earlier stage preselected until SM-08 is settled.

**SM-02. The edit form's stage select jumps any number of stages, forward or back, with no gate review (medium, new)**
- **What:** All 7 stages are always offered. One Save moves Laser-Marking from discovery (G1, ECV none) to launch (G5, ECV $1.51M), skipping gates 1-4, and records no review. The Recycle action is guarded (status active, earlier stages only), but the select bypasses that guard.
- **Evidence:**
  - Code: `ProjectDetailView.tsx:526-541` maps `StageGateStageSchema.options` unfiltered.
  - Browser S2: before `{"stage":"discovery","gate":1,"ecv":null}`, after `{"stage":"launch","gate":5,"ecv":1506964.69}`, 0 reviews. Screenshot: `shots/s2-discovery-to-launch-one-save.png`.
  - Store probe P2 matches.
- **Steps:**
  1. Open `/pipeline/proj-laser-mark` and click Edit.
  2. Set Stage to Launch and click Save.
- **Smallest fix:** Offer only the current stage, the next stage and earlier stages in the select.

**SM-03. Killed and completed projects still move between stages, and their ECV is re-derived (medium, new)**
- **What:** For killed Low-Emission Interior Compound, Restore is correctly disabled (window expired), yet the stage select moved it from business-case to launch. The gate went 3 → 5 and the ECV −$508K → +$363K, and the page shows a killed project with a green $363K. Completed UV Stabilizer can move to discovery (gate 1, ECV null) while staying Completed with hitRateMet true.
- **Evidence:**
  - Browser S3: "Restore disabled: true"; after Save `{"stage":"launch","gate":5,"status":"killed","ecv":363118}`. Screenshot: `shots/s3-killed-project-moved-to-launch.png`.
  - Store probe P3 shows both cases.
- **Steps:**
  1. Open `/pipeline/proj-low-voc-interior` and click Edit.
  2. Set Stage to Launch and click Save.
- **Smallest fix:** Disable the stage select when `!isActiveProject(project)` (ProjectDetailView.tsx:528).

**SM-04. Mark Complete is offered at every stage, so a discovery project becomes "completed" (medium, new)**
- **What:** The dialog says "This marks the project as successfully completed". It is offered for any active or red-flag project, whatever its stage. `lib/rd-metrics.ts:18,126` counts `completed` as launched, and because the post-launch banner is keyed to stage (ProjectDetailView.tsx:506), no review is ever asked for.
- **Evidence:**
  - Browser S4: `{"stage":"discovery","gate":1,"status":"completed"}`. Screenshot: `shots/s4-completed-at-discovery.png`.
  - Store probe P4: launchedCount 1 → 2.
  - Code: ProjectStatusActions.tsx:99-122.
- **Steps:**
  1. Open `/pipeline/proj-laser-mark` and click Edit.
  2. Click Mark Complete and confirm, then click Save.
- **Smallest fix:** Render Mark Complete only when the stage is launch or post-launch (ProjectStatusActions.tsx:99 and :214).

**SM-05. A post-launch review neither records the launch date on the project nor completes it (medium, new)**
- **What:** The actual launch date is saved only on the review; `project.actualLaunchDate` stays unset. Time to market (`lib/time-to-market.ts:33,52`), median cycle time (`lib/rd-metrics.ts:92`) and NPVI (`lib/portfolio-balance.ts:81`) all read `project.actualLaunchDate`, and no UI control writes it. The project also stays Active after its review.
- **Evidence:**
  - Browser S8: review stored with `actualLaunchDate:"2026-10-01"`; project `{"status":"active","plrComplete":true,"actualLaunchDate":null}`; the TTM card still reads "639d elapsed / 693d target". Screenshot: `shots/s8-top.png`.
  - Store probe P5 matches.
  - Code: post-launch-review-slice.ts:83-86 sets only the two flags.
- **Steps:**
  1. Open `/pipeline/proj-pcr-color-concentrate`, click Edit, set Stage to Post-Launch and click Save.
  2. Click Complete Post-Launch Review, set Actual launch to 2026-10-01, enter a reviewer and submit.
- **Smallest fix:** In that `editProject` callback, copy `review.actualLaunchDate` to `project.actualLaunchDate` when it is set. Whether a review should also complete the project is a product call.

**SM-06. Stored Monte Carlo P10/P50/P90 survive a gate move and feed the optimizer (medium, new)**
- **What:** `settleProject` re-derives PV, ECV and PI, but `financials.monteCarlo` keeps percentiles from the old gate formula, and the stored summary has no gate field (`types/monte-carlo.ts:63-71`). The scenario-mean MILP uses those stored percentiles (`lib/optimizer-milp.ts:257-261`, called from `OptimizerCompareCard.tsx:119`).
- **Evidence:** `store-probe2.out.txt` — Robo-Picker moved development → testing: gate 4 ECV $2,740,000, stored p50 still $1,080,000 (from gate 3). A fresh gate-4 run gives p50 ≈ $2,733,334.
- **Steps:**
  1. Load Cooper Case Studies.
  2. Edit Robo-Picker, set Stage to Testing and click Save.
  3. Open Scenarios and run the optimizer comparison.
- **Smallest fix:** In `settleProject`, drop `financials.monteCarlo` when the gate changes, or store `gateNumber` in `StoredMonteCarlo` and ignore a mismatch in `ecvAt`.

**SM-07. Deleting a project leaves its post-launch review in the Value Realization KPIs (medium, new)**
- **What:** `deletePrismProject` (prism-project-slice.ts:146-155) does not remove the project's reviews. `ValueRealizationDashboard.tsx:27` computes the KPIs from all reviews, while its table lists only reviews whose project still exists (:29-38).
- **Evidence:**
  - Browser S11: after deleting PCR, the tiles still read "Avg Revenue Variance -50.0%, Reviews Completed 1" with no PCR row; 1 orphan review in storage. Screenshot: `shots/s11-value-realization-after-delete.png`.
  - Store probe P6.
- **Steps:**
  1. Review PCR with projected revenue 1,000,000 and actual 500,000.
  2. Delete PCR from the Danger Zone.
  3. Open `/portfolio`.
- **Smallest fix:** Filter `postLaunchReviews` and `gateReviews` by `projectId` in the delete producer and persist those deletes. Or filter reviews by existing project ids before `calculatePortfolioRealization`.

**SM-08. Stage→gate mapping mixes two conventions, and the demo sets disagree (medium, known)**
- **Known:** PLAN Open issues "Stage vs gate semantics are unsettled … FlexSeal"; Decisions log 2026-12-09 (2, item 4).
- **New evidence:**
  - `STAGE_TO_GATE` (stage-gate-linker.ts:3-6) is "next gate" for discovery, scoping and business-case but "last gate passed" for development, launch and post-launch (business-case and development are both 3; launch and post-launch are both 5).
  - The Cooper set follows "last gate passed": NovaBind (business-case, G2), FlexSeal (scoping, G1). The default Materials set follows the mapping: Long-Glass (scoping, G2), Bio-TPE (business-case, G3) (probe P8).
  - Round trip: NovaBind business-case → scoping → business-case goes G2 → G2 → G3, ECV −$67.6K → +$360.6K (probe P9). The mapping also ignores `processVariant`.
- **Steps:**
  1. Load Cooper Case Studies.
  2. Edit NovaBind, set Stage to Scoping and click Save.
  3. Set Stage back to Business Case and click Save.
- **Smallest fix:** John chooses one convention. Then change STAGE_TO_GATE and the two demo records to match.

**SM-09. The 30-day restore window is not enforced when killedAt is missing, and archivedAt goes stale (low, new)**
- **What:** `restoreExpired` is false when `killedAt` is undefined (ProjectStatusActions.tsx:49-51). Cooper SynFlow has `archivedAt` 2025-09-08 and no `killedAt`, so Restore is enabled 15 months later. After a restore, `archivedAt` stays set, contrary to `types/prism-project.ts:526-527`; `settleProject` (:37-38) never touches it.
- **Evidence:** Browser S7: "Restore disabled? false"; after restore the status is active and archivedAt is still 2025-09-08. Screenshot: `shots/s7-synflow-restore-enabled.png`. Store probe P7.
- **Steps:**
  1. Load Cooper Case Studies.
  2. Open `/pipeline/proj-synflow-valve` and click Edit.
- **Smallest fix:** Use `killedAt ?? archivedAt` in the restore check, and clear `archivedAt` in `settleProject` (or drop the field; nothing reads it).

**SM-10. Post-launch review is asked of killed projects, and the review flag survives leaving post-launch (low, new)**
- **What:** The banner condition (ProjectDetailView.tsx:506) has no status check, so a project killed at post-launch is asked for a review, and its review would count in the hit rate (rd-metrics.ts:31). A reviewed project recycled to development keeps the flag, so it is never asked again when it returns.
- **Evidence:** Browser S9: `{"stage":"post-launch","status":"killed"}` with the banner visible. Screenshot: `shots/s9-killed-project-review-due.png`. Store probe P5 ("back post-launch … plrComplete:true").
- **Steps:**
  1. Open `/pipeline/proj-hffr-pa6` and click Edit.
  2. Set Stage to Post-Launch, click Discontinue and confirm, then click Save.
- **Smallest fix:** Add `&& project.status !== 'killed'` to the banner condition.

**SM-11. Qualification can jump straight to First Order, and skipped steps are shown as passed (low, new)**
- **What:** Any step is one click away (CustomerQualificationCard.tsx:276-288). A new customer went from Sample Request to First Order with 0 trials, and the 4 skipped steps get check marks (:285). The PLAN 7C.3 row describes click-any-step as intended, so the open question is only the check marks and the zero-trial jump.
- **Evidence:** Browser S6: `{"stage":"first-order","trials":0}` with 4 checked steps. Screenshot: `shots/s6-qualification-skip-to-first-order.png`.
- **Steps:**
  1. Open `/pipeline/proj-long-glass-pp`.
  2. Click Add customer, type a name and click Add.
  3. Click First Order.
- **Smallest fix:** Check only the steps actually reached, or confirm a skip of more than one step.

**SM-12. Idea promotion has no already-promoted guard, and a deleted project leaves a dead link (low, new)**
- **What:** `handlePromote` (IdeaReviewDialog.tsx:72-102) does not check `idea.status`. Two clicks delivered in one task create 2 projects. A real double-click created only 1, because the dialog closes first, so the risk is low. Deleting the promoted project leaves the idea "promoted" with a link to "Project Not Found". Reopening a declined idea keeps its `declineReason` (IdeasPageContent.tsx:68-71).
- **Evidence:** Browser S5 (real double-click: 1 project), S5b (two same-task clicks: 2 projects), S10 (`{"status":"promoted","projectExists":false}`). Screenshot: `shots/s10-promoted-idea-links-to-deleted-project.png`.
- **Smallest fix:** Return early in `handlePromote` when the store's copy of the idea is already promoted. In `deletePrismProject`, clear `promotedToProjectId` for ideas pointing to the deleted id.

**SM-13. The Add Project modal accepts any stage and gate pair, and nothing can correct the gate afterwards (low, new; same open question as SM-08)**
- **What:** Stage and gate are independent fields (AddPrismProjectModal.tsx:53-54, 135-138). `addPrismProject` only re-derives financials (prism-project-slice.ts:131-139). The edit form has no gate field, so a mismatched gate stands until the stage changes.
- **Evidence:** Code path only; not run in the browser.
- **Smallest fix:** Set the gate from `getGateForStage(stage)` whenever the stage changes in the modal, or remove the gate field.

**SM-14. On-time gate rate uses one timestamp for every passed gate (low, new)**
- **What:** `calculateOnTimeGateRate` (rd-metrics.ts:51-61) judges every gate ≤ `gateNumber` by the single `stageChangedAt`. Any stage move, recycle included, restamps all earlier gates. The Portfolio KPI tile shows this rate (Phase2KpiCards.tsx:57-65).
- **Evidence:** `store-probe3.out.txt`: Antimicrobial's gate 2 is judged by its gate-3 date. Moving HFFR to launch restamps gates 3-5, and the rate goes 0.30 → 0.36.
- **Smallest fix:** Record a per-gate arrival date in `settleProject` and read it in the metric.

**SM-15. `settleProject` cannot tell an explicitly kept gate from an untouched one (low, new; latent)**
- **What:** At project-lifecycle.ts:31-32, an edit that sets the stage and keeps the gate at its old value is treated as "gate not edited", so the gate follows the mapping. No UI sends such an edit today.
- **Evidence:** `store-probe2.out.txt`: "gate explicitly kept at 2 -> 3".
- **Smallest fix:** Pass an explicit `gateEdited` flag instead of comparing values.

**SM-16. "Met financial objectives" defaults to Yes (low, new)**
- **What:** `PostLaunchReviewForm.tsx:106` sets `metFinancialObjectives: 'true'`, so a review submitted without touching that field records a hit.
- **Evidence:** Browser S11: a review with revenue −50% shows "Objectives Met".
- **Smallest fix:** Default to no answer and make the field required.

**SM-17. Two gate-decision models; the analytics read the one nobody writes (low, new)**
- **What:** The UI writes `GateReviewRecord`, which carries no ECV snapshot. `calculateGateHealth` and `buildEcvTimeSeries` read `project.gateDecisions` (portfolio-analytics.ts:244, 294), which only seed data and import fill. Neither function has a component caller, so nothing wrong is shown today.
- **Evidence:** grep results: the only writers set `[]` (AddPrismProjectModal.tsx:148, create-prism-project-from-idea.ts:44, csv-import.ts:160).
- **Smallest fix:** Point both functions at `gateReviews` and snapshot ECV when a review is recorded, or delete the unused model.

## Not checked

- **DB mode:** `lib/dal-server.ts` and `db/schema.ts` have no column for killedAt, completedAt, stageChangedAt, postLaunchReviewComplete, hitRateMet or customerQualifications (grep: no hits). This is already covered by PLAN bug 9 and Open issue 7C.2. Not run.
- **JSON and CSV import:** these can create any status, stage and gate combination without status dates (`lib/csv-import.ts:113-149`). Not run, because an import replaces all data.
- **Process variants** (lite, xpress, td): the mapping ignores them (known). Not re-examined.
- **Two tabs editing one project** (last write wins in the debounced queue): not tested.
- **Saved scenarios that include a project later killed or completed:** not tested.
- **Charts** (funnel, bubble map, roadmap) after each transition: not checked.
- **The e2e suite:** not run, because the rules forbid builds. The existing unit tests pass (128/128) and cover none of the wrong transitions above.
- **ECV and PI:** re-derived correctly for the new gate on every transition (P2, P3, P9). `resourcesRemaining` is a user input and is never adjusted on a stage move; I did not count that as a defect.

## Evidence files

All in `<audit-evidence>/`:

- `existing-tests.txt`: the vitest run.
- `store-probe.ts` and `store-probe.out.txt` (P1-P10), `store-probe2.ts` and `store-probe2.out.txt`, `store-probe3.ts` and `store-probe3.out.txt`.
- `browser-probe.cjs` and `browser-probe.out.txt` (S1-S9), `browser-probe2.cjs` and `browser-probe2.out.txt` (S1b, S5b, S10, S11).
- `shots/*.png` (14 screenshots).