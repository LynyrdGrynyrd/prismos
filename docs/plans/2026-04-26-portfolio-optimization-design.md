# Portfolio Optimization — Tier 1 Design (Plan v2)

**Date:** 2026-04-26
**Source-of-truth research:** `docs/research/21-portfolio-optimization-algorithms.md` § Addendum 2026-04-26
**Status:** **SHIPPED as v0.3.0 (2026-04-26)** — see `CHANGELOG.md` § [0.3.0]. Plan was v2 (revised after 4-agent research dispatch + 3-agent critique pass).
**Active scope this cycle:** Tier 1 only (MILP via YALPS). Tier 2 NSGA-II Pareto plan exists at `2026-04-26-portfolio-optimization-tier2-design.md` (FROZEN at v5, de-prioritized).

---

## Why Plan v2 (vs v1)

V1 was drafted, then critiqued by 3 parallel agents (architect / scope-risk / cost-tier). Convergent must-fixes that v2 incorporates:

1. **Cooper-extending framing**, not "money left on the table" supersedes (architect + scope-risk).
2. **Zod versioning** on `OptimizationConstraint` + `algorithm` discriminator on saved scenarios (architect).
3. **Define `/api/dal/optimize` route comment now**; pure-fn signature in lib/, future API route wraps (architect).
4. **NSGA-II validation expanded** beyond ZDT1 to include pymoo reference comparison + DTLZ2 + snapshot tests (scope-risk).
5. **3 missing verification gates** added: determinism, main-thread blocking, license-recheck cadence (scope-risk).
6. **Optimizer-specific test fixture** built first; existing `phase2-projects.ts` lacks prereq/mutex/bucketTag (scope-risk).
7. **Effort revision** 12-16h → 20-32h total; **split Tier 1 + Tier 2 across cycles** to reduce commit risk (scope-risk).
8. **Pareto UX**: scatter+knee FIRST, parallel-coords behind toggle (scope-risk).
9. **Scenario-mean MILP wrapper** (~2h add-on) bridges to perceived-uncertainty expectation (scope-risk).
10. **Cascade error UX** enumerated (scope-risk).
11. **Stay flat in `lib/`** (`lib/optimizer-*.ts` prefix), don't half-introduce subfolders (architect).
12. **NSGA-II core → Opus** (highest single-step correctness risk; cost-tier called this "biggest miss in v1"). Pareto UX → Sonnet (documented pattern, not Opus-bait).

---

## Cooper positioning (LOCKED)

PrismOS does NOT supersede Cooper. **Greedy-by-PI remains the default optimizer.** MILP is opt-in, surfaced as:

> *"Greedy-by-PI is the practitioner standard (Cooper, RTM 2025). MILP exposes the optimality gap and unlocks multi-constraint cases — bucket bounds, mutex, prerequisites — that greedy-by-PI cannot express."*

Saved scenarios carry an `algorithm: 'greedy' | 'milp'` discriminator. No auto-best.

---

## Verification gates (must close before any code)

1. ✅ `yalps` MIT confirmed via `npm view yalps license` (2026-04-26)
2. ✅ `highs` MIT confirmed via `npm view highs license` (2026-04-26)
3. ✅ `glpk.js` GPL-3.0 confirmed (2026-04-26) — REJECTED
4. ⏳ **G1**: YALPS MILP correctness on prereq/mutex + **determinism check** (same input → bit-identical output across 100 runs — required for snapshot-stable Vitest)
5. ⏳ **G2**: Bundle-size measured with `@next/bundle-analyzer` + **main-thread block measured at n=200** (Web Worker decision)
6. ⏳ **G3**: Google Scholar MCTS-for-capital-budgeting prior-art search (Tier 3 framing only — affects no code this cycle)
7. ⏳ **G4**: Create `docs/architecture/dependency-audit.md` with 6-month recheck calendar

---

## Tier 1 step table

| # | Step | Files | Model | Effort |
|--|--|--|--|--|
| **G. Verification gates (parallel-Haiku batch)** | | | | |
| G1 | YALPS sandbox correctness + determinism | sandbox file | Haiku | 25 min |
| G2 | Bundle-size + main-thread benchmark | `next.config.ts`, benchmark | Haiku | 25 min |
| G3 | Google Scholar MCTS-for-capital-budgeting search | docs note | Haiku | 30 min |
| G4 | `docs/architecture/dependency-audit.md` ledger | new file | Haiku | 15 min |
| **F. Fixture build (precedes A4)** | | | | |
| F1 | `lib/__tests__/fixtures/optimizer-projects.ts` — adds prereq/mutex/bucketTag fields | new file | Sonnet | 40 min |
| **A. Tier 1 — MILP foundations** | | | | |
| A1 | Add `yalps` to `package.json` + `// REJECTED: glpk.js GPL` comment | `package.json` | Haiku | 5 min |
| A2 | `lib/optimizer-types.ts` — `OptimizationConstraint` discriminated union + `version: 1` + Zod schema + `algorithm` discriminator on `ScenarioResult`. **Stay flat in `lib/`**. | new + extend `types/scenario.ts` | Haiku | 35 min |
| A3 | `lib/optimizer-milp.ts` — pure `optimizePortfolioMilp()`. Cascade-error states (no-projects / infeasible+bindingConstraint / timeout+bestFeasible). | new file | Sonnet | 75 min |
| A4 | Tests for A3 using F1 fixtures + 100% lib/ coverage + snapshot test | new test file | Sonnet | 70 min |
| A5 | `optimizePortfolioMilpScenarioMean()` — runs MILP on P10/P50/P90 input vectors from `lib/monte-carlo.ts`. Bridges to perceived-uncertainty expectation. | extend `lib/optimizer-milp.ts` + tests | Sonnet | 50 min |
| **B. Tier 1 — UI surface** | | | | |
| B1 | `/scenarios` algorithm picker (Greedy / MILP / MILP+Scenario-Mean) + side-by-side compare card with **Cooper-extending framing**. Cascade-error UX. Lazy-loaded. | `app/(app)/scenarios/page.tsx` + 2 new components | Sonnet | 75 min |
| B2 | Tests for B1 — picker behavior + comparison card + all 3 error states + vitest-axe | new test file | Sonnet | 50 min |
| **C. Reserve future surface** | | | | |
| C1 | Empty `app/api/dal/optimize/route.ts` stub with TODO + JSDoc pointer | new stub | Haiku | 5 min |
| **E. Closeout** | | | | |
| E1 | Update `docs/ROADMAP.md` Phase 5 — Tier 1 shipped | `docs/ROADMAP.md` | Haiku | 10 min |
| E2 | Append entry to `docs/plans/work_journal_v2.md` | `work_journal_v2.md` | Haiku | 15 min |
| E3 | `CHANGELOG.md` 0.2.0 → 0.3.0 + version bumps | 4 files | Sonnet | 25 min |
| E4 | Full test + build + commit chain | n/a | Haiku | 15 min |

**Total:** ~565 min ≈ 9.4h agent-effort (with parallelism, ~7-8h wall-clock).

---

## Dependency graph (Tier 1)

```
G1 ─┐
G2 ─┼─→ F1 ─→ A1 → A2 → A3 → A4 → A5 ─→ B1 → B2 ─→ E1 → E2 → E3 → E4
G3 ─┤                            └─→ C1 (parallel-trivial stub)
G4 ─┘
```

**Parallel batches:**
- Phase 1 (~30min wall): G1+G2+G3+G4 (4 Haiku in parallel)
- Phase 2 (~40min): F1 sequential (Sonnet)
- Phase 3 (~3.5h): A1→A2→A3→A4→A5 sequential (each builds on the last)
- Phase 4 (~2h): B1→B2 sequential; C1 parallel-trivial
- Phase 5 (~1h): E1→E2→E3→E4 sequential

**Critical path:** G2 (25) → F1 (40) → A1 (5) → A2 (35) → A3 (75) → A4 (70) → A5 (50) → B1 (75) → B2 (50) → E3 (25) → E4 (15) = **~7.5h wall-clock**.

---

## Model-tier summary

| Tier | Count | Steps |
|--|--|--|
| **Haiku** | 8 | G1, G2, G3, G4, A1, A2, C1, E1, E2, E4 |
| **Sonnet** | 7 | F1, A3, A4, A5, B1, B2, E3 |
| **Opus** | 0 | (Tier 1 has no Opus-tier work; NSGA-II in Tier 2 will use Opus for T2-A + T2-C) |

**Cost rationale:** Tier 1 is YALPS-library-driven — no novel-algorithm code. The judgment risk is in fixture design, error-cascade UX, and Cooper-extending framing copy (all Sonnet-appropriate). NSGA-II's algorithmic-correctness risk lives in Tier 2.

---

## Tier 2 (DEFERRED — sketch only)

For planning continuity. Not active commit this cycle.

| # | Step | Model | Effort |
|--|--|--|--|
| T2-A | `lib/optimizer-nsga2.ts` — Deb et al. 2002 NSGA-II (~300 LOC) | **Opus** (highest correctness risk; fast-non-dominated-sort + crowding-distance bug trap) | 120 min |
| T2-B | Tests: ZDT1 + DTLZ2 + **pymoo reference comparison** (fixed seed; hypervolume + IGD within 5%) | Sonnet | 90 min |
| T2-C | `lib/optimizer-nsga2-portfolio.ts` — 4-objective wrap [maxECV / minRisk / minBucketDeviation / maxNPVI] | **Opus** (4-objective sign+normalization where Sonnet hand-waves) | 60 min |
| T2-D | Portfolio-NSGA tests | Haiku | 50 min |
| T2-E | `components/portfolio/ParetoFrontierView.tsx` — scatter+knee FIRST; parallel-coords behind "Show all objectives" toggle | Sonnet | 75 min |
| T2-F | Component tests + `/portfolio/optimize` route wiring | Sonnet | 60 min |

**Tier 2 estimated effort:** ~7-9h. Total cycle would be ~3-4 working days at ~3h/day or one focused 8h day.

---

## Out of scope (explicit)

- Tier 2 NSGA-II — separate cycle
- Tier 3 stochastic SAA + CVaR — phase 3
- MCTS / RL — wrong algorithms at this scale + no verified prior published work (per Report 21 addendum)
- HiGHS-WASM upgrade path — only if YALPS bundle/perf inadequate
- Hand-rolled simplex/branch-and-bound — wrong-coded; YALPS is mature
- Auto-apply optimizer recommendations — informational only

---

## Risk register

| Risk | Mitigation |
|--|--|
| YALPS infeasible / wrong on prereq+mutex | G1 sandbox before A3 |
| YALPS bundle blows /scenarios route | G2 measures; dynamic-import always; `/api/dal/optimize` future fallback (C1 reserves the path) |
| YALPS main-thread block at n=200 | G2 measures; Web Worker if needed |
| YALPS upstream stale/abandoned | G4 ledger flags 18-month recheck |
| Saved scenarios break when constraint types added | A2 Zod versioning |
| Cooper relationship damaged by "supersedes greedy" framing | B1 Cooper-extending copy locked; greedy stays default |
| `glpk.js` GPL trap re-tripped by future agent | A1 inline rejection + G4 ledger |
| "Where's portfolio uncertainty?" early feedback | A5 scenario-mean MILP bridges expectation |
| NSGA-II subtle bug (Tier 2) | T2-B pymoo reference; T2-A Opus-tier |
| Pareto UX incomprehensible (Tier 2) | T2-E scatter+knee FIRST; parallel-coords toggled-off default |

---

## Provenance

- **Phase A research**: 4 parallel research subagents (LP/exact-knapsack, multi-objective/Pareto, MCTS/RL, JS-ecosystem-license-audit) returning structured findings with `[verified]` / `[unverified]` / `[engineering judgment]` tags. All `[unverified]` items flagged for follow-up.
- **`npm view` verification gates** closed in real time (yalps + highs + glpk.js + javascript-lp-solver license + version + maintainer confirmed). Two of the agents' guesses were wrong (`highs-js` doesn't exist on npm — correct name is `highs`; `javascript-lp-solver` is Unlicense not MIT). Verification caught both.
- **Phase B synthesis**: appended as 2026-04-26 Addendum to existing `docs/research/21-portfolio-optimization-algorithms.md` rather than duplicating into a new Report 30.
- **Phase C plan v1**: drafted with model-tier annotations + parallel/sequential dependency graph.
- **Phase D critique**: 3 parallel subagents (architect / scope-risk / cost-tier). Convergent must-fixes from multi-agent agreement applied.
- **Phase E (this doc)**: plan v2 incorporates all must-fixes + most should-fixes.
