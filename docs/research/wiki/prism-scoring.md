# PRISM Scoring Model

> Synthesized from Reports 01, 14, 19, 30, 32. Last updated: 2026-12-15.

## Summary

PRISM (Product Risk and Innovation Success Model) is a seven-criterion, twenty sub-factor weighted scorecard for predicting new product success probability. Created in 2024-2025 by Dr. Robert G. Cooper (McMaster/Penn State) with Perplexity Pro as AI co-author, PRISM modernizes the 1981 NewProd regression model by reducing scoring burden from 48 to 20 variables while producing a probability-of-success percentage. AI-PRISM extends the model by having AI score projects autonomously, validated at R^2 = 96.8% cross-model agreement between Perplexity Pro and DeepSeek across 13 projects.

The central implementation challenge is the undisclosed score-to-probability conversion algorithm. Cooper states the algorithm exists but has never published it. PrismOS uses a lookup table with linear interpolation through 8 points Cooper published in 2025 (3 of them averages) and 3 extrapolated ones, fitted to his examples and never checked against outcomes. A stored setting can select a reconstructed linear equation instead; no screen offers it. Cooper's 2026 AI-PRISM examples sit 15-18 points higher; see [the 2026 gap](#the-2026-gap-and-the-models-provenance).

## Key Facts

- **7 criteria, 20 sub-factors**, weights summing to 10.0 (criteria) and 10.0 per criterion (sub-factors)
- **Product Advantage** is the dominant criterion at weight 2.8 (28%), consistent with 40+ years of NewProd research
- **Maximum total score**: 100 (all sub-scores = 10)
- **Ps conversion algorithm is proprietary and undisclosed** -- all PrismOS implementations are approximations
- **AI-PRISM validation**: R^2 = 96.8% cross-model agreement (Perplexity vs. DeepSeek, 13 projects x 10 runs)
- **AI reliability**: Standard deviations less than half those of human managers
- **AI vs. manager agreement**: R^2 ~ 30% (weak -- Cooper interprets managers as the less reliable rater)
- **Criteria and published weights unchanged**, but Cooper's Oct 2026 CORE paper says the weights now "differ by project type" and does not show them (report 30)
- **2026 Ps examples are 15-18 points higher** than the 2025 conversion at the same score; the 2026 conversion is unpublished (report 30)
- **Reliability now comes from several AI models (CORE)**, not repeated runs of one model (report 30)
- **First outcome check**: a back-test on 20 past projects with known outcomes. At the 65 cut-off, the three-model AI consensus classified 60% correctly and management 25%. Cooper calls the 60% "probably optimistic" (report 30). Always predicting a kill scores the same 12 of 20; the gap from chance is not significant (Fisher p 0.65, report 32)
- **NewProd's 1981 equation reproduces the 1985 A.C. motor case** with the 1981 coefficient 0.772 (the 1985 printing's 0.722 is a misprint); the 1981 conversion, applied by inference to the 1992 equation, matches four of the five Ceram percents (the mean evaluator gives 82.24% against 83%). Its 84% is split-half classification within the build sample, and no study tested its probabilities against outcomes (report 32)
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
R^2 = 0.9969, RMSE = 0.505, max absolute error = 0.775 on report 14's 11 rows, three of which were duplicates. On Cooper's 2025 points its RMSE is 0.332 over the 17 individual ratings and runs, or 0.323 over 18 with the published mean of Project XXX's AI-PRISM runs; the two counts are never mixed (report 14 addendum, recounted 2026-12-15).

**3. Deprecated equation (DO NOT USE):**
```
Ps (%) = 1.29 * score - 27.61   [DEPRECATED]
```
Lint rejects its coefficients, and it is measurably worse on all metrics.

### Comparison: Lookup vs. Linear vs. Deprecated

| Model | RMSE | MAE | Max Error | R^2 |
|-------|------|-----|-----------|-----|
| Lookup interpolation | 0.213 | 0.091 | 0.500 | 0.9994 |
| Reconstructed linear | 0.505 | 0.447 | 0.775 | 0.9969 |
| Deprecated linear | 0.715 | 0.589 | 1.070 | 0.9937 |

These figures use report 14's original 11 rows. On Cooper's 2025 points the lookup table's RMSE is 0.390 over the 17 individual ratings and runs (0.379 over 18 with the published mean), and its largest error 1.22 points (the 2025 run scored 66.4 at Ps 59.0).

### The 2026 gap and the model's provenance

`DEFAULT_PS_MODEL` reproduces Cooper's 2025 conversion: ten AI-PRISM runs on two projects, with the published mean of Project XXX's runs, fit Ps = 1.2125 × score − 21.55 within 0.09 points. Cooper's two 2026 examples do not fit it:

| Example | Score | Cooper's Ps | `DEFAULT_PS_MODEL` |
|-|-:|-:|-:|
| SmartFlo, May 2026 | 71.26 | 80.3% | 64.9% |
| SmartFlo, Jun 2026 | 74.88 | 86.7% | 69.1% |

The conversion changed between 2025 and 2026, and two points cannot show its new shape. PrismOS keeps the 2025 model (decision of 2026-12-09) and does not mix the two years into one curve. Ps is a relative index under either curve: neither matches the success rates in Cooper's back-test. Details: [report 14 addendum](../14-ps-reconstruction.md#addendum-2026-12-09-the-2025-line-and-the-2026-gap).

### Validation Data

**Test-retest reliability** (13 projects, 10 runs each):

| Evaluator | Avg Ps | Std Dev | CV |
|-----------|--------|---------|-----|
| Perplexity Pro | 71.5% | 5.7% | 8.2% |
| DeepSeek | 68.6% | 5.0% | 7.3% |
| Managers (4-criteria) | 64.8 pts | 8.7 pts | 13.4% |

**Cross-model agreement**: R^2 = 0.968 (Perplexity vs. DeepSeek), equation y = 0.9254x + 0.0796.

**Sample: Robo-Crop project** (RTM 2025, Figure 2; 4 human evaluators):

| Evaluator | Total Score | Ps |
|-----------|------------|-----|
| TAM | 85 | 82% |
| **Mean of 4** | **74.0** | **68%** |

The figure's other three rows, ROB 71/65%, LEC 68/60% and RW 72/66%, are identical to the same raters' rows for Project XXX in the Feb 2025 kHUB post. They are listed once, in report 14's dataset, and not repeated here.

### Scoring Protocols

**Human PRISM**: 6-12 evaluators score independently, then discuss divergence and re-score. Average across evaluators for final scores.

**AI-PRISM (2026)**: one run per model. Each model estimates its own standard deviation, because repeated runs of one model "typically yield a very low SD" (Cooper, CORE paper, Oct 2026). The 2025 practice of 10 runs per model is retired.

**AI jury (CORE)**: run several models and average the ones that broadly agree. Cooper's three-model consensus is Claude, Perplexity Pro and DeepSeek. Sharp disagreement is "a warning that the inputs, the criteria, or the question itself may be flawed", so don't force an average. Cooper gives no number for "broadly agree"; PrismOS's band is its own convention.

**Team and AI**: the jury is a second opinion. It sits next to the team's score and never enters it, and the AI never votes at the gate. Where the team and the jury differ, probe the gap at the gate meeting.

### NewProd Lineage

PRISM descends from Cooper's NewProd (1981): 48 variables, 13 factors, multiple regression, 84% correct by split-half cross-validation. The dominant factor in NewProd (Product Superiority, coefficient 1.744) maps directly to PRISM's Criterion 1 (Product Advantage, weight 2.8). Key evolutions: 48 variables reduced to 20, AI literature synthesis replaces fixed regression, and the score-to-probability rule, published for NewProd (t = score / 2.73, report 32), is undisclosed for PRISM.

### What Is Undisclosed

1. The exact Ps conversion algorithm, 2025 or 2026
2. The PRISM weights by project type (CORE paper, Oct 2026: "they differ by project type")
3. The weights of the 12-item VBS in Eco-Stage-Gate (2025). The 2023 10-item VBS weights are published: see [vbs-scorecard.md](vbs-scorecard.md)
4. A numeric agreement threshold for the AI jury
5. Whether weights are optimal across industries (tested on 2 businesses in similar markets only)

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| 7 criteria, 20 sub-factors | Shipped | `PRISM_CRITERIA` in `modules/prism/model/prism-criteria.ts`, in Cooper's wording since P-14 (evaluations record `criteriaVersion`) |
| Criterion and sub-factor weights | Shipped | Matches Cooper's published weights |
| Ps lookup table | Shipped | `DEFAULT_PS_MODEL` in `modules/prism/model/ps-model.ts`; Cooper's 2025 conversion |
| Linear alternative | Shipped | `1.2255 * score - 22.56`; only a stored setting selects it, and no screen offers it |
| Ps disclaimer in UI | Shipped | Required on all Ps outputs |
| Individual scoring mode | Shipped | Button groups, no sliders |
| Group scoring mode | Shipped | Multi-evaluator with debate zones |
| AI-PRISM workflow | Shipped | Canvas, Prompt Generator, AI Rater |
| Debate zone threshold | Shipped | sigma > 1.5 (PrismOS convention, not Cooper spec) |
| Strengths/weaknesses chart | Shipped | Diverging bar chart per Cooper Figure 2 |
| AI jury (CORE): one vote per model, consensus, team gap | Shipped | P-03 |
| AI-PRISM output: per-factor SD, bear case, risk register | Shipped | P-04 |
| AI audit trail: model, prompt version, inputs | Shipped | P-05 |
| Stage 1 research steps | Shipped | P-06: Table 1 tasks 3, 7, 5 and 6 as prompts, each reviewed by the team before the next; reviewed findings go into the PRISM prompt as evidence (since `prism-score/5`) |
| 65-point gate line | Shipped | P-07 |
| Success Screen (Cooper 1992) calculator | Shipped | Factor percentiles, the 1992 equation, Cooper's 1981 conversion; nothing stored, never on a financial screen (report 32) |
| Ps model provenance and the 2026 gap in the app | Shipped | P-09 |
| VBS implementation | Shipped | S-09, with the 2023 published weights |
| Source Quality Rating | Not built | The tool's weights are proprietary (report 30, C11) |
| Bayesian gate updating of Ps | Not built | Recommended for Phase 5 |

## Sources

- [Report 01: PRISM Scoring Model](../01-prism-scoring-model.md)
- [Report 14: Ps Reconstruction](../14-ps-reconstruction.md)
- [Report 19: Cooper Publications 2024-2026](../19-cooper-publications-2024-2026.md)
- [Report 30: Cooper in the AI Era, 2024-2026](../30-cooper-ai-era-2024-2026.md)
- [Report 32: Builder Packet v2.2](../32-builder-packet-v2.md)
