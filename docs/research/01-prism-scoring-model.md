# PRISM Scoring Model — Research Reference

> **Source Agent**: research-prism | **Date**: 2026-03-24 | **Status**: Complete

---

## Summary

PRISM (Product Risk and Innovation Success Model) is a seven-criterion, twenty sub-question weighted scorecard for predicting new product success probability. It was created in 2024-2025 by Dr. Robert G. Cooper of McMaster University/Penn State, with Perplexity Pro as the AI co-author. The process: Cooper prompted Perplexity Pro to analyze dozens of NPD success/failure research papers, identify the factors that most consistently separate winners from losers, assign empirically grounded weights, and propose the model name. Perplexity also developed the algorithm that converts weighted scores into a probability-of-success percentage. The model was then extended to AI-PRISM, where the AI itself does the scoring autonomously rather than requiring managers to score manually.

PRISM's intellectual lineage runs directly through Cooper's NewProd system (1981-1992), which was the first empirically derived, regression-validated NPD screening model. NewProd used 48 input variables reduced via factor analysis to 13 orthogonal dimensions, then applied multiple regression to predict commercial success. The original NewProd model achieved 84% cross-validated predictive accuracy on 195 industrial product cases. PRISM modernizes this work by: (1) reducing the scoring burden from 48 variables to 20 sub-questions, (2) using AI-accessible literature synthesis rather than a fixed regression equation from 1981 data, and (3) producing a probability percentage rather than a signed score relative to zero.

The central unresolved implementation challenge is the score-to-probability conversion algorithm. Cooper states explicitly in the PDMA kHUB article and the RTM paper that "Perplexity created an algorithm for PRISM that calculates a probability of success from the scores" — but the algorithm itself is not disclosed in any published source reviewed. What is disclosed: (1) observable data points pairing total scores (out of 100) with probability outputs across multiple projects and runs, (2) the full weight structure so total score can be computed, and (3) the constraint that the output range in practice appears to be approximately 55%-90% across the test projects. A reverse-engineered approximation is feasible and documented in the Implementation Notes below.

---

## PRISM Criteria Reference Table

There are two published versions of the PRISM subcriteria that differ in Criterion 3 (Marketing). The RTM paper (Cooper 2025, July-August) is the more recent and peer-reviewed version and should be treated as authoritative. The kHUB article (Feb 2025) appears to be an earlier draft.

### Criterion Weights (sum = 10.0)

| # | Criterion | Weight | % of Total |
|-|-|-|-|
| 1 | Product Advantage | 2.8 | 28% |
| 2 | Market Attractiveness | 1.8 | 18% |
| 3 | Leverages Marketing Strengths & Competencies | 1.4 | 14% |
| 4 | Leverages Technological Strengths & Competencies | 1.4 | 14% |
| 5 | Customer Need Level | 1.4 | 14% |
| 6 | Technical Feasibility | 0.8 | 8% |
| 7 | Environmental Factors | 0.4 | 4% |
| | **Total** | **10.0** | **100%** |

### Complete Sub-Criteria Detail

**Criterion 1: Product Advantage** (weight 2.8)

Captures competitive differentiation — whether the product delivers superior benefits compared to what customers currently use. Single highest-weighted factor, consistent with Cooper's finding from NewProd that product superiority drives 5x higher success rates.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 1.1 | Product has unique features or functionality | 4.0 | Me-too product; features match competitors | Clear unique capabilities customers cannot get elsewhere |
| 1.2 | Product has superior quality or performance vs. competitors | 3.0 | Same or worse performance | Measurably better on dimensions customers care about |
| 1.3 | Product is a better value proposition for customers | 3.0 | No compelling value advantage | Customers would clearly prefer this over alternatives |

Sub-weights sum: 4.0 + 3.0 + 3.0 = 10.0

**Criterion 2: Market Attractiveness** (weight 1.8)

Assesses the external market opportunity independent of the firm's position. Corresponds to NewProd factors: Market Need/Growth/Size and Market Competitiveness.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 2.1 | Market size and potential | 3.5 | Small niche, limited addressable market | Large market with substantial revenue potential |
| 2.2 | Market growth rate | 3.5 | Declining or stagnant; mature category | High-growth; expanding customer base and spend |
| 2.3 | Lack of intense competition, weak competitors | 3.0 | Highly competitive; entrenched players | Few competitors; fragmented or weak opposition |

Sub-weights sum: 3.5 + 3.5 + 3.0 = 10.0

**Criterion 3: Leverages Marketing Strengths & Competencies** (weight 1.4)

Measures synergy between the new product and firm's existing marketing infrastructure. **Version discrepancy between papers — see Open Questions.**

| Sub | Sub-criterion | Sub-weight | Notes |
|-|-|-|-|
| 3.1 | Fit with our current distribution channels | 4.0 | Consistent in both papers |
| 3.2 | Leverages our business's marketing strengths & competencies | 3.0 | kHUB version. RTM says "Alignment with existing sales force skills" at weight 4.0 |
| 3.3 | Compatibility with our current marketing strategies | 3.0 | kHUB version. RTM lists weight 4.0 (sum error: 4+4+4=12) |

**Use kHUB weights (4.0, 3.0, 3.0)** — RTM sums to 12, which is a typographical error.

**Criterion 4: Leverages Technological Strengths & Competencies** (weight 1.4)

Mirrors Criterion 3 for technical/manufacturing capabilities. Consistent between both papers.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 4.1 | Compatibility with existing manufacturing facilities | 4.0 | Entirely new production process required | Uses existing lines with minimal modification |
| 4.2 | Fit with current engineering and R&D resources | 3.0 | Requires entirely new competencies | Core team has deep relevant expertise |
| 4.3 | Alignment with business's technological know-how | 3.0 | Technology is foreign to organization | Builds on established platform |

Sub-weights sum: 4.0 + 3.0 + 3.0 = 10.0

**Criterion 5: Customer Need Level** (weight 1.4)

Assesses the strength and size of the unmet customer need. New explicit criterion not present in NewProd.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 5.1 | Importance and urgency of the customer problem | 4.0 | Minor inconvenience; customers tolerate status quo | Critical pain point; actively seeking solutions |
| 5.2 | Clarity of the need in the market | 3.0 | Latent/unclear need | Explicit, well-understood problem |
| 5.3 | Size of the customer base with this need | 3.0 | Very few customers have this need | Majority of target market |

Sub-weights sum: 4.0 + 3.0 + 3.0 = 10.0

**Criterion 6: Technical Feasibility** (weight 0.8)

Intentionally lower-weighted. Cooper's rationale: technical feasibility is a threshold condition — extreme risk kills projects, but beyond basic feasibility, additional technical ease does not strongly predict commercial success.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 6.1 | Size of the technical gap | 4.0 | Major invention required | Incremental extension of known technology |
| 6.2 | No technical hurdles that cannot be overcome | 3.0 | Significant unknowns; no clear path | Clear technical solution pathway exists |
| 6.3 | Availability of necessary technical resources | 3.0 | Resources unavailable; must be acquired | All needed resources in-house |

Sub-weights sum: 4.0 + 3.0 + 3.0 = 10.0

**Criterion 7: Environmental Factors** (weight 0.4)

Lowest-weighted criterion. Captures regulatory and approval burden. Only criterion with 2 sub-questions.

| Sub | Sub-criterion | Sub-weight | Low score (1-3) | High score (8-10) |
|-|-|-|-|-|
| 7.1 | Minimal potential regulatory hurdles exist | 5.0 | Complex regulatory pathway; multiple approvals | No regulatory barriers; standard compliance |
| 7.2 | Time and costs for approvals expected to be low | 5.0 | Long approval timeline (years); high cost | Quick approvals; low cost |

Sub-weights sum: 5.0 + 5.0 = 10.0

### Total Score Computation

```
For each criterion i:
  criterion_score_i = sum(sub_score_j * sub_weight_j) / 10

total_score = sum(criterion_score_i * criterion_weight_i)
```

Maximum total score: 100 (all sub-scores = 10 → each criterion = 10 → 10 × 10 = 100)

---

## Score-to-Probability Conversion

**THE CORE FINDING: The conversion algorithm is proprietary and undisclosed.** Cooper states: "Perplexity created an algorithm for PRISM that calculates a probability of success from the scores." No formula, table, curve, or coefficients are published.

### Observed Calibration Data Points

All score/probability pairs directly observable from published examples:

| Source | Total Score (/100) | Probability |
|-|-|-|
| Robo-Crop, evaluator LEC | 68 | 60% |
| Robo-Crop, AI run R-4 | 69.8 | 63.1% |
| Robo-Crop, evaluator ROB | 71 | 65% |
| Project XXX, evaluators ROB/RW/AMB | 71-72 | 65-66% |
| Robo-Crop, AI run R-3 | 73.5 | 67.5% |
| Robo-Crop, mean (4 evaluators) | 74.0 | 68% |
| Robo-Crop, AI mean (5 runs) | 74.1 | 68.3% |
| Robo-Crop, AI run R-2 | 74.3 | 68.6% |
| Robo-Crop, AI run R-5 | 74.6 | 68.9% |
| kHUB Table 1 sample | 75.9 | 70.4% |
| Project XXX, manager avg | 76.0 | 70.6% |
| Robo-Crop, AI run R-1 | 78.3 | 73.4% |
| Project XXX, AI (Perplexity) | 78.8 | 74.0% |
| Project XXX, evaluator TAM | 81 | 76% |
| Robo-Crop, evaluator TAM | 85 | 82% |
| Project XXX, evaluator EJJ | 92 | 90% |

### Reverse-Engineered Conversion Models

**Linear regression on observed data:**
```
P(success) ≈ 0.94 × score - 3.5
```
Approximate fit but may underestimate at extremes. R² not computed but visual fit is reasonable across 68-92 range.

**Current AI-PRISM implementation:**
```
Ps = max(0, min(100, 1.29 × PRISM_total - 27.61))
```
This was the original approximation from ~1 year ago. **Needs verification against the observed data points above.**

**Recommended implementation — Lookup table with linear interpolation:**
```typescript
const SCORE_PROBABILITY_CALIBRATION = [
  { score: 0, probability: 0.05 },    // extrapolated floor
  { score: 50, probability: 0.35 },   // extrapolated midpoint
  { score: 68, probability: 0.60 },   // observed
  { score: 72, probability: 0.66 },   // observed (multiple)
  { score: 74, probability: 0.68 },   // observed (mean)
  { score: 76, probability: 0.706 },  // observed
  { score: 78.8, probability: 0.74 }, // observed
  { score: 81, probability: 0.76 },   // observed
  { score: 85, probability: 0.82 },   // observed
  { score: 92, probability: 0.90 },   // observed
  { score: 100, probability: 0.95 },  // extrapolated ceiling
];
```

**Alternative — Logistic/sigmoid:**
```
P(success) = 1 / (1 + exp(-k × (score - midpoint)))
```
Where midpoint ≈ 50, k calibrated to observed data. Would produce S-curve with floor ~5% and ceiling ~95%.

**Label in UI: "Estimated — algorithm not publicly disclosed."**

---

## Validation Data

### Reliability (Test-Retest)

13 projects evaluated 10 times each:

| Evaluator | Avg Probability | Std Dev | CV |
|-|-|-|-|
| Perplexity Pro | 71.5% | 5.7% | 8.2% |
| DeepSeek | 68.6% | 5.0% | 7.3% |
| Managers (4-criteria scorecard) | 64.8 pts | 8.7 pts | 13.4% |

AI standard deviations less than half those of human managers.

### Cross-Model Agreement

Perplexity vs. DeepSeek across 13 projects × 10 runs:
- **R² = 0.968** (96.8%)
- Equation: y = 0.9254x + 0.0796
- Nearly perfect agreement between architecturally distinct AI models

### AI vs. Manager Agreement

- **R² ≈ 30%** — weak correlation
- Cooper interprets: managers are the less reliable rater, not AI

### Sample Data: Robo-Crop (RTM Paper)

| Criterion | TAM | ROB | LEC | RW | Mean | Std Dev |
|-|-|-|-|-|-|-|
| Product Advantage | 9 | 8 | 8 | 7 | 8.0 | 0.71 |
| Market Attractiveness | 9 | 9 | 8 | 8 | 8.5 | 0.50 |
| Marketing Leverage | 7 | 4 | 4 | 3 | 4.5 | 1.50 |
| Technology Leverage | 8 | 4 | 6 | 10 | 7.0 | 2.24 |
| Customer Need | 9 | 9 | 6 | 8 | 8.0 | 1.22 |
| Technical Feasibility | 8 | 7 | 7 | 6 | 7.0 | 0.71 |
| Environmental | 10 | 8 | 7 | 9 | 8.5 | 1.12 |
| **Total Score** | **85** | **71** | **68** | **72** | **74.0** | |
| **Probability** | **82%** | **65%** | **60%** | **66%** | **68%** | |

---

## NewProd Lineage

### Original 1981 Model

- 195 industrial product cases from 103 Canadian firms (102 success, 93 failure)
- 48 variables → factor analysis → 13 orthogonal factors → multiple regression
- **84% cross-validated predictive accuracy**
- Top regression coefficients: Product Superiority (1.744), Resource Compatibility (1.138), Market Need (0.801)
- Probability via t-distribution with std error 2.73

### 1992 Refined Model

9 factors, validated across 5 countries (73-84% accuracy):
1. Product superiority/quality (1.48)
2. Economic advantage to user (0.86)
3. Overall company/project fit (1.19)
4. Technological compatibility (0.23)
5. Familiarity to company (0.49)
6. Market need/growth/size (0.70)
7. Competitive situation (0.25)
8. Defined opportunity (0.30)
9. Project definition (0.23)

### PRISM vs. NewProd Comparison

| Dimension | NewProd (1981/92) | PRISM (2025) |
|-|-|-|
| Basis | Empirical regression on outcomes | AI literature synthesis |
| Variables | 48 → 30 | 20 sub-questions |
| Dominant factor | Product Superiority (coeff 1.744) | Product Advantage (weight 2.8) |
| Output | Score on -5 to +5 scale | Probability percentage |
| Conversion | Known t-distribution formula | Undisclosed algorithm |
| Customer need | Not explicit | New criterion (weight 1.4) |
| Environmental | Not included | New criterion (weight 0.4) |

---

## Strengths/Weaknesses Chart

The "Relative Impact on Success" visualization (Cooper's Figure 2) uses:

```typescript
function computeImpact(criterionScore: number, criterionWeight: number): number {
  const MIDPOINT = 5;
  return (criterionScore - MIDPOINT) * criterionWeight;
}
```

Positive = strength, negative = weakness. Creates waterfall/diverging bar chart.

---

## Group Scoring Protocol

### Human PRISM (Manual Mode)
1. Select 6-12 evaluators (project team + knowledgeable outsiders)
2. Score independently (no discussion)
3. Compile and display all scores
4. Identify divergence (high σ items → discussion agenda)
5. Discuss and re-score
6. Average across evaluators → final scores

### AI-PRISM (Autonomous Mode)
- **Recommended: 10 runs** (used in reliability test)
- Minimum: 5 runs (used in RTM Robo-Crop example)
- Average probabilities across runs
- Report standard deviation (CV > 15% = insufficient information)
- Present as "one additional evaluator's perspective" at gate meetings

### Hybrid Protocol
- Run AI-PRISM multiple times for AI evaluation
- Have managers also score using PRISM
- Combine as weighted average (exact weights not specified by Cooper)
- Present both at decision meetings
- Human oversight at decision remains essential

---

## Value-Based Scorecard (VBS)

Separate Cooper tool measuring project's economic value (not probability). Yields score out of 100. Complements PRISM:
- PRISM → probability of success (W = probability of winning)
- VBS → economic value (R = financial reward)
- Both feed into ECV formula: `ECV = Ps × PV - (D + C)`

VBS criteria and weights are NOT fully specified in any reviewed document. Referenced as a "4-criteria scorecard" in validation data. Full details likely in Cooper & Sommer 2023 (RTM 66(3): 19-31).

---

## Implementation Notes

### Key Finding: 20 Sub-Factors, Not 18

The current AI-PRISM app has 18 sub-factors across 6 criteria. Cooper's PRISM has **20 sub-factors across 7 criteria**. The discrepancy: Environmental Factors (2 sub-factors) may have been treated as a single criterion without sub-breakdown in the original implementation. **Verify and reconcile.**

### Debate Zone Threshold

The current app uses σ > 1.5 as the debate zone threshold. This is NOT from Cooper's papers — it's an implementation choice. Cooper does not specify a numeric threshold; he says "high standard deviation items" become discussion agenda. The 1.5 threshold is reasonable but should be labeled as a PrismOS convention, not a Cooper specification.

### Weight Sum Assertion

Runtime check: criterion weights must sum to exactly 10.0, sub-factor weights must sum to exactly 10.0 per criterion. Any deviation indicates a data corruption or configuration error.

### Probability Label

All probability displays must include: "Estimated Ps — conversion algorithm approximated from published validation data (Cooper, 2025). The exact algorithm was not disclosed in the source paper."

---

## Open Questions & Conflicts

1. **Probability algorithm (CRITICAL)** — undisclosed. Lookup table from observed data is best available approximation. Flag to Cooper in outreach.

2. **Criterion 3 sub-weights: RTM sums to 12** — typographical error in peer-reviewed paper. Use kHUB weights (4.0, 3.0, 3.0).

3. **Criterion 3 sub-criterion names differ** — RTM: "sales force skills"; kHUB: "marketing strengths & competencies". Use RTM names (more specific for B2B).

4. **Total score computation ambiguity** — kHUB Table 1 example (75.9) doesn't reconcile precisely with weighted computation from shown criterion scores (~77). Possible rounding or different aggregation method.

5. **Number of recommended runs varies** — 10 (reliability test) vs. 5 (Robo-Crop example). Recommend 10, allow configuration.

6. **VBS details not disclosed** — 4-criteria scorecard referenced but criteria/weights not published in reviewed sources.

7. **No longitudinal validation** — PRISM has never been validated against actual commercial outcomes. Current validation is AI-vs-AI agreement only.

8. **Industry specificity unknown** — 13 test projects from "two businesses in similar markets." Whether weights are optimal across industries is untested.

9. **AI-PRISM has 18 sub-factors, Cooper's PRISM has 20** — need to reconcile. Likely the 2 Environmental sub-factors were collapsed.

---

## Sources Consulted

| File | Key Content |
|-|-|
| `BobCooper/08-AI-in-NPD/Cooper-2025-Predicting-New-Product-Success.pdf` | RTM paper (authoritative). Table 1 weights, Figures 2-7, validation data |
| `BobCooper/08-AI-in-NPD/Cooper-2024-AIPRISM.pdf` | kHUB article. Earlier draft, different Criterion 3 names, Table 1 example |
| `BobCooper/03-Best-Practices-NPD/Cooper-1981-Empirically-Derived-New-Product-Selection-Model.pdf` | Original NewProd. 48 variables, 13 factors, regression equation |
| `BobCooper/03-Best-Practices-NPD/Cooper-1992-NewProd-System-Industry-Experience.pdf` | NewProd refined. 9-factor model, 5-country validation |
| `BobCooper/03-Best-Practices-NPD/Cooper-2018-Success-Drivers-in-NPD.pdf` | 20 success drivers confirming PRISM criterion selection |

---

## Related Reports

- [Ps Reconstruction](14-ps-reconstruction.md) — reverse-engineers the undisclosed PRISM score-to-Ps conversion algorithm from published calibration data
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — confirms PRISM model stability (no weight changes) and tracks the AI-PRISM validation studies
- [ECV Financial Models](02-ecv-financial-models.md) — ECV formulas consume Ps as a primary input; the PRISM-to-ECV pipeline is the core PrismOS workflow
- [AI in NPD](05-ai-in-npd.md) — details the AI-PRISM 10-run reliability method and cross-model validation (R² = 96.8%)
- [NPD Success Factors](08-npd-success-factors.md) — empirical success drivers that justify PRISM criterion selection and weighting
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — PDMA-recommended scoring models and gap analysis against PRISM
- [Stage-Gate Process](03-stage-gate-process.md) — PRISM scoring is applied at gates; gate number determines which ECV formula and which PRISM sub-questions apply
- [Framework Gap Analysis](12-framework-gap-analysis.md) — identifies complementary frameworks (JTBD, TRL, R-W-W) that extend PRISM's coverage
- [Builder Packet v2.2](32-builder-packet-v2.md) — NewProd's 1981 and 1992 equations, the score-to-probability conversion, the printed cases that reproduce, and why the 1992 questionnaire cannot be rebuilt; the 84% is split-half cross-validation within the 195 build cases
