# Portfolio Optimization — Tier 2 (NSGA-II Pareto frontier)

**Status:** Plan **v5 — FROZEN + DE-PRIORITIZED** after FOUR rounds of agent critique. v0.4.0 shipped projected NPVI instead (round-4 pre-mortem flagged Tier 2's "John ran it twice / Cooper sent polite ack" failure mode). **Revisit when usage signal warrants the Pareto investment** — i.e., users explicitly ask for multi-objective trade-off views, OR a v0.4.x cycle has Opus budget to spare. **No further critique rounds.**
**Date:** 2026-04-26
**Predecessor:** [Tier 1 design](./2026-04-26-portfolio-optimization-design.md) (shipped as v0.3.0)
**Research base:** [Report 21 § Multi-Objective](../research/21-portfolio-optimization-algorithms.md) + 4 Phase-A research subagents

**Active scope:** Tier 2 **MVP** — 2-objective Pareto frontier (**ECV + Bucket-Deviation**) + Recharts scatter + knee + **"Apply this point as scenario" action** (V5-2) + **Cooper-DM script artifact** (V5-3).
**Formally cut to v0.4.1** (no patch promise — V5-4): Risk objective. Patch-in-1-week was the worst middle ground.
**Deferred to v0.4.1 (anchored to GAC Q2 portfolio review):** parcoords SVG, projected NPVI + financial-calculator refactor, M-D HSO, 30-seed Wilcoxon, DTLZ2 fixtures, real-coded operators.
**Tier 3** (stochastic SAA + CVaR) deferred indefinitely.

---

## What changed from Plan v4 (round-4 critique — FINAL)

Round 4 dispatched 3 perspectives: pre-mortem failure-mode, read-the-plan-execute, plan-meta diminishing-returns honesty check. Mixed signal — **plan-meta agent confirmed we've crossed into over-planning** (LOC growth accelerating, signal-to-noise ratio dropped 3× in round 3) — but two agents still surfaced load-bearing items. v5 applies those, takes the meta-cuts, and **declares freeze**.

| # | Change | Source | Effect |
|---|--------|--------|--------|
| **V5-1** | **NEW: T2-A signature lock block** (locked types + AbortSignal contract + yield API + direction convention + pymoo binary-vs-real ZDT1 protocol) embedded directly in T2-A row. Resolves 7 blocking questions that would have stopped a fresh-agent T2-A author cold | read-the-plan-execute (BLOCKED-ON-7-QUESTIONS verdict) | Plan becomes directly executable; eliminates 30-60 min of clarification round-trips per fresh agent |
| **V5-2** | **MOVE FROM v0.4.1 TO v0.4.0**: "Apply this point as scenario" button in `ParetoFrontierView` — every frontier point gets an action that saves to v0.3.0's existing saved-scenarios store. ~60 min Sonnet, no new dependencies | pre-mortem (top single fix) | Converts insight to action. Without this, NSGA-II is a screenshot factory — pre-mortem agent's most-likely failure mode (John ran it twice) |
| **V5-3** | **NEW STEP T2-DM**: `docs/demo/cooper-dm-script.md` — 3 drafts ≤150 words each, leading with a validation question ("Did we get this right?"), pre-decided which to send + branch on Cooper's likely 1-sentence response. Reframes success criterion from "demo artifact exists" → "Cooper replied with a substantive sentence" | pre-mortem | The Cooper-DM was never actually drafted in plans v1-v4; the artifact ≠ the conversation. ~60min Opus |
| **V5-4** | **FORMALLY CUT Risk objective to v0.4.1** — strikes the v0.4.0.1 "patch within ~1 week" middle-ground. Patch-tracking artifact (`v0.4.x-deferred.md`) still exists for the 7 deferred items; CHANGELOG `[Unreleased]` empty | pre-mortem | "1-week patch" never ships when other things appear; either fold into v0.4.0 (rejected — Cooper-narrative complexity) or formally cut. Picks formal cut |
| **V5-5** | **NEW: degenerate-real-portfolio test fixture** — 5 projects, 1 bucket, frontier collapses to 2-3 points. Render alternative empty-state: *"Your portfolio doesn't have enough bucket diversity to show a trade-off — try MILP for this size."* Linked from same fixture file | pre-mortem | Locked demo-fixture invariant test only protects the demo; real GAC portfolios are sparse |
| **V5-6** | **META-CUTS** (plan-meta over-planning items): (a) V4-7 dark-mode matrix 10 rows → 4 (frontier/dominated/knee/baselines only — others inherit Tailwind tokens); (b) V4-9 split — AbortSignal ships v0.4.0, scheduler-yield + analytics ship v0.4.1; (c) V4-15 Docker-pinned regenerate script DEFERRED until pymoo bumps a major version (YAGNI); (d) V4-2 keep ONLY `ci/no-math-random-in-optimizer.sh`; the misframings grep is whack-a-mole and bundle-budget belongs in existing bundle-analyzer pass; (e) V4-1 CLAUDE.md section tightened ~40% (drop content already enforced by V4-4 JSDoc + V4-2 CI) | plan-meta | Round 3 load-bearing rate was 25%; this row prunes the 75% that was governance-theater |
| **V5-7** | **PLAN FROZEN.** Header marker. No round-5 critique. Implementation begins next. Reality teaches what review can no longer teach | plan-meta (recommendation: "no round 5; freeze v4 with cuts; ship") | Time-to-market opportunity cost was real; further rounds yield diminishing returns |

**Net plan effect:** ~60 min added (V5-1 spec-block, V5-2 button, V5-3 DM script, V5-5 fixture) − ~75 min cut (V5-6 meta-cuts on dark-mode/observability/Docker/CI/CLAUDE.md tightening) = **roughly net zero on critical path**. Risk-objective deferral saves ~3h that v4 plan misallocated to a 1-week patch ghost. **Critical path: ~10.5-11h → ~10-10.5h.**

---

## T2-A signature lock (V5-1) — LOCKED CONTRACT

Add to T2-A authoring context. Resolves the 7 blocking questions a fresh agent surfaced in round-4 read-the-plan-execute:

```ts
// lib/optimizer-nsga2.ts (NEW — generic NSGA-II core)

export interface Nsga2Options<G> {
  popSize: number;                          // default 100 (Deb 2002)
  generations: number;                      // default 200
  rng: () => number;                        // REQUIRED — no default; production callers pass Math.random
  randomGenome: () => G;
  evaluate: (g: G) => number[];             // MINIMIZATION; positional objectives; wrappers negate maximize-objectives
  crossover: (a: G, b: G, rng: () => number) => [G, G];
  mutate: (g: G, rng: () => number) => G;   // pm closed over by caller
  repair?: (g: G) => G;                     // optional; runs between mutate and evaluate (resolves operator-order locked contradiction)
  signal?: AbortSignal;
  onGeneration?: (gen: number) => void;
  yieldEvery?: number;                      // default 10; uses setTimeout(0) for browser+node portability (NOT scheduler.yield())
}

export interface Individual<G> {
  genome: G;
  objectives: number[];
  rank: number;
  crowding: number;
}

export interface Nsga2Result<G> {
  frontier: Individual<G>[];                // rank-0 of final population
  finalPopulation: Individual<G>[];
  generationsCompleted: number;
  aborted: boolean;                          // true iff signal fired; partial result returned, NEVER throws on abort
}

export async function runNsga2<G>(opts: Nsga2Options<G>): Promise<Nsga2Result<G>>;
```

**Locked conventions:**
- **Direction:** minimization. T2-K wrapper negates ECV (maximize → minimize-negative).
- **AbortSignal contract:** complete current generation, return partial result with `aborted: true`. NEVER throws.
- **Yield mechanism:** `await new Promise(r => setTimeout(r, 0))`. Portable across browser + node/vitest.
- **Tiebreaker (generic):** when `Individual<G>.id` absent, sorts tiebreak by original-input index ascending. Wrappers carry id-based tiebreakers.
- **`crowdingDistance`** returns parallel `number[]` (pure; no mutation) — matches Tier 1 pure-function preference.
- **Pymoo ZDT1 protocol** (resolves T2-B fixture-shape contradiction): pymoo runs **binary** NSGA-II with chromosome length 30 + 1/n bit-flip mutation — matches T2-A's binary setup. T2-B fixtures use this configuration. G1 script must specify this.

**JSDoc citations to land in T2-A** (full prose, save the lookup):
- `@see Deb, K., Pratap, A., Agarwal, S., & Meyarivan, T. (2002). "A fast and elitist multiobjective genetic algorithm: NSGA-II." IEEE Transactions on Evolutionary Computation 6(2): 182-197. DOI: 10.1109/4235.996017`
- `[verified DOI]` tag on `fastNonDominatedSort`, `crowdingDistance`
- `[PrismOS-original]` tag on `runNsga2` (orchestration shape)

**V4-4 load-bearing comments landing in T2-A** (2 of 6):
- `// LOCKED ORDER — reordering will silently degrade Pareto quality — see plan v5 V3-4` (above generation loop)
- `// generic callback — wrapper supplies binary uniform; SBX/polymut deferred to v0.4.1 (real-coded only)` (at `crossover`/`mutate` parameter docs)

---

## What changed from Plan v3 (round-3 critique)

A third critique team (adversarial / future-self / cross-cutting) surfaced 20 issues. Triple convergence on: **~70% of v3's rigor lives only in the design doc and won't survive 6 months of refactors** — the highest-leverage v4 intervention is extracting design-doc lock-ins into in-code, in-CLAUDE.md, in-CI artifacts.

| # | Change | Source | Effect |
|---|--------|--------|--------|
| **V4-1** | **NEW: `## Optimization framework` section in CLAUDE.md** locking the Cooper-extending three-algorithm stack, provenance-tag convention, forbidden phrasings, locked operator order, determinism rules, and `lib/` file-organization rules. Paste-ready text in this doc § "CLAUDE.md additions" | future-self (single highest-leverage intervention) | Every fresh agent reads CLAUDE.md on session start; design-doc-only locks become session-loaded invariants |
| **V4-2** | **NEW: 3 CI grep checks** — (a) `ci/no-math-random-in-optimizer.sh` (forbids module-level Math.random in optimizer-nsga2*.ts), (b) `ci/no-cooper-misframings.sh` (greps `components/scenarios/**` and `app/**` for forbidden phrasings), (c) `ci/check-bundle-budget.sh` (asserts NSGA-II chunk ≤15KB). Same shape as existing pre-push report-09 check | adversarial C2/C3/M4 | Enforces design-doc lock-ins at PR time; defends against well-meaning refactors |
| **V4-3** | **Demo fixture integrity guards** — separate `cooper-demo-portfolio.invariants.test.ts` asserting greedy-knee distance bounds, frontier cardinality bounds, greedy-not-dominated-by-frontier; mandatory provenance comment header (`// Synthetic data — NOT real GAC, NeoGraf, Aropha, or any client portfolio`); top-of-file `// DO NOT regenerate snapshot without re-reading docs/demo/cooper-narrative.md` warning | adversarial C1, cross-cutting P1-7 | Snapshot-only protection insufficient; structural invariants needed |
| **V4-4** | **Load-bearing JSDoc comments at every design-doc-only lock**: `kneeIsNull===true is INTENTIONAL on concave fronts — see V3-6` in `findKnee` and `ParetoFrontierView`; `Reference dots computed in ParetoFrontierView, NOT here — prevents YALPS bundle bloat — see V3-5` in `optimizer-nsga2-portfolio.ts`; `LOCKED ORDER — reordering will silently degrade Pareto quality — see V3-4` at the generation loop; `// generic callback — wrapper supplies binary uniform; SBX/polymut deferred (real-coded only)` at the operator parameters; `Recharts <Scatter line> requires pre-sorted X` near the sort call; `LAST-VERIFIED: 2026-04-26. 17 projects = locked demo asset` at the fixture head | future-self | Inline survives refactor; design doc doesn't |
| **V4-5** | **NEW: `docs/plans/v0.4.x-deferred.md` tracking artifact** — append-only ledger of 8 deferred items with `STATUS: deferred / shipped / abandoned / rolled-into-vX.Y` columns. Updated by every release. CHANGELOG `[Unreleased]` section pre-populated with v0.4.0.1 Risk-objective commitment | future-self, adversarial H6 | Combats vapor: Tier 1's "Tier 2 deferred" sketch already drifted before this plan was written |
| **V4-6** | **NEW: `docs/plans/index.md`** — one-table-per-section layout (Active / Shipped / Archived). Adds `STATUS:` line atop every plan doc. CHANGELOG entries link plan paths | future-self | `docs/plans/` is already 28 files deep with no index; Tier 1 vs Tier 2 plans look identical to fresh agent |
| **V4-7** | **Dark-mode color matrix** for T2-M (10-row table with named tokens, light + dark hex, WCAG ratios). Vitest-axe runs TWICE (light + dark) | cross-cutting P0-1 | Recharts doesn't auto-switch with next-themes; named tokens + dual-mode test mandatory |
| **V4-8** | **a11y triple**: (a) `prefers-reduced-motion` mocked test asserts no animate-* classes applied; (b) keyboard nav across Pareto points via `<button>` in `<foreignObject>` OR parallel hidden `<ul role="listbox">` (decision documented); (c) mobile responsive — Sheet on `< sm` for detail panel, `flex flex-wrap` controls, sub-360px out of scope | cross-cutting P0-2/P0-3/P0-4 | vitest-axe doesn't catch any of these; explicit specs needed |
| **V4-9** | **Production observability**: (a) `track('nsga2_complete', { runtimeMs, n, generations, frontierSize, kneeIsNull })` via `@vercel/analytics` (numeric-only payload, NO project IDs/names); (b) sanity invariant `console.error` + analytics track + degrade to `cascade=error` (don't crash); (c) AbortSignal parameter to `optimizeNsga2Portfolio` for unmount-during-run; (d) inter-generation scheduler yield every 10 generations | cross-cutting P1-5/P1-6/P2-11 | Currently silent; if cascade fires John has no signal |
| **V4-10** | **localStorage schema lock** — `{ runs: number, lastRunAt: ISO, lastFrontierSize: number, lastRuntimeMs: number }`; T2-O assertion: localStorage value contains zero substring matches of any project name. Also: append-only `Date.now()`-keyed entries instead of read-modify-write counter (multi-tab race protection) | adversarial H3, cross-cutting P1-7 | Privacy + multi-tab consistency |
| **V4-11** | **v0.3.0 → v0.4.0 schema-migration test** — fixture `lib/__tests__/fixtures/scenarios-v0.3.0.json` containing 2-3 hand-rolled saved scenarios (greedy + milp + milp-scenario-mean); `safeParse` succeeds for all after v0.4.0 schema change | cross-cutting P1-9 | Zod `version: 1` is in place but untested for migration |
| **V4-12** | **First-run UX + i18n forward-compat**: (a) `<Info>` icon adjacent to T2-M title with Cooper-positioning Tooltip; (b) all Pareto-frontier user-facing copy colocated in `components/scenarios/pareto-strings.ts` exporting `PARETO_COPY` constants (no i18n lib — just colocation; ~15 min cost) | cross-cutting P1-8/P2-12 | Tier 1 missed first-run callout; future i18n migration deferred but not blocked |
| **V4-13** | **3 explicit "Out of scope" lines** added: sub-360px viewport, server-side telemetry of project content, i18n localized copy | cross-cutting | Removes silent assumed-in-scope |
| **V4-14** | **Knee-disclaimer text single-sourced** — `KNEE_DISCLAIMER_COPY` constant exported from `pareto-strings.ts`; component AND test import same constant. Test exact-string equality, not regex substring | adversarial H2 | Regex on substring lets rendered text drift from V3-10 wording while passing |
| **V4-15** | **Pymoo fixture reproducibility lockdown**: `regenerate-fixtures.sh` script using `python:3.11-slim` Docker image with pinned versions (pymoo, numpy, scipy); writes `fixture-hash.txt` next to each JSON; CI verifies hash matches before running comparison tests; any regeneration MUST update hash in same commit | adversarial H5 | Different scipy minor → different floats → silent oracle shift |
| **V4-16** | **Concurrent "Run" guard in T2-M**: button disabled while `runState.kind === 'loading'` (mirror Tier 1) + `latestRunIdRef` for stale-completion ignore. Documented in T2-M spec | adversarial H4 | Two NSGA-II in flight → state race → flickering frontiers |
| **V4-17** | **Operator-order test + kneeIsNull render-branch test** explicitly named: `'GENERATION ORDER LOCKED: crossover → mutation → repair → fitness-eval (see plan v3 V3-4)'` and `'kneeIsNull===true → no <ReferenceDot> AND "no knee detected" text'`. Test names themselves become rot guards | adversarial M2/M3 | JSDoc rots; test names visible in CI output |
| **V4-18** | **Performance test bumped to n=300** (3000ms CI budget); decision rule: if `dominatedPoints.length > 200`, render dominated as single `<Scatter>` with uniform fill (no per-cell). T2-K hard cap at 500 projects | cross-cutting P1-5, adversarial L5 | Real GAC portfolios can hit 300+; 530-point per-cell render is borderline |
| **V4-19** | **cooper-narrative.md discoverability**: linked from README ("Demo narrative: Cooper-extending optimizer trio"), CLAUDE.md "Shipped Features" section, and `docs/research/index.md`. Top-of-file `<!-- referenced by README.md, CLAUDE.md, docs/research/index.md -->` HTML comment | adversarial H1 | Cooper-DM cold reader will not find a `docs/demo/` artifact |
| **V4-20** | **mulberry32 self-test golden-value regression guard** — first 5 outputs of `mulberry32(42)` asserted against hardcoded floats. Comment: "Any change must update these AND regenerate pymoo fixtures" | adversarial M1 | 8-LOC inline impl gets "improved" silently |

**Cumulative effect:** the plan stops being a snapshot of decisions and starts being a *production blueprint that survives*. Most v4 changes are <30min each (CI scripts, JSDoc comments, constants). Critical-path impact: ~9h → **~10.5-11h**.

---

## Cooper positioning (LOCKED — round 2 reframe + V4-1 CLAUDE.md extraction)

**Required UI framing:**

> "Greedy-by-PI is Cooper's recommended single-objective method. MILP exposes the optimality gap. **NSGA-II surfaces the Cooper Strategic-Buckets trade-off curve — every portfolio along the frontier is a different answer to 'how much ECV are you willing to give up to stay on your bucket targets?'** Use it when the highest-ECV portfolio drifts too far from your strategic mix."

**Required knee-point disclaimer (every UI surface where the knee appears, single-sourced via V4-14):**

> "★ marks the steepest trade-off knee — past this point, ECV gains require disproportionate bucket drift. Visual aid, not a recommendation."

**Forbidden phrasings (also enforced by V4-2 CI grep):**
- ❌ "NSGA-II improves on MILP" (different problem class)
- ❌ "Optimal portfolio" without the multi-objective qualifier
- ❌ "The knee point is the recommended portfolio" (it's a geometric construct)
- ❌ "Cooper recommends NSGA-II / Pareto / knee selection" (he doesn't publish on any of these)
- ❌ "Not a Cooper-published recommendation" in user-facing copy

**Required code-side tags** (definition added to CLAUDE.md per V4-1):
- `[PrismOS-original]` JSDoc on `findKnee`, `optimizeNsga2Portfolio` wrapper, `portfolioBucketDeviation` (L1-norm choice)
- `[verified DOI/URL]` JSDoc with primary citations (Deb 2002, Das 1999, Zitzler 1999, Cooper & Edgett 2001 Ch. 4)

---

## CLAUDE.md additions (V4-1, tightened ~40% per V5-6e — paste-ready)

T2-Q appends this section to `/home/john/prismos/CLAUDE.md` after `## Dependency policy`. Tightened to drop content already enforced by V4-4 JSDoc + V4-2 CI:

```markdown
## Optimization framework

PrismOS extends, never supersedes, Cooper. Three-algorithm stack:

| Algorithm | Role | File |
|-|-|-|
| Greedy-by-PI | Cooper-recommended default | `lib/scenario-engine.ts` |
| MILP (YALPS) | Optimality gap + multi-constraint expressiveness | `lib/optimizer-milp.ts` |
| NSGA-II | Bucket-vs-ECV trade-off curve (Pillar 2 of Cooper) | `lib/optimizer-nsga2.ts` + wrapper |

**Cross-algorithm types** live in `lib/optimizer-types.ts`; never split by algorithm.

**Provenance tags (required JSDoc on every Cooper-related function):**
- `[verified DOI/URL]` — directly cites a published paper or book chapter
- `[PrismOS-original]` — our extension where Cooper is silent
- `[engineering judgment]` — implementation choice with no published basis
- `[unverified]` — claim awaiting citation; must resolve before release

**Determinism (NSGA-II):** `rng: () => number` is INJECTED, never module-imported. Production uses `Math.random`; tests pass `mulberry32(seed)`. Enforced by `ci/no-math-random-in-optimizer.sh`.

**Forbidden UI/copy phrasings (Cooper relationship damage):**
- "NSGA-II improves on MILP" / "Optimal portfolio" without multi-objective qualifier / "The knee point is the recommended portfolio" / "Cooper recommends NSGA-II / Pareto / knee selection" / "Not a Cooper-published recommendation" in user-facing copy

(Operator order, file-organization, bundle budget — enforced by load-bearing JSDoc + tests in code, not duplicated here.)
```

---

## CI check additions (V5-6d cut from 3 → 1)

ONE pre-push grep script, ~10 LOC:

**`ci/no-math-random-in-optimizer.sh`:**
```sh
#!/usr/bin/env bash
set -e
if grep -rn 'Math\.random' lib/optimizer-nsga2*.ts lib/portfolio-objectives*.ts 2>/dev/null; then
  echo "ERROR: Math.random found in optimizer module — must use injected rng. See CLAUDE.md § Optimization framework."
  exit 1
fi
```

Wired into `package.json` `lint` script.

**Cut from v4 (V5-6d):**
- `ci/no-cooper-misframings.sh` — whack-a-mole; forbidden phrase #6 ships in v0.4.1 and nobody updates the grep. Forbidden phrasings live in CLAUDE.md as a manual review anchor.
- `ci/check-bundle-budget.sh` — bundle budget belongs in the existing bundle-analyzer pass, not a separate script.

---

## Verification gates (must close before code lands)

| Gate | Subject | Model | Output | Effort |
|------|---------|-------|--------|--------|
| **G1** | NSGA-II reference solve in pymoo (Docker-pinned per V4-15) | Sonnet | Python script + `lib/__tests__/fixtures/pymoo-reference/zdt1-seed-{0..4}.json` (5-seed reference data) + `fixture-hash.txt` + `regenerate-fixtures.sh` | 45 min |
| **G2** | Bundle-budget **measurement** | Haiku | `docs/architecture/dependency-audit.md` measurement entry. Target ≤15 KB; if exceeded, ship as-is + Web Worker in v0.4.1 | 30 min |
| **G4** | Dependency-audit ledger update | Haiku | Append rejected libs (`nsga2`, `nsga-ii`, `@oraclaw/evolve`, `parcoord-es`, `@nivo/parallel-coordinates`, `react-parallel-coordinates`); confirm no new runtime deps | 20 min |

---

## Constraint-repair strategy + operator order (LOCKED)

| Constraint type | Repair strategy | Rationale |
|-----------------|-----------------|-----------|
| **budget** | Penalty in fitness — `riskScore += k × max(0, totalCost − budget)`, `k = 10 × max(ECV)` | Standard EMO; preserves Pareto diversity |
| **mutex** | Greedy-keep-highest-PI repair, ties broken by `project.id` lex ascending | Honors Tier 1 semantics; deterministic |
| **prerequisite** | Cascade-deselect — if `dependent` selected without `requires`, deselect `dependent` | Preserves chromosome validity |
| **strategicBucket** | Encoded as bucket-deviation OBJECTIVE in v0.4.0 | Avoids double-encoding |
| **gateStageCap** | Penalty in fitness — same shape as budget | Soft cap |

**Operator order LOCKED:**
```
1. binaryTournament(population, rng)      # selection (rank-then-crowding)
2. uniformCrossover(parents, rng)         # binary crossover
3. bitFlipMutation(offspring, rng, pm)    # binary mutation
4. repair(offspring)                      # mutex → prereq
5. evaluate(offspring)                    # objectives + budget/gateStageCap penalty
6. environmentalSelect(parents ++ offspring)
```

`repair` runs ONCE after mutation, BEFORE evaluation. Documented in V4-4 load-bearing JSDoc + V4-17 named test.

---

## Determinism invariants (LOCKED — V4-1 extracts to CLAUDE.md)

1. **`rng` is injected**, never module-imported. CI grep enforces.
2. **All sorts use stable comparator with explicit tiebreaker** (project.id lex ascending). Never return zero.
3. **Eval before sort, always.**
4. **`randomGenome` and `mutate` iterate genome positions in fixed order** (`for i = 0; i < n; i++`).
5. **Repair tiebreakers deterministic** — "greedy-keep-highest-PI" ties broken by id.
6. **Never iterate a `Set<object>` for stochastic decisions**.

T2-B determinism test: same `mulberry32(42)` seed → identical `frontier.map(p => p.selectedProjectIds.sort().join(','))` across two consecutive runs.

---

## Tier 2 step table (v4 — MVP with cross-cutting concerns)

### Phase 1 — Algorithm cores

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-A** | Hand-roll NSGA-II core: fast-non-dominated-sort, crowding-distance (∞ at boundaries with `fmax===fmin` guard), binary-tournament select, generic `crossover`/`mutate` callbacks, elitist (μ+λ) survival, INJECTED `rng` parameter, INTER-GENERATION yield every 10 gens (V4-9), AbortSignal support (V4-9). V4-4 load-bearing JSDoc at every locked invariant. Determinism invariants in JSDoc subsection | `lib/optimizer-nsga2.ts` (new) | **Opus** | 165 min |
| **T2-B** | NSGA-II tests: per-seed equality vs pymoo on ZDT1 (5 seeds); ≤5% HV gap; ≤10% IGD gap; frontier-cardinality assertion; set-coverage; no-self-domination property; **operator-order named test** (V4-17); crowding-distance ∞-position direct unit; **mulberry32 golden-value self-test** (V4-20); **repair-operator unit tests**; determinism test; **Math.random canary in separate file**. Actionable failure messages. AbortSignal cancellation test | `lib/__tests__/optimizer-nsga2.test.ts`, `lib/__tests__/test-helpers/mulberry32.ts` (new), `lib/__tests__/fixtures/pymoo-reference/`, `lib/__tests__/math-random-canary.test.ts` (new) | Sonnet | 120 min |
| **T2-C** | 2D hypervolume (sweep) + IGD. `r = nadir × 1.1` on normalized objectives. Pre-dedupe front; throw on points outside reference | `lib/optimizer-quality-indicators.ts` (new) | Sonnet | 45 min |
| **T2-D** | Quality-indicator unit tests: closed-form HV on 3-point 2D + IGD on `f₂ = 1 − √f₁`; HV-monotonicity property; IGD-self-zero property | `lib/__tests__/optimizer-quality-indicators.test.ts` | Haiku | 45 min |
| **T2-E** | 2D knee-point detector with **concavity-detection branch** (returns `null`); V4-4 load-bearing JSDoc | `lib/optimizer-knee-point.ts` (new) | Sonnet | 45 min |
| **T2-F** | Knee-point tests: convex (ZDT1), concave→null, near-linear→null, knee-on-frontier property, normalize-before-distance regression | `lib/__tests__/optimizer-knee-point.test.ts` | Haiku | 30 min |
| **T2-DEMO** | `docs/demo/cooper-narrative.md` 3-pane sequence + locked demo fixture (`cooper-demo-portfolio.ts` with V4-3 provenance comment + invariant test file) + 200-word digest of Cooper Ch.4 bucket framing | `docs/demo/cooper-narrative.md`, `lib/__tests__/fixtures/cooper-demo-portfolio.ts`, `lib/__tests__/fixtures/cooper-demo-portfolio.invariants.test.ts`, `lib/__tests__/fixtures/cooper-demo-portfolio.snapshot.json` | **Opus** (30) + **Sonnet** (90) | 120 min |
| **T2-DM** (V5-3) | `docs/demo/cooper-dm-script.md` — three drafts of the actual Cooper LinkedIn DM (≤150 words each), each leading with a specific validation question about a specific Cooper claim PrismOS implements. Pre-decision: which one to send. Pre-decision: branch on Cooper's likely 1-sentence response (substantive engagement vs. polite ack vs. ghost). Reframes success criterion: "Cooper replied with a substantive sentence (≥1 specific noun about the chart)" — not "demo artifact exists" | `docs/demo/cooper-dm-script.md` (new) | **Opus** | 60 min |

### Phase 2 — Portfolio objective wrap

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-G** | `portfolioBucketDeviation(projects, buckets)` adapter — `[verified]` Cooper Ch.4 + `[PrismOS-original]` L1 choice. Handles NaN-bucket + undefined-innovationType (V4 cross-cutting M6) | `lib/portfolio-objectives.ts` (new) | Haiku | 20 min |
| **T2-J** | Unit tests: happy/no-buckets/all-in-one/mixed/undefined-innovationType/NaN-input | `lib/__tests__/portfolio-objectives.test.ts` | Haiku | 35 min |
| **T2-K0** | Extend `lib/optimizer-types.ts`: `ParetoPointSchema`, `ParetoResultSchema` (5-state union), `ParetoDiagnosticsSchema` (HV, IGD, generations, runtimeMs, seed, normalizationBasis, kneeIsNull). Extend `ScenarioAlgorithmSchema` enum to add `'nsga2'`. Export `fundableProjects` from `lib/optimizer-milp.ts`. **V4-11 schema-migration test** with `scenarios-v0.3.0.json` fixture | `lib/optimizer-types.ts`, `lib/optimizer-milp.ts` (modify), `lib/__tests__/fixtures/scenarios-v0.3.0.json` (new) | Sonnet | 35 min |
| **T2-K** | `lib/optimizer-nsga2-portfolio.ts` — wraps NSGA-II for [maxECV, minBucketDeviation]. Reuses `fundableProjects`. Implements constraint-repair. **No greedy/MILP reference dots** (V3-5). **AbortSignal parameter** (V4-9). **Hard cap at 500 projects** (V4-18). V4-9 analytics emission. V4-4 load-bearing JSDoc on relocation rationale | New file | **Opus** | 75 min |
| **T2-L** | Portfolio-NSGA tests: empty/degenerate, MILP-on-frontier sanity (using shared `fundableProjects`), greedy-on-frontier reference, no-self-domination, mutex-honored, prereq-honored, better-project-property, runtime-perf at n=100 (<500ms local) AND **n=300 (<3000ms CI per V4-18)**, AbortSignal cancellation, hard-cap-rejection-at-501, **`degenerate-real-portfolio` test (V5-5)** — 5 projects, 1 bucket → frontier collapses to 2-3 points → `done.warning` substate fires alternative empty-state copy | `lib/__tests__/optimizer-nsga2-portfolio.test.ts`, extend `lib/__tests__/fixtures/optimizer-projects.ts` (add `DEGENERATE_REAL_PORTFOLIO` fixture) | Sonnet | 110 min |

### Phase 3 — UI surface

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-M** | `ParetoFrontierView.tsx` — Recharts ScatterChart with frontier line, knee star, gray dominated points, **render-mode threshold at 200 dominated→single Scatter** (V4-18), **`done.kneeIsNull===true` renders "no knee detected" message** (V3-6 + V4-4 comment), labeled greedy/MILP reference dots computed in T2-M (V3-5), distinct shapes + "Hide baselines" toggle, click → portfolio-detail panel (Sheet on `<sm` per V4-8). **NEW (V5-2): "Apply this point as scenario" button on every frontier point — wires into v0.3.0 saved-scenarios store via `lib/scenario-engine.ts` (no new dependencies); converts insight to action; addresses pre-mortem's most-likely failure mode.** 5-state cascade + `done.warning` (degenerate-real-portfolio empty-state copy: *"Your portfolio doesn't have enough bucket diversity to show a trade-off — try MILP for this size."*). V4-14 single-sourced disclaimer constant. Single dynamic-import boundary. **AbortSignal** (V4-9 partial — analytics + scheduler-yield deferred to v0.4.1 per V5-6b). **V4-10 localStorage schema** lock. **V4-12 `<Info>` Cooper-positioning Tooltip + pareto-strings.ts** colocation. **V4-16 runId guard** for concurrent runs. **Dark-mode color matrix (4 tokens — V5-6a cut from 10): frontier, dominated, knee, baseline-shapes; others inherit Tailwind tokens.** **V4-8 `motion-safe:` prefixes + keyboard nav pattern**. **V4-19 README + CLAUDE.md + research-index links** to cooper-narrative.md | `components/scenarios/ParetoFrontierView.tsx` (new), `components/scenarios/pareto-strings.ts` (new) | Sonnet | 150 min |
| **T2-O** | Component tests: **all 5 cascade states** + `done.warning` + `done.kneeIsNull===true→no <ReferenceDot>` (V4-17); knee-disclaimer exact-string assertion (V4-14); reference-dot **numeric coordinate assertions**; toggle works; usage counter increments; **vitest-axe in light AND dark modes** (V4-7); **`prefers-reduced-motion` mocked test** (V4-8); **keyboard `userEvent.tab()` traversal** (V4-8); **mobile-layout test** (V4-8); **localStorage no-PII assertion** (V4-10); AbortSignal-on-unmount cleanup; concurrent-run runId guard; Recharts `<ResponsiveContainer>` jsdom mock setup | `components/scenarios/__tests__/ParetoFrontierView.test.tsx`, `vitest.setup.ts` (modify) | Sonnet | 120 min |
| **T2-P** | Wire into `ScenarioPageContent.tsx` directly under `<OptimizerCompareCard>` | Modify | Haiku | 15 min |

### Phase 4 — Closeout

| # | Step | Files | Model | Effort |
|---|------|-------|-------|--------|
| **T2-CI** | Add 1 CI grep script (V5-6d cut from 3): `ci/no-math-random-in-optimizer.sh` only. Misframings grep is whack-a-mole; bundle-budget belongs in existing bundle-analyzer pass | `ci/no-math-random-in-optimizer.sh`, `package.json` (modify) | Haiku | 15 min |
| **T2-DOCS** | (a) Add `## Optimization framework` section to `CLAUDE.md` (V4-1); (b) create `docs/plans/index.md` (V4-6); (c) create `docs/plans/v0.4.x-deferred.md` (V4-5); (d) link `cooper-narrative.md` from README.md, CLAUDE.md, `docs/research/index.md` (V4-19); (e) `STATUS:` headers to Tier 1 + Tier 2 plans | 7 files (modify/create) | Haiku | 45 min |
| **T2-Q** | Append [0.4.0] entry to `CHANGELOG.md`; add `[Unreleased]` section pre-populated with v0.4.0.1 Risk-objective commitment + link to `v0.4.x-deferred.md`; bump version in `package.json`, `components/settings/settings-constants.ts`, `components/shared/Sidebar.tsx`; update SettingsTabs version test; update `docs/ROADMAP.md` Phase 5 note; append `work_journal_v2.md` entry | 7 files (modify) | Haiku | 35 min |
| **T2-R** | Full test suite + production build + commit chain | n/a | Haiku | 25 min |

---

## Total (v5)

| Phase | Critical-path effort | Notes |
|-------|----------------------|-------|
| Gates | 45 min (G1 longest, parallel) | T2-A starts concurrent with G1 |
| Phase 1 | T2-A + T2-B = 285min critical (T2-DEMO + T2-DM parallel) | T2-DM (60min Opus) and T2-DEMO (120min) both run parallel to T2-A/B |
| Phase 2 | T2-K0 + T2-K + T2-L = 220min critical | |
| Phase 3 | T2-M (150min, expanded for V5-2 Apply-button) + T2-O + T2-P = 285min serial | |
| Phase 4 | T2-CI (15min) + T2-DOCS + T2-Q + T2-R = 120min serial | V5-6d cut 2 of 3 CI scripts |

**Wall-clock with parallelism: ~10.5h** (one focused day; uncomfortable).
**Wall-clock if fully serial: ~17h.**

Net vs v4: +60 min (V5-1 spec block, V5-2 Apply-button, V5-3 T2-DM, V5-5 degenerate fixture) − 60 min (V5-6 meta-cuts) ≈ **net zero on critical path; same ~10.5h day.** Risk-objective deferral (V5-4) saves ~3h that v4 misallocated to a 1-week patch ghost.

---

## Model-tier summary (v4)

| Tier | Steps | Total min | Cost rationale |
|------|-------|-----------|----------------|
| **Opus** | T2-A, T2-K, T2-DEMO (Opus portion) | 270 | NSGA-II correctness traps + 2-obj wrap with novel constraint-repair design + Cooper-narrative framing |
| **Sonnet** | T2-B, T2-C, T2-E, T2-K0, T2-L, T2-M, T2-O, T2-DEMO (Sonnet portion), G1 | 735 | Test-shape, locked-spec UI, types extension, demo execution, expanded test coverage |
| **Haiku** | T2-D, T2-F, T2-G, T2-J, T2-P, T2-CI, T2-DOCS, T2-Q, T2-R, G2, G4 | 290 | Mechanical / verify-and-ship / pure-fixture tests / CI scripts / docs updates |

Total cost surface bumped slightly vs v3 (Sonnet +130min mostly on cross-cutting test additions; Haiku +70min on V4 docs/CI work). Opus stays concentrated on the two genuinely-novel correctness tasks.

---

## Out of scope (v0.4.0 only)

Cut from v0.4.0:

- **Risk objective** — ships as **v0.4.0.1 patch** within ~1 week (commitment tracked in `docs/plans/v0.4.x-deferred.md` per V4-5 + CHANGELOG `[Unreleased]`)
- **Projected NPVI + `calculateNpvi` `referenceDate` refactor** — v0.4.1 (own G3)
- **Parallel-coordinates SVG view** — v0.4.1 (toggle behind feature flag)
- **M-D HSO hypervolume recursion** — only if 3+-objective ships
- **30-seed Wilcoxon validation harness** — 5-seed sufficient
- **DTLZ2 reference fixtures** — ZDT1 only
- **Real-coded NSGA-II operators (SBX, polymut)** — binary uniform + bit-flip sufficient
- **Saving Pareto runs as scenarios** — needs UX design
- **Server-side `/api/dal/optimize` route** — Tier 1 stub reserves the path
- **Web Worker for NSGA-II** — only if G2 measurement triggers

**V4 explicit out-of-scope additions:**
- **Sub-360px viewport** — chart degrades to "View on larger screen" message; not actively designed for
- **Server-side telemetry of project content** — Vercel analytics receives ONLY numeric aggregate fields (runtimeMs, frontierSize, errorPhase). No PII, no portfolio data
- **i18n / localized copy** — strings colocated in `pareto-strings.ts` for future extraction; v0.4.0 ships English only

Cut indefinitely:
- Tier 3 stochastic SAA + CVaR
- NSGA-III for 5+ objectives
- Auto-apply Pareto recommendations
- Real-time interactive frontier

---

## Dark-mode color matrix (V4-7)

T2-M renders these named tokens; tokens defined in `pareto-strings.ts` or a sibling `pareto-colors.ts`:

| Token | Light | Dark | Notes |
|-------|-------|------|-------|
| `dominatedFill` | `#9CA3AF` (gray-400) | `#4B5563` (gray-600) | matches BubbleChart gridColor family |
| `frontierFill` | `#F59E0B` (amber-500) | `#FBBF24` (amber-400) | dark needs lighter for AA on `#0F172A` |
| `kneeStarFill` | `#1F2937` (gray-800) | `#F8FAFC` (slate-50) | invert for contrast |
| `frontierLine` | `#D97706` (amber-600) | `#F59E0B` (amber-500) | |
| `greedyDot` | `#475569` (slate-600) | `#94A3B8` (slate-400) | square shape |
| `milpDot` | `#10B981` (emerald-500) | `#34D399` (emerald-400) | diamond — matches OptimizerCompareCard emerald baseline |
| `tooltipBg` | tailwind `bg-background` | same | use Tailwind token, not raw |
| `disclaimerChipBg` | tailwind `bg-muted/50` | same | use Tailwind token |
| `focusRing` | `#F59E0B` (amber-500) | same | 2px outline-offset |
| `kneeStarStroke` | `#1F2937` (gray-800) | `#F8FAFC` (slate-50) | matches kneeStarFill inversion |

T2-O runs vitest-axe twice — once with default theme, once with `<ThemeProvider attribute="class" defaultTheme="dark">` wrapper.

---

## Risk register (v4 — additions only; v3 risks preserved)

| New risk | Mitigation |
|----------|------------|
| **Demo fixture mutated by "test cleanup" PR** | V4-3 invariant test + provenance comment + `// DO NOT regenerate snapshot` warning |
| **`rng` injection regressed by "simplification" PR** | V4-2 `ci/no-math-random-in-optimizer.sh` |
| **Forbidden Cooper-misframing copy slips into UI** | V4-2 `ci/no-cooper-misframings.sh` + V4-1 CLAUDE.md section |
| **Bundle bloated by greedy/MILP DRY refactor** | V4-2 `ci/check-bundle-budget.sh` + V4-4 load-bearing comment |
| **`mulberry32` "improved" silently** | V4-20 golden-value self-test |
| **kneeIsNull rendered as star by "fix the missing knee" PR** | V4-17 named test + V4-4 comment |
| **Operator order swapped by "more efficient" refactor** | V4-17 named test + V4-4 comment |
| **Pymoo fixture drifts on contributor's scipy version** | V4-15 Docker-pinned regenerate script + fixture-hash.txt |
| **localStorage counter race in multi-tab** | V4-10 append-only Date.now()-keyed entries |
| **Concurrent "Run" clicks → flickering frontiers** | V4-16 button-disabled + runId guard |
| **localStorage leaks project names in screenshot** | V4-10 schema lock + T2-O no-PII assertion |
| **Saved v0.3.0 scenarios fail to load on v0.4.0** | V4-11 migration test fixture |
| **Dark-mode unspecified colors fail WCAG** | V4-7 color matrix + dual-mode vitest-axe |
| **`prefers-reduced-motion` violation** | V4-8 `motion-safe:` + mocked test |
| **Keyboard inaccessibility (vitest-axe doesn't catch)** | V4-8 `userEvent.tab()` traversal test |
| **Mobile layout broken at sub-sm breakpoints** | V4-8 Sheet pattern + responsive tests; V4-13 sub-360px out-of-scope |
| **Production NSGA-II errors silent (no observability)** | V4-9 @vercel/analytics emission |
| **Main thread frozen during 5s NSGA-II run** | V4-9 inter-generation scheduler yield |
| **Unmount-during-run leak** | V4-9 AbortSignal parameter |
| **530-point per-Cell render stutters** | V4-18 render-mode threshold at 200 dominated |
| **Real GAC portfolios at 300+ projects untested** | V4-18 perf test at n=300 |
| **v0.4.0.1 patch commitment forgotten** | V4-5 `v0.4.x-deferred.md` ledger + CHANGELOG `[Unreleased]` + TODO marker in code |
| **`cooper-narrative.md` not discoverable** | V4-19 README + CLAUDE.md + research-index links |
| **Plan-doc `docs/plans/` graveyard (28+ files no index)** | V4-6 `index.md` + STATUS headers |
| **Design-doc-only invariants rot in 6 months** | V4-1 CLAUDE.md section + V4-4 load-bearing JSDoc |

---

## Provenance (the meta-narrative)

This plan was produced by:

1. **4 parallel research subagents** (Phase A) — JS NSGA-II ecosystem, risk-objective, knee/HV/IGD methods, Recharts patterns
2. **Plan v1 draft** — over-scoped 4-objective + parcoords + Wilcoxon
3. **Round 1 critique** (architect / scope-risk / cost-tier) — TRIM-TO-MVP + 16 changes
4. **Plan v2** — 2-objective MVP (ECV + Risk)
5. **Round 2 critique** (impl-feasibility / test-strategy / Cooper-demo audience) — caught the ECV-vs-Risk double-counting; SWAP to bucket-deviation + 16 more changes
6. **Plan v3** — 2-objective MVP (ECV + Bucket-Deviation)
7. **Round 3 critique** (adversarial / future-self / cross-cutting) — caught design-doc-only rot risk; extracted to CLAUDE.md + CI + load-bearing JSDoc + 20 changes
8. **Plan v4** — production blueprint that survives 6 months of refactors

Saving catches by round:
- **Tier 1 cycle**: "Cooper-extending framing" (architect)
- **Tier 2 v1→v2**: scope creep + over-Opus (scope-risk + cost-tier)
- **Tier 2 v2→v3**: ECV-vs-Risk double-counting (Cooper-demo audience)
- **Tier 2 v3→v4**: design-doc-only rot risk (future-self) + adversarial regression attacks (red-team) + cross-cutting gaps (dark mode, a11y, mobile, observability)

---

## Decision summary for execution (v5 — FROZEN)

**Ship v0.4.0 as 2-objective MVP — ECV vs Bucket-Deviation** — with scatter + knee + labeled greedy/MILP reference dots + **"Apply this point as scenario" action** (V5-2 — converts insight to action) + locked Cooper-narrative demo asset + **Cooper-DM script** (V5-3 — designs the conversation, not just the artifact). Risk objective formally cut to v0.4.1 (V5-4 — no patch promise).

**Rot-defense backbone:** tightened `## Optimization framework` section in CLAUDE.md + ONE CI grep check (`no-math-random-in-optimizer.sh`) + load-bearing in-code JSDoc + demo-fixture invariant test + degenerate-real-portfolio test.

**Critical path: ~10.5h** (one focused day). **Opus budget: 5h** on (a) NSGA-II core, (b) wrap-with-novel-constraint-repair, (c) Cooper-narrative framing, (d) Cooper-DM script. Everything else is Sonnet/Haiku.

**Success criterion** (revised per V5-3): not "demo artifact exists" but **"Cooper replied with a substantive sentence (≥1 specific noun about the chart)" + "John ran NSGA-II ≥10 times in the first month with ≥3 Apply-as-scenario actions"**. Two audiences, two metrics — the v4 conflation is fixed.

**The single most important framing:** v0.4.0 plots the bucket-vs-ECV trade-off curve Cooper has described verbally for 25 years, with an Apply-action that bridges insight to John's daily portfolio decisions, and a pre-drafted DM that frames the Cooper outreach as a validation question rather than a pitch. That's the story; everything else is engineering to support it.

---

## Plan freeze rationale (V5-7)

Round-4 plan-meta agent measured plan LOC growth: **260 → 307 → 387 → projected 503** if v5 followed the v3→v4 expansion pattern. Round 3's load-bearing-find rate was 25% (down from ~80% in rounds 1-2). The "design-doc-only rot" framing of round 3 was largely self-fulfilling (the agent was asked about future-self maintenance and of course found maintenance concerns).

Round 4 still produced load-bearing items — pre-mortem caught the strategic Apply-button + DM-script gaps; read-the-plan-execute caught the T2-A signature spec gap that would have blocked the implementing agent. Those land in v5. The meta-cuts also land. **Round 5 is forecast to produce nitpicks dressed as insights.**

**No round 5. No plan v6. Implementation begins next.** Reality teaches what review can no longer teach.

Saving-catch ledger across all five versions:
- **Tier 1**: "Cooper-extending framing" (architect)
- **v1→v2**: scope creep + over-Opus (scope-risk + cost-tier)
- **v2→v3**: ECV-vs-Risk double-counting (Cooper-demo audience)
- **v3→v4**: design-doc-only rot risk + adversarial regression attacks + cross-cutting gaps
- **v4→v5**: strategic gaps (Apply-action, DM script) + executability gaps (T2-A signature lock) + over-planning meta-cuts
