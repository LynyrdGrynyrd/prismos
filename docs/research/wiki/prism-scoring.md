# PRISM Scoring Model

> Synthesized from Reports 01, 14, 19. Last updated: 2026-04-10.

## Summary

PRISM (Product Risk and Innovation Success Model) is a seven-criterion, twenty sub-factor weighted scorecard for predicting new product success probability. Created in 2024-2025 by Dr. Robert G. Cooper (McMaster/Penn State) with Perplexity Pro as AI co-author, PRISM modernizes the 1981 NewProd regression model by reducing scoring burden from 48 to 20 variables while producing a probability-of-success percentage. AI-PRISM extends the model by having AI score projects autonomously, validated at R^2 = 96.8% cross-model agreement between Perplexity Pro and DeepSeek across 13 projects.

The central implementation challenge is the undisclosed score-to-probability conversion algorithm. Cooper states the algorithm exists but has never published it. PrismOS uses a lookup table with linear interpolation derived from 16 published calibration data points, supplemented by a reconstructed linear equation as fallback.

## Key Facts

- **7 criteria, 20 sub-factors**, weights summing to 10.0 (criteria) and 10.0 per criterion (sub-factors)
- **Product Advantage** is the dominant criterion at weight 2.8 (28%), consistent with 40+ years of NewProd research
- **Maximum total score**: 100 (all sub-scores = 10)
- **Ps conversion algorithm is proprietary and undisclosed** -- all PrismOS implementations are approximations
- **AI-PRISM validation**: R^2 = 96.8% cross-model agreement (Perplexity vs. DeepSeek, 13 projects x 10 runs)
- **AI reliability**: Standard deviations less than half those of human managers
- **AI vs. manager agreement**: R^2 ~ 30% (weak -- Cooper interprets managers as the less reliable rater)
- **PRISM model is stable**: No changes to criteria, weights, or sub-factors across all 2024-2026 publications
- **No longitudinal validation** against actual commercial outcomes exists; validation is AI-vs-AI only
- **Industry specificity untested**: 13 test projects from "two businesses in similar markets"

## Details

### Criterion Weights

| # | Criterion | Weight | % of Total |
|---|-----------|--------|------------|
| 1 | Product Advantage | 2.8 | 28% |
| 2 | Market Attractiveness | 1.8 | 18% |
| 3 | Leverages Marketing Strengths & Competencies | 1.4 | 14% |
| 4 | Leverages Technological Strengths & Competencies | 1.4 | 14% |
| 5 | Customer Need Level | 1.4 | 14% |
| 6 | Technical Feasibility | 0.8 | 8% |
| 7 | Environmental Factors | 0.4 | 4% |
| | **Total** | **10.0** | **100%** |

### Complete Sub-Factor Reference

**Criterion 1: Product Advantage** (weight 2.8)
- 1.1 Unique features or functionality (sub-weight 4.0)
- 1.2 Superior quality or performance vs. competitors (3.0)
- 1.3 Better value proposition for customers (3.0)

**Criterion 2: Market Attractiveness** (weight 1.8)
- 2.1 Market size and potential (3.5)
- 2.2 Market growth rate (3.5)
- 2.3 Lack of intense competition, weak competitors (3.0)

**Criterion 3: Leverages Marketing Strengths** (weight 1.4)
- 3.1 Fit with current distribution channels (4.0)
- 3.2 Leverages marketing strengths & competencies (3.0)
- 3.3 Compatibility with current marketing strategies (3.0)

*Note: RTM paper lists different sub-weights for Criterion 3 that sum to 12 -- a typographical error. Use the kHUB weights above (sum = 10).*

**Criterion 4: Leverages Technological Strengths** (weight 1.4)
- 4.1 Compatibility with existing manufacturing facilities (4.0)
- 4.2 Fit with current engineering and R&D resources (3.0)
- 4.3 Alignment with technological know-how (3.0)

**Criterion 5: Customer Need Level** (weight 1.4)
- 5.1 Importance and urgency of customer problem (4.0)
- 5.2 Clarity of need in the market (3.0)
- 5.3 Size of customer base with this need (3.0)

**Criterion 6: Technical Feasibility** (weight 0.8)
- 6.1 Size of the technical gap (4.0)
- 6.2 No technical hurdles that cannot be overcome (3.0)
- 6.3 Availability of necessary technical resources (3.0)

*Low weight is intentional: technical feasibility is a threshold condition, not a success predictor beyond basic viability.*

**Criterion 7: Environmental Factors** (weight 0.4)
- 7.1 Minimal potential regulatory hurdles (5.0)
- 7.2 Time and costs for approvals expected to be low (5.0)

*Only criterion with 2 sub-factors instead of 3.*

### Total Score Computation

```
For each criterion i:
  criterion_score_i = sum(sub_score_j * sub_weight_j) / 10

total_score = sum(criterion_score_i * criterion_weight_i)
```

### Ps Conversion (Score to Probability)

**The exact algorithm is undisclosed.** Three approximation approaches are available:

**1. Lookup table with linear interpolation (recommended default):**

| Score | Ps (%) |
|-------|--------|
| 0 | 5 |
| 50 | 35 |
| 68 | 60 |
| 72 | 66 |
| 74 | 68 |
| 76 | 70.6 |
| 78.8 | 74 |
| 81 | 76 |
| 85 | 82 |
| 92 | 90 |
| 100 | 95 |

**2. Reconstructed linear equation (best closed-form):**
```
Ps (%) = clamp(0, 100, 1.2255 * score - 22.56)
```
R^2 = 0.9969, RMSE = 0.505, max absolute error = 0.775 on 11 published data points.

**3. Deprecated equation (DO NOT USE):**
```
Ps (%) = 1.29 * score - 27.61   [DEPRECATED]
```
This older equation is still in some runtime code and is measurably worse on all metrics.

### Comparison: Lookup vs. Linear vs. Deprecated

| Model | RMSE | MAE | Max Error | R^2 |
|-------|------|-----|-----------|-----|
| Lookup interpolation | 0.213 | 0.091 | 0.500 | 0.9994 |
| Reconstructed linear | 0.505 | 0.447 | 0.775 | 0.9969 |
| Deprecated linear | 0.715 | 0.589 | 1.070 | 0.9937 |

### Validation Data

**Test-retest reliability** (13 projects, 10 runs each):

| Evaluator | Avg Ps | Std Dev | CV |
|-----------|--------|---------|-----|
| Perplexity Pro | 71.5% | 5.7% | 8.2% |
| DeepSeek | 68.6% | 5.0% | 7.3% |
| Managers (4-criteria) | 64.8 pts | 8.7 pts | 13.4% |

**Cross-model agreement**: R^2 = 0.968 (Perplexity vs. DeepSeek), equation y = 0.9254x + 0.0796.

**Sample: Robo-Crop project** (4 human evaluators):

| Evaluator | Total Score | Ps |
|-----------|------------|-----|
| TAM | 85 | 82% |
| ROB | 71 | 65% |
| LEC | 68 | 60% |
| RW | 72 | 66% |
| **Mean** | **74.0** | **68%** |

### Scoring Protocols

**Human PRISM**: 6-12 evaluators score independently, then discuss divergence and re-score. Average across evaluators for final scores.

**AI-PRISM**: 10 runs recommended (minimum 5). Average probabilities across runs. Report standard deviation. CV > 15% = insufficient information.

**Hybrid**: Combine human and AI scores. Present both at gate meetings; human oversight at decision remains essential.

### NewProd Lineage

PRISM descends from Cooper's NewProd (1981): 48 variables, 13 factors, multiple regression, 84% cross-validated accuracy. The dominant factor in NewProd (Product Superiority, coefficient 1.744) maps directly to PRISM's Criterion 1 (Product Advantage, weight 2.8). Key evolutions: 48 variables reduced to 20, AI literature synthesis replaces fixed regression, probability output replaces signed score.

### What Is Undisclosed

1. The exact Ps conversion algorithm
2. Full Value-Based Scorecard (VBS) criteria and weights (referenced as "4-criteria scorecard")
3. Recommended hybrid weighting between human and AI scores
4. Whether weights are optimal across industries (tested on 2 businesses in similar markets only)

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| 7 criteria, 20 sub-factors | Shipped | Constants in `modules/prism/model/ps-model.ts` |
| Criterion and sub-factor weights | Shipped | Matches Cooper's published weights |
| Ps lookup table | Shipped | `DEFAULT_PS_MODEL` in `modules/prism/model/ps-model.ts` |
| Linear fallback | Shipped | Uses `1.2255 * score - 22.56` |
| Ps disclaimer in UI | Shipped | Required on all Ps outputs |
| Individual scoring mode | Shipped | Button groups, no sliders |
| Group scoring mode | Shipped | Multi-evaluator with debate zones |
| AI-PRISM workflow | Shipped | Canvas, Prompt Generator, AI Rater |
| Debate zone threshold | Shipped | sigma > 1.5 (PrismOS convention, not Cooper spec) |
| Strengths/weaknesses chart | Shipped | Diverging bar chart per Cooper Figure 2 |
| VBS implementation | Not built | Criteria/weights not published |
| Source Quality Rating | Not built | Introduced in Cooper 2026 "Moneyball" paper |
| Bayesian gate updating of Ps | Not built | Recommended for Phase 5 |

## Sources

- [Report 01: PRISM Scoring Model](../01-prism-scoring-model.md)
- [Report 14: Ps Reconstruction](../14-ps-reconstruction.md)
- [Report 19: Cooper Publications 2024-2026](../19-cooper-publications-2024-2026.md)
