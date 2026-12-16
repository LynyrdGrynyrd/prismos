# PrismOS roadmap

Updated 2026-12-11. Tier 0 and waves 1 to 5 are built and merged; the deploy waits for the owner's sign-off. Backlog items marked (done) are merged. Each item's evidence, change and checks are in its spec under `docs/specs/`; this page sets the order. The specs cite files at their paths before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` maps each to its new path. It replaces the phase plan for v0.1 to v2.0, kept as history in [docs/plans/roadmap-phases-v0.1-v2.0.md](plans/roadmap-phases-v0.1-v2.0.md).

| Spec | Ids | Items |
|-|-|-|
| [Platform](specs/platform.md): module move, types from schemas, data safety, deploy, DB mode | X- | 15 |
| [Gates](specs/gates.md): one decision model, decisions that act, Conditional Go, gate monitor | G- | 16 |
| [PRISM and AI](specs/prism-ai.md): the 7-of-7 rule, AI jury, audit trail, prompt pack | P- | 14 |
| [Strategy](specs/strategy.md): objectives and key results, bucket shares, Value-Based Scorecard, AI-adoption track | S- | 12 |
| [UX and showcase](specs/ux-showcase.md): keyboard, states, print, charts, case study, deploy checklist | U- | 39 |
| [API](specs/api.md): a read-only public API for DB mode, tokens, rate limit, OpenAPI (design note, not built) | API- | 4 |

Architecture: [ADR 0001](architecture/adr-0001-modular-monolith.md) and its [module map](architecture/adr-0001-module-map.tsv). Findings behind the specs: [the 2026-12-09 review](architecture/review-2026-12-09/README.md).

## Tiers

| Tier | Scope | Items |
|-|-|-|
| 0 | The module move and what must follow it before feature work. No visible change. | 6 |
| 1 | The public showcase in localStorage mode: numbers that must be right, data safety, gate decisions that act, the three showpieces (Conditional Go, AI jury, gate monitor), keyboard and layout, and the 7E package. | 47 |
| 2 and 3 | The backlog, unordered: objectives and key results, scorecards, the AI-adoption track, AI audit trail and prompt pack, gate checklists, chart and UX polish, and DB mode made deployable. | 43 |

The owner cut the roadmap on 2026-12-10: G-07 moved into wave 2; G-16, U-21, U-31 and U-32 moved to the backlog; tiers 2 and 3 became one unordered backlog. Each wave merges through its own pull request, after a code review, before the next starts; a long wave may ship as more than one. Sizes are relative (S, M, L), as each spec gives them. Every item's checks fail before its change and pass after it. A field added in tier 1 or 2 gets its DB column when it lands (X-03); columns for fields that exist today come with X-04.

## Tier 0: foundation (done)

Built in this order, with no feature work in between, and merged into `main`.

| Id | Item | Size |
|-|-|-|
| [X-01](specs/platform.md) | Module move (ADR 0001) | L |
| [X-02](specs/platform.md) | Types derived from Zod schemas; exactOptionalPropertyTypes on | L |
| [X-03](specs/platform.md) | DAL entity recipe, DB codec and a column ratchet | M |
| [U-19](specs/ux-showcase.md) | Split ProjectDetailView.tsx before feature work | M |
| [P-13](specs/prism-ai.md) | Remove the pending-score buffer (PERF-4, PRISM half) | S |
| [S-01](specs/strategy.md) | Create the `strategy` module and move the bucket and OKR code into it | M |

## Tier 1: showcase

Waves run in order; inside a wave, the order shown respects each item's dependencies.

### Wave 1: research, data safety and numbers that must be right (done)

Merged into `main` with pull request #1, with five fixes from its code review.

| Id | Item | Size |
|-|-|-|
| [P-12](specs/prism-ai.md) | Research docs: report 30, corrections to reports 14 and 19, wiki updates | M |
| [X-14](specs/platform.md) | Darker destructive token | S |
| [X-10](specs/platform.md) | Public demo runtime config: auth flag, headers, Zod jitless, auth pages | M |
| [X-09](specs/platform.md) | Import limit, complete export, CSV byte-order mark and round trip | M |
| [X-08](specs/platform.md) | One replace-all path with confirm and rollback | M |
| [X-12](specs/platform.md) | Startup: static headers outside the hydration gate, auth and demo code on demand | M |
| [P-02](specs/prism-ai.md) | No PRISM score or Ps until 7 of 7 criteria are scored | L |
| [P-01](specs/prism-ai.md) | Weighted-impact strengths on every surface | S |
| [P-08](specs/prism-ai.md) | One Ps disclaimer and two named Ps | S |
| [S-02](specs/strategy.md) | Strategic bucket "actual" becomes the share of resources remaining | M |
| [S-05](specs/strategy.md) | Objectives cleared on Start Fresh and Clear All (part a) | S |
| [G-14](specs/gates.md) | MRL-lags-TRL flag | S |
| [G-15](specs/gates.md) | Customer qualification: check marks only for steps reached (SM-11) | S |
| [U-20](specs/ux-showcase.md) | Project sub-navigation | M |
| [U-28](specs/ux-showcase.md) | Status colors agree; badges readable in dark | S |
| [U-30](specs/ux-showcase.md) | One format for empty values and numbers | S |

### Wave 2: gate decisions act (done)

Merged into `main` with pull request #4.

| Id | Item | Size |
|-|-|-|
| [G-02](specs/gates.md) | Variant-aware stage-to-gate mapping (SM-08, SM-13, SM-15) | M |
| [G-01](specs/gates.md) | One gate-decision model, with a snapshot at every decision | L |
| [G-07](specs/gates.md) | Deleting a project cleans its reviews and idea link (SM-07, SM-12) | S |
| [G-03](specs/gates.md) | Gate decisions act on the project (SM-01) | L |
| [G-04](specs/gates.md) | Guard stage moves (SM-02, SM-03) | M |
| [G-05](specs/gates.md) | Mark Complete at launch only, and a restore window that holds (SM-04, SM-09) | S |
| [G-06](specs/gates.md) | Post-launch review writes the launch date and can close the project (SM-05, SM-10, SM-16) | M |

### Wave 3: showpieces (done)

Merged into `main` with pull requests #5, #6 and #7.

| Id | Item | Size |
|-|-|-|
| [G-10](specs/gates.md) | Conditional Go | M |
| [P-03](specs/prism-ai.md) | AI jury (CORE): one vote per model, consensus of the agreeing models, team-vs-AI gap | L |
| [P-07](specs/prism-ai.md) | 65-point gate line and one cut-off in the prompt | S |
| [G-11](specs/gates.md) | Gate monitor | L |

### Wave 4: keyboard, layout and charts (done)

Merged into `main` with pull requests #8, #9 and #10.

| Id | Item | Size |
|-|-|-|
| [P-10](specs/prism-ai.md) | Scoring buttons: one tab stop, arrow keys, readable anchors | M |
| [U-01](specs/ux-showcase.md) | Visible sidebar focus in the light theme | S |
| [U-02](specs/ux-showcase.md) | Sort the pipeline table by keyboard | S |
| [U-03](specs/ux-showcase.md) | Add Project: focus comes back, the new project opens | S |
| [U-04](specs/ux-showcase.md) | Edit mode: focus where the user works, one render to open | S |
| [U-05](specs/ux-showcase.md) | Name every control in edit mode | S |
| [U-06](specs/ux-showcase.md) | Gate review errors readable in dark | S |
| [U-08](specs/ux-showcase.md) | Name the focusable charts | S |
| [U-10](specs/ux-showcase.md) | Reflow at 320, 375 and 768 px | M |
| [U-12](specs/ux-showcase.md) | Empty portfolio states say so | M |
| [U-26](specs/ux-showcase.md) | Portfolio Map: one name, status you can read, labels that don't collide, clicks that land | M |

### Wave 5: package and deploy (7E) (done)

Merged into `main` with pull requests #11 and #12.

| Id | Item | Size |
|-|-|-|
| [U-15](specs/ux-showcase.md) | Copy: trademark, framework count, score range | S |
| [U-16](specs/ux-showcase.md) | The flagship demo project shows its gate history and a complete brief | M |
| [U-33](specs/ux-showcase.md) | Case-study page | M |
| [U-18](specs/ux-showcase.md) | One slim first-visit strip on the dashboard | M |
| [U-17](specs/ux-showcase.md) | Print the dashboard without screen chrome | S |
| [U-14](specs/ux-showcase.md) | The guided tour describes the screens that exist | S |
| [U-34](specs/ux-showcase.md) | Two-minute walkthrough script | S |
| [X-11](specs/platform.md) | Public demo build and hosting: errors, images, licences, indexing, hygiene, start | M |
| [U-35](specs/ux-showcase.md) | Deploy-ready localStorage build checklist | S |

Deploy follows wave 5, with the owner's sign-off.

## Backlog: tiers 2 and 3

Picked a few items at a time, in no set order. An item still waits for what it depends on (its spec says what); S-05 part b lands with S-04. X-04 to X-07 make DB mode deployable (tier 3).

### Strategy

| Id | Item | Size |
|-|-|-|
| [S-04](specs/strategy.md) | Objectives and key results become their own records (done, with S-05 part b) | L |
| [S-06](specs/strategy.md) | Strategy page: create, edit and delete objectives and key results; bucket targets (done) | L |
| [S-07](specs/strategy.md) | Link projects to key results (done) | M |
| [S-08](specs/strategy.md) | OKR coverage and end-market cards on /portfolio and in the review pack (done) | M |
| [S-03](specs/strategy.md) | Remove the bucket color field and the settings swatch (done) | S |
| [S-10](specs/strategy.md) | A 0-10 range in the shared score control (done) | S |
| [S-09](specs/strategy.md) | Value-Based Scorecard (Cooper and Sommer, 2023) (done) | L |
| [S-12](specs/strategy.md) | AI-adoption track: RAPID as a track and a process variant (done) | L |
| [S-11](specs/strategy.md) | SPARK scorecard for AI-adoption projects (done) | M |

### PRISM and AI

| Id | Item | Size |
|-|-|-|
| [P-05](specs/prism-ai.md) | AI audit trail: model, prompt version, input snapshot; the AI never votes (done) | M |
| [P-04](specs/prism-ai.md) | AI-PRISM-style output: factor SDs, bear case, risk register, next steps (done) | M |
| [P-06](specs/prism-ai.md) | Stage 1 prompt pack with a team review between steps (done) | M |
| [P-09](specs/prism-ai.md) | Ps model documentation: the 2026 gap and provenance, with no code change (done) | S |
| [P-11](specs/prism-ai.md) | Methodology calculator reuses the scoring controls (done) | M |
| [P-14](specs/prism-ai.md) | PRISM sub-factors in Cooper's wording (done) | M |

### Gates

| Id | Item | Size |
|-|-|-|
| [G-08](specs/gates.md) | On-time gate rate per gate (SM-14) (done) | S |
| [G-09](specs/gates.md) | Monte Carlo summary goes stale after a gate move (SM-06) (done) | S |
| [G-12](specs/gates.md) | Supply and vulnerability gate check (C5) (done) | M |
| [G-13](specs/gates.md) | Eco-design gate checklist and LCA status (C6) (done) | M |
| [G-16](specs/gates.md) | One-pager decision boxes once decisions act (done) | M |

### UX

| Id | Item | Size |
|-|-|-|
| [U-22](specs/ux-showcase.md) | One section title and one page header (done) | M |
| [U-13](specs/ux-showcase.md) | One not-found view; no raw id while loading (done) | S |
| [U-23](specs/ux-showcase.md) | Cut copy that explains the system (done) | S |
| [U-07](specs/ux-showcase.md) | Input borders and the selected Settings tab (done) | S |
| [U-09](specs/ux-showcase.md) | Touch targets (done) | S |
| [U-11](specs/ux-showcase.md) | Text-only zoom to 200% (done) | S |
| [U-24](specs/ux-showcase.md) | Money inputs show formatted amounts (done) | S |
| [U-25](specs/ux-showcase.md) | ECV Two-Factor stays in Methodology (done) | S |
| [U-27](specs/ux-showcase.md) | Portfolio page: bucket labels and the roadmap on phones (done) | S |
| [U-29](specs/ux-showcase.md) | One brand mark; amber as accent in dark (done) | M |
| [U-21](specs/ux-showcase.md) | KPI cards: one card, aligned values, status with an icon (done) | M |
| [U-31](specs/ux-showcase.md) | Small charts without Recharts (done) | L |
| [U-32](specs/ux-showcase.md) | Monte Carlo: instant tab, one render per run (done) | M |
| [U-36](specs/ux-showcase.md) | The project brief says when it is complete, in every variant (done) | S |
| [U-37](specs/ux-showcase.md) | PRISM criterion rows fit at 320 px (done) | S |
| [U-38](specs/ux-showcase.md) | Ps shows the same precision on every screen (done) | S |
| [U-39](specs/ux-showcase.md) | Clear out what the first-visit strip left behind (done) | S |

### Platform and DB mode

| Id | Item | Size |
|-|-|-|
| [X-13](specs/platform.md) | Delete unused code after a zero-caller proof (done) | S |
| [X-15](specs/platform.md) | Hygiene: Vitest config, Node engines, calendar dates (done) | S |
| [X-04](specs/platform.md) | DB mode: a column for every existing field (done) | L |
| [X-05](specs/platform.md) | Auth flows: MFA enable, TOTP sign-in, sign-up, invites (done) | L |
| [X-06](specs/platform.md) | DB-mode hardening: first account, write bodies, redirect, rate limit, auth URL (done) | M |
| [X-07](specs/platform.md) | A working Docker image, health check and backups (done) | M |

## Wrong numbers the app showed

Found while writing the specs and reproduced on the demo data. Tier 1 fixed each one.

| What a user sees | Cause | Fixed by |
|-|-|-|
| An AI rater changes the project's own PRISM score and Ps: one human at 8 plus one AI at 4 turns 80.0 and 75.1% into 60.0 and 48.9%. | `calculateAllPrism` averages every rater. | P-03 (done) |
| One scored sub-factor stores a PRISM total of 10.08 and Ps of 11%. | Missing sub-factors count as 0. | P-02 (done) |
| A project imported from CSV loses its expected revenue: the template's Gate 3 project shows ECV −$2.6M. | Import stores no cash flows, and PV is re-derived from them as 0. | X-09 (done) |
| The Radical bucket shows a −4% share, and the bucket title reads "Adjacent Is 26 Points Over Target". | Shares are computed from ECV, which can be negative. | S-02 (done) |
| A gate review recorded in the app never reaches gate health or the ECV series, and the flagship shows "No gate reviews recorded yet". | Two gate-decision models. | G-01 (done) |
| Recording a Kill leaves the project active at its stage. | A decision is stored but changes nothing. | G-03 (done) |

## Owner decisions on the specs' questions

The owner accepted every default on 2026-12-09.

| # | Question | Decision | Item |
|-|-|-|-|
| 1 | Model order: the project record embeds a PRISM evaluation and a gate decision. | Move those record schemas into `projects`; ADR order unchanged. | X-01 |
| 2 | Gate numbering: does `gateNumber` mean the last gate passed? | Yes. Lite holds Gates 1, 3 and 5, XPress Gates 1 and 3. Stored demo gates stay. | G-02, G-03 |
| 3 | May five small charts leave Recharts for plain SVG, changing the AGENTS.md chart rule? | Yes: funnel, innovation mix, scenario bars, Portfolio Map, Monte Carlo histogram. | U-31, U-32 |
| 4 | Does a post-launch review complete the project? | Only a Final review. | G-06 |
| 5 | Demo additions: two Conditional Go conditions and plan values on one gate snapshot. | Yes; no stage or gate changes. | G-10, G-11 |
| 6 | Ship the flagship with a sample three-model AI jury? | Yes, named "Sample run (model)". | P-03 |
| 7 | AI jury thresholds: agreement band 5 points, team gap flag 10 points. | Yes, as named PrismOS conventions. | P-03 |
| 8 | Do on-hold projects count in a bucket's resource share? | No; the chart note counts them. | S-02 |
| 9 | Add the R4 point (66.4, 59.0) to `DEFAULT_PS_MODEL`? | No. | P-09 |
| 10 | Where objectives live. | A Strategy page in the sidebar, with bucket targets moved there. | S-06 |
| 11 | Add an AI-adoption project to the default demo? | Yes. | S-12 |
| 12 | Take ECV Two-Factor off the project financials? | Yes; it stays in Methodology. | U-25 |
| 13 | One brand mark, and a light-navy primary in dark mode? | Yes; amber stays the accent. | U-29 |
| 14 | CSV import of an exported CSV. | Refuse it and point to Import JSON. | X-09 |
| 15 | Catch-up DB migrations for the 39 existing fields. | One per field, generated in one PR. | X-04 |

## Decided (2026-12-09)

- The module move happens in one go before any feature work; types then come from the Zod schemas, with `exactOptionalPropertyTypes` on.
- DB mode keeps per-field columns.
- `DEFAULT_PS_MODEL` stays as it is; P-09 documents the gap to Cooper's 2026 examples.
- Strengths rank by weighted impact everywhere. No PRISM score or Ps shows until all 7 criteria are scored.
- A strategic bucket's actual is its share of resources remaining.
- Stage-to-gate mapping depends on the process variant; the demo data stays.
- Objectives and key results get full management, with targets and progress.
- Cooper features in scope: Conditional Go, the gate monitor, the Value-Based Scorecard, the supply and vulnerability check, the AI jury, AI-PRISM-style output, the AI audit trail, the Stage 1 prompt pack, research-doc updates, the eco-design checklist, the 65-point line and the AI-adoption track.
- Quick fixes: a CSV byte-order mark, a confirm before any import that replaces data, the MRL-lags-TRL flag and a darker destructive token.
