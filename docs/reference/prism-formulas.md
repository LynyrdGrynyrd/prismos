# PRISM Calculation Formulas — Verified Reference

> Verified against the original AI-PRISM source app (not published — local dev reference only).
> Status: **Zero discrepancies** between source app and InnovationOS spec.

## 7 Criteria & Weights (total = 10.0)

| ID | Criterion | Weight |
|-|-|-|
| PA | Product Advantage | 2.8 |
| MA | Market Attractiveness | 1.8 |
| LMS | Leverages Marketing Strengths | 1.4 |
| LTS | Leverages Technology Strengths | 1.4 |
| CNL | Customer Need Level | 1.4 |
| TF | Technical Feasibility | 0.8 |
| EF | Environmental Factors | 0.4 |

Each criterion has 2-3 sub-factors with individual sub-weights (e.g., PA = [4, 3, 3]).

## Scoring

- Sub-factor scores: **0-10** (integer or decimal)
- Multi-rater: **Simple arithmetic mean** of all rater scores per sub-factor
- Main score per criterion: weighted average of sub-factor scores using sub-weights

## Formulas

### totalScore
```
totalScore = Σ(criterion.mainScore × criterion.weight)
```

### Ps (Probability of Success)
```
Ps = max(0, min(100, 1.29 × totalScore - 27.61))
```
Regression coefficients: slope = 1.29, intercept = 27.61

### PV (Present Value)
```
PV = Σ(cashFlow[i] / (1 + rate)^year[i])
```
Where `rate = discountRate / 100`

### ECV (Expected Commercial Value)
```
ECV = (Ps / 100) × PV - (developmentCost + commercializationCost)
```

## Edge Cases

| Condition | Behavior |
|-|-|
| Zero raters | Returns existing calculations unchanged |
| No cash flows | PV = 0, ECV = -(devCost + commCost) |
| All scores = 0 | totalScore = 0, Ps = 0, ECV = -costs |
| Weights ≠ 10 | Console warning logged, no crash |

## Source Files

> **Note:** These paths refer to the original AI-PRISM source app, not to PrismOS.
> All logic below has been ported into the PrismOS codebase.

- Constants: `AI-PRISM/src/lib/constants.ts` (criteria, weights, sub-weights)
- Calculations: `AI-PRISM/src/lib/utils.ts` (lines 6-55)
- Validation: `AI-PRISM/src/lib/schemas.ts` (Zod schemas, 0-10 range)
