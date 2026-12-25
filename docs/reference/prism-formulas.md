# PRISM, Ps, ECV and PI formulas

The code is the source of truth. Each function cites its Cooper source in JSDoc.

- Scoring and Ps: `modules/prism/model/prism-calculator.ts`
- PV, ECV and PI: `modules/financials/model/financial-calculator.ts` (`calculateAllFinancials` derives them all for a gate)
- Criteria, weights and sub-weights: `modules/prism/model/prism-criteria.ts`
- The default Ps model: `DEFAULT_PS_MODEL` in `modules/prism/model/ps-model.ts`

Terms are defined in [GLOSSARY.md](../../GLOSSARY.md).

## PRISM score

- 7 criteria and 20 sub-factors. The criterion weights sum to 10.
- A sub-factor's score is the mean over raters.
- A criterion's score (0 to 10) weights its sub-factor scores by their sub-weights.
- Total score = Σ (criterion score × criterion weight), so it runs from 0 to 100.
- The project's scores, total, Ps and group stats come from human raters only. An AI rater is a second opinion, compared with the team in the AI jury, and never changes them (Cooper, CORE, 2026). A criterion is scored when every one of its sub-factors has at least one human score. The total and Ps are null until all 7 criteria are scored, and screens show "4 of 7 scored" instead. A partial total would count each missing sub-factor as 0 (PrismOS rule). Once a rater's card is complete, only complete cards count: the team's score is their mean, and a card still being filled in moves nothing. `isPrismComplete` and `currentEvaluation` (the last evaluation, the one the scoring page edits) in `modules/projects/model/prism-evaluation.ts` are how every reader checks.
- The spread on a criterion is the SD over the human raters who scored all of its sub-factors, dividing by n as Cooper's Robo-Crop table does (2.24 on technological strengths). With fewer than two there is none, shown as "—", never 0.0.
- Strengths and weaknesses rank criteria by impact = (criterion score − 5) × criterion weight, so the impacts sum to total − 50. This is a PrismOS convention: Cooper's Figure 2 shows a strengths profile, but no source gives the formula. `rankCriteriaByImpact` feeds the project card (top 3 with impact > 0, then the biggest weakness), the one-pager and ImpactChart.

## Ps from the PRISM score

Ps (%) interpolates the total score over the `DEFAULT_PS_MODEL` lookup table: 8 points Cooper published in 2025 (3 of them averages) and 3 extrapolated ones (0 → 5%, 50 → 35%, 100 → 95%); it misses none of Cooper's 2025 points by more than 1.22 (17 individual ratings and runs, and one published mean of runs). A stored setting can select a linear model, `Ps = clamp(0, 100, 1.2255 × score − 22.56)`, which no screen offers. The older AI-PRISM coefficients are deprecated, and lint rejects them in code. See `docs/research/14-ps-reconstruction.md`.

Cooper has not published his algorithm, so the UI shows this disclaimer near every Ps: "Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed."

## AI jury

`calculateAiJury` (`modules/prism/model/ai-jury.ts`), after Cooper's CORE papers (2026):

- One vote per model: the model's latest run scored on every sub-factor. Earlier runs are superseded; runs without a model or not fully scored have no vote.
- With 2 or more models, a model agrees when its total is less than `JURY_AGREEMENT_BAND` (5) points from the median model total.
- Consensus = mean total of the agreeing models, only when 2 or more agree; its Ps comes from the same Ps model. Otherwise there is no consensus.
- Spread = sample SD of the voting models' totals (Cooper's across-model SD).
- Gap = team total − consensus, flagged at 10 points or more (`JURY_GAP_FLAG`); per criterion, team score − agreeing models' mean, flagged above 1.5, as debate zones are.

The 5- and 10-point thresholds are PrismOS conventions; Cooper gives no numbers.

Gate meetings typically cut off at a PRISM score of 65 (`PRISM_GATE_CUTOFF`, CORE 2026). The AI scoring prompt states that once, asks for neither a total nor Ps, and sends none of the team's judgments (PRISM score, Ps, Pc, Pt, or the ECV and PI built from them). The default Gate 3 should-meet criterion for a new portfolio is "PRISM score ≥ 65". The Ps colour bands (60 and 40, and 50 in the portfolio breakdown) are PrismOS conventions on the Ps scale.

## Present value

`PV = Σ amount / (1 + r)^year`. The rate `r` is a decimal (0.05 means 5%), and year 0 is the launch year. PV is the S in the ECV formulas.

## ECV by gate

Inputs: Pc, Pd, Pv, Pf, and the costs C (commercialization), V (validation), D (development) and F (feasibility). Derived: `Pt = Pd × Pv` and `Ps = Pc × Pt`.

| Gate | ECV |
|-|-|
| 5 | `S × Pc − C` |
| 4 | `S × Pc × Pv − C × Pv − V` |
| 3 | `S × Ps − C × Pt − V × Pd − D` |
| 2 | `S × Ps × Pf − C × Pt × Pf − V × Pd × Pf − D × Pf − F` |
| 1 | none: `null`, and the PRISM scorecard stands alone |

Cooper (2023, IEEE EMR 51(2), Appendix B) prints the Gate 2 payoff term as `S × Ps`, with no `Pf`, while the C, V and D terms carry `Pf` (F stands alone). PrismOS applies `Pf` to S as well, so Gate 2 equals `Pf × (Gate 3 ECV) − F` (owner's ruling, 2026-12-15). Every screen that prints the Gate 2 formula says so with `GATE_2_PAYOFF_NOTE`. Sources for every formula: `docs/research/sources/cooper-equation-registry/REGISTRY.md`.

## Productivity index

`PI = ECV / resourcesRemaining`, the investment still to be made (not the total budget). There is no PI at Gate 1, nor an ECV or a PI once a product is launched: its costs are spent and its market has answered.

Both count only money still ahead (`costsAhead`): F, D, V and C as the gate's formula has them, each less what its stage has spent. One nobody has entered counts as $0, so the figures are too good and the project takes no rank (`missingCosts`). Robo-Picker with $300,000 of Development spent is worth 1,112,500 + 300,000 = $1,412,500 over $1,500,000: PI 0.94.

## Worked check: Robo-Picker at Gate 3

S = $8,000,000, Pc = 0.60, Pd = 0.625, Pv = 0.80, C = $500,000, V = $700,000, D = $600,000.

- Pt = 0.625 × 0.80 = 0.50, and Ps = 0.60 × 0.50 = 0.30
- ECV = 8,000,000 × 0.30 − 500,000 × 0.50 − 700,000 × 0.625 − 600,000 = **$1,112,500**
- PI = 1,112,500 / 1,800,000 ≈ 0.62

The mandatory test fixture in `modules/financials/model/__tests__/financial-calculator.test.ts` pins this result. The paper carries the case to Gate 4, after a successful Development: `8,000,000 × 0.60 × 0.80 − 500,000 × 0.80 − 700,000 = $2,740,000`, pinned beside it. Its Gate 5 figure ($6.1M) does not follow from its own inputs ($5.9M), so it is not a fixture.
