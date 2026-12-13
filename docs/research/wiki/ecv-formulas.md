# Expected Commercial Value (ECV) Formulas

> Synthesized from Reports 02, 16. Last updated: 2026-12-13.

## Summary

Expected Commercial Value (ECV) is Cooper's gold-standard financial model for new-product project valuation under high uncertainty. Unlike simple NPV, ECV builds probability-of-success estimates into a decision-tree structure, treating each stage of development as a real option. The formula changes at each gate, reflecting the sequential, go/kill nature of Stage-Gate: money is committed gate-by-gate, and only if each stage passes scrutiny. The Fuzzy Pay-Off Method (FPOM) extends ECV logic for deep uncertainty by replacing point estimates with triangular distributions. Both are implemented in PrismOS.

## Key Facts

- **Gate-specific formulas**: ECV changes at each gate (1-5); using a single "standard ECV" is wrong
- **Pc vs. Ps distinction is critical**: Ps = Pc x Pt; confusing them causes a 2x ECV error
- **Productivity Index (PI) = ECV / resources remaining** -- uses future costs only, never sunk costs
- **NPVI benchmark**: best-in-class 25-32% of annual sales from products launched in the last 5 years (report 04, IRI 2020 + Cooper 2024); 20-25% average, below 20% under-performing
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

**Gate 1**: Too early for reliable financial analysis. Use scorecard only.

### Variable Definitions

| Variable | Definition |
|----------|-----------|
| S | NPV of future revenues (post-launch, discounted) |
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

- **Ps** = overall probability of success = output of PRISM scoring
- **Pc** = probability of commercial success *given* technical success -- a separate, conditional input
- Never plug PRISM's Ps into a field expecting Pc
- `ProjectFinancials` has separate fields: `probabilityCommercialSuccess` (Pc) and `probabilityOverallSuccess` (Ps)

### Predicting Probability Inputs

**Commercial Success (Pc)**: Two-factor table based on Product Advantage and Resource Leverage/Newness. High on both factors -> Pc approaches 70-80%. Low on both -> Pc drops to 20-30%.

**Technical Success (Pt)**: Four factors scored 1-10, averaged, then converted:
```
Pt (%) = 9.0 x Mean Score + 5.5
```
Factors: Technical Gap, Project Complexity, Technology Skill Base, Availability of People & Facilities.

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

### NPVI (New Product Vitality Index)

```
NPVI = % of annual sales from new products launched in the last 5 years
```

Benchmarks: IRI 2020 average 22.4%, APQC 2002 benchmark 28%. Best-in-class is 25-32% (report 04, which superseded the older 22-28% on 2026-04-25); below 20% signals an under-performing innovation pipeline. 3M's 40% (report 08) is one company's target, not an industry band. The dashboard and the methodology calculator band NPVI with `npviBand` (`modules/portfolio/model/npvi.ts`).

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
| Robo-Picker test fixture | Shipped | Mandatory regression guard |
| Pc vs. Ps field separation | Shipped | Separate `ProjectFinancials` fields |
| Dynamic ECV tracking over time | Planned | Gate-snapshot ECV evolution |
| Portfolio-level FPOM with correlations | Not built | Future Phase 5 |
| Trapezoidal FPOM (4-point) | Not built | Deferred; triangular is sufficient |

## Sources

- [Report 02: ECV Financial Models](../02-ecv-financial-models.md)
- [Report 16: Fuzzy Pay-Off Analysis](../16-fuzzy-payoff-analysis.md)
