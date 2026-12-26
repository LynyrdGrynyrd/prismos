# Expected Commercial Value (ECV) Formulas

> Synthesized from Reports 02, 16, 31, 32. Last updated: 2026-12-15.

## Summary

Expected Commercial Value (ECV) is Cooper's gold-standard financial model for new-product project valuation under high uncertainty. Unlike simple NPV, ECV builds probability-of-success estimates into a decision-tree structure, treating each stage of development as a real option. The formula changes at each gate, reflecting the sequential, go/kill nature of Stage-Gate: money is committed gate-by-gate, and only if each stage passes scrutiny. The Fuzzy Pay-Off Method (FPOM, Collan, Fullér and Mezei 2009, not a Cooper method) extends ECV logic for deep uncertainty by replacing point estimates with triangular distributions. Both are implemented in PrismOS.

## Key Facts

- **Gate-specific formulas**: ECV changes at each gate (1-5); using a single "standard ECV" is wrong
- **Pc vs. Ps distinction is critical**: Ps = Pc x Pt; confusing them causes a 2x ECV error
- **Productivity Index (PI) = ECV / resources remaining** -- uses future costs only, never sunk costs
- **NPVI range**: Cooper and colleagues (2024, RTM 67(1), p. 61) call 25-32% typical for a five-year window; the firms they studied had 22%. No source here calls it best in class.
- **ECV formulas unchanged** across all 2024-2026 Cooper publications
- **FPOM requires only 3 inputs** (pessimistic/most-likely/optimistic NPV) and produces Real Option Value
- **Robo-Picker** is the canonical test fixture for all ECV calculations

## Details

### Gate-Specific ECV Formulas

**Gate 5** (Launch decision -- only Launch cost C remains):
```
ECV = S x Pc - C
```

**Gate 4** (Pre-launch -- Validation and Launch remain):
```
ECV = S x Pc x Pv - C x Pv - V
```

**Gate 3** (Development -- most commonly used):
```
ECV = S x Ps - C x Pt - V x Pd - D
```
Where Ps = Pc x Pt, Pt = Pd x Pv.

**Gate 2** (Feasibility):
```
ECV = S x Ps x Pf - C x Pt x Pf - V x Pd x Pf - D x Pf - F
```
Cooper (2023, Appendix B) prints the payoff term as S x Ps, without Pf (read from a full-page render of p.86, report 32), while the C, V and D terms carry Pf (F stands alone). PrismOS keeps S x Ps x Pf, which equals Pf x (Gate 3 ECV) - F (owner's ruling, 2026-12-15; registry RESIDUE B1).

**Gate 1**: Too early for reliable financial analysis. Use scorecard only.

### Variable Definitions

| Variable | Definition |
|----------|-----------|
| S | Present value of future earnings (the post-launch income stream, discounted at the risk-free rate) |
| C | Cost of Launch stage |
| V | Cost of Validation/Testing stage |
| D | Cost of Development stage |
| F | Cost of Feasibility stage |
| Pc | Probability of commercial success given technical success |
| Pt | Probability of technical success (= Pd x Pv) |
| Pd | Probability Development stage succeeds |
| Pv | Probability Validation stage succeeds |
| Pf | Probability Feasibility stage yields a positive result |
| Ps | Overall probability of success (= Pc x Pt) |

### Pc vs. Ps: The Most Dangerous Confusion

- **Ps** = overall probability of success. In the ECV chain it is Pc × Pt; PRISM's Ps is a separate estimate from the scorecard. The two are not the same number and are not expected to match (registry: "do not merge")
- **Pc** = probability of commercial success *given* technical success -- a separate, conditional input
- Never plug PRISM's Ps into a field expecting Pc
- `ProjectFinancials` has separate fields: `probabilityCommercialSuccess` (Pc) and `probabilityOverallSuccess` (Ps)

### Predicting Probability Inputs

Cooper (2023, IEEE EMR 51(2), sec. 5) gives two routes: probability tables from his success/failure research, assessed at the beginning of Development, and the modified Delphi. Read from the page images in the [Cooper equation registry](../sources/cooper-equation-registry/REGISTRY.md).

**Commercial Success (Pc), Table 1:** a 3x3 lookup, no equation and no published interpolation.

| Resource Leverage & Newness to Firm | Me Too | Somewhat Superior | Customer Energizer |
|-|-|-|-|
| High | 27.0% | 61.6% | 88.5% |
| Moderate | 10.7% | 36.9% | 71.7% |
| Low | 3.1% | 16.8% | 47.8% |

The table's note gives an average of 54.8%. It is not the mean of the nine cells (40.5%), and it is not a base rate to cite: it equals NewProd's model constant converted at t(186), 0.33 / 2.73 → 54.80%, and the nine cells are additive on a probit scale to within rounding (largest miss 0.051 points), so it is probably a model output (a PrismOS reading; Cooper does not say).

**Technical Success (Pt), Table 2:** four factors scored 1-10, 10 the favourable end, averaged:
```
Pt (%) = 9.0 x Mean Score + 5.5
```
Factors: Technical Gap, Project Complexity, Technology Skill Base, Availability of People & Facilities. Anchors: a mean of 1 gives 14.5%, 4 gives 41.5%, 7 gives 68.5%, 10 gives 95.5%. Pt covers development and validation together, so **Pd = Pt / Pv** (the case: 0.50 / 0.80 = 62.5%).

**Pv and Pf:** no published table or formula. Cooper's method is the modified Delphi: the team and invited experts discuss the risks, each writes a private estimate, the estimates are posted and discussed, up to three votes, and the average is used. The Financials page runs it on one screen (Group estimate): estimates stay hidden until all are in, the ECV shows before and after, and the average goes in when someone uses it.

**Limits from outside Cooper** (report 31). Table 1's corner cells (3.1%, 88.5%) are the model's endpoints, not observed rates: studies since 1977 put launched-product failure at 40% or less (Castellion & Markham 2013). Success is U-shaped in innovativeness (Kleinschmidt & Cooper 1991), so the table's steady familiarity gradient is a simplification. No peer-reviewed estimator for Pf or Pv exists anywhere; the defensible routes are the Delphi or the firm's own stage-attrition history (Boer 2003).

**Base rates beside Pc** (report 32). Pc is commercial success given technical success, and Cooper's tree launches every technically successful project, so a launched-product success rate is the matching outside view: 61% across industries, 56% in chemicals and 61% in other materials (PDMA 2012; the sector rows are secondary-quoted). It leans high, since some projects stop between technical success and launch. Rates from the start of Development conflict (1 in 4 against 53.2%) and anchor no probability. The Estimate Pc dialog and the Success Probabilities calculator list the launched-product rates above Table 1, with this portfolio's count from Final post-launch reviews; they set no Pc.

### Robo-Picker Fixture (Canonical Test Data)

At Gate 3:
- D = $600K, V = $700K, C = $500K, S = $8,000K
- Pt = 50% (Pd 62.5% x Pv 80%), Pc = 60%, Ps = 30%

```
ECV = $8,000K x 0.30 - $500K x 0.50 - $700K x 0.625 - $600K
ECV = $2,400K - $250K - $437.5K - $600K = $1,112.5K
```

### Productivity Index (PI)

```
PI = ECV / resources remaining to be spent
```

Only future costs count -- sunk costs excluded. Projects force-ranked 1 to N by PI; a cumulative resource line identifies the cutoff. Projects below the line are held or killed.

PI should be tracked dynamically. A declining PI mid-stage is a red flag warranting an emergency gate review.

Ranking by PI is optimal only when projects can be funded in part and one resource binds (Lorie & Savage 1955). With whole projects or several limits it is a shortcut; the Scenarios optimizer's exact method gives the best set (report 31).

### NPVI (New Product Vitality Index)

```
NPVI = % of annual sales from new products launched in the last 5 years
```

Range: "Typically NPVI is 25 percent to 32 percent" for sales from products launched in the last five years (Cooper, Desai, Green and Kleinschmidt 2024, p. 61, quoted in the equation registry, row 28); the study's own value is 22%. Report 04's "best in class" was a misreading, corrected 2026-12-24, so the app names the range and gives no verdict (`NPVI_TYPICAL`, `modules/portfolio/model/npvi.ts`). Other figures: APQC 2002, 28%; 3M's 40% (report 08) is one company's target.

### Fuzzy Pay-Off Method (FPOM)

FPOM replaces single-point NPV with triangular fuzzy numbers from 3 scenarios:

**Inputs**: Pessimistic NPV, Most-likely NPV, Optimistic NPV

**Core formula**:
```
ROV = (positive area / total area) x E(A+)
```

**Three cases for E(A+) with triangular distribution A = (a, alpha, beta)**:

Case 1 -- Entire distribution above zero (a - alpha > 0):
```
E(A+) = a + (beta - alpha) / 6
```

Case 2 -- Straddles zero, most-likely above (a - alpha < 0 < a):
```
E(A+) = a + (beta - alpha) / 6 + (alpha - a)^3 / (6 * alpha^2)
```

Case 3 -- Most-likely below zero (a < 0 < a + beta):
```
E(A+) = (a + beta)^3 / (6 * beta^2)
```

Case 4 -- Entire distribution below zero: ROV = 0.

**Success factor** = positive area fraction, interpretable as a possibilistic likelihood of profitability (not a frequentist probability).

### FPOM vs. ECV

| Dimension | ECV | FPOM |
|-----------|-----|------|
| Uncertainty model | Single-point probabilities | Scenario range (triangular) |
| Best for | Gate-specific ranking and kill decisions | Portfolio option valuation, early-stage |
| Probability inputs | Required (Ps, Pc, Pt) | Not required |
| Stage-gate native | Yes | No |
| Output | Single dollar value | ROV + success factor + possibilistic mean |

They are complementary: ECV for gate-level portfolio ranking, FPOM as a supplementary uncertainty view.

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Gate-specific ECV (Gates 1-5) | Shipped | `calculateEcvForGate()` dispatches on `gateNumber` |
| Productivity Index | Shipped | Uses `resourcesRemaining`, not total budget |
| NPVI | Shipped | Portfolio-level metric |
| Strategic Buckets | Shipped | Target vs. actual allocation |
| Fuzzy Pay-Off calculator | Shipped (Phase 3) | Per-project FPOM tab with triangle viz |
| Monte Carlo ECV | Shipped (Phase 3) | 10K-iteration simulation with P10/P50/P90 |
| Scenario planning optimizer | Shipped (Phase 3) | Greedy-by-PI with fill pass |
| Robo-Picker test fixture | Shipped | Mandatory regression guard: Gate 3 $1,112,500 and Gate 4 $2,740,000 |
| Pc vs. Ps field separation | Shipped | Separate `ProjectFinancials` fields |
| Pc and Pt estimators (Cooper's Tables 1 and 2) | Shipped | Financials tab: Estimate Pc, Estimate Pt (Pd = Pt / Pv); the Success Probabilities calculator |
| Group estimate (Cooper's modified Delphi) for Pf, Pd, Pv or Pc | Shipped | Financials tab: up to three rounds on one screen; the project keeps the numbers without names. Estimates from each person's own computer are not built |
| Launched-product success rates beside Table 1 | Shipped | This portfolio (k of n from Final post-launch reviews; a percent from 30) and PDMA 2012 all industries, chemicals, other materials; no band or default (report 32) |
| Dynamic ECV tracking over time | Planned | Gate-snapshot ECV evolution |
| Portfolio-level FPOM with correlations | Not built | Future Phase 5 |
| Trapezoidal FPOM (4-point) | Not built | Deferred; triangular is sufficient |

## Sources

- [Report 02: ECV Financial Models](../02-ecv-financial-models.md)
- [Report 16: Fuzzy Pay-Off Analysis](../16-fuzzy-payoff-analysis.md)
- [Report 31: Literature Pass, 2026-12](../31-literature-pass-2026-12.md)
- [Report 32: Builder Packet v2.2](../32-builder-packet-v2.md)
