# ECV Financial Models & Probabilistic Project Valuation

## Summary

Expected Commercial Value (ECV) is the gold-standard financial model for new-product project valuation under high uncertainty. Unlike simple NPV, ECV builds probability-of-success estimates directly into a decision-tree structure, treating each stage of development as a real option — the right but not the obligation to continue investing. The result is a present value that accounts for the sequential, go/kill nature of Stage-Gate: money is committed gate-by-gate, and only if each stage passes scrutiny. The core insight is that the investor does not commit the full project budget at Gate 1; they commit incrementally, and ECV captures that optionality.

ECV's main limitation is data quality. In early stages, estimates of NPV, probability of technical success (Pt), and probability of commercial success (Pc) are speculative. Cooper's own research shows that financial models applied pre-development produce notoriously unreliable results. ECV is therefore most useful as a ranking and prioritization tool rather than a precise valuation — it tells you the relative ordering of projects under resource constraints, not an exact dollar value.

The Fuzzy Pay-Off Method (FPOM) extends ECV logic to handle deep uncertainty more honestly. Rather than forcing single-point estimates for NPV, FPOM accepts triangular or trapezoidal fuzzy numbers representing optimistic/most-likely/pessimistic scenario ranges. The Real Option Value is then derived as the area-weighted expected value of the positive portion of the NPV distribution — a mathematically rigorous way to say "value the upside, discount the downside proportionally."

---

## ECV: Core Formula and Decision-Tree Structure

ECV treats each stage of development as a node in a decision tree. At each gate, the company may invest in the next stage or kill the project. The formula accumulates these options from right to left (working backward from commercial value).

### Gate-Specific ECV Formulas (Cooper 2023, Appendix C)

These formulas assume the project is currently at the named gate, deciding whether to proceed. Costs are future-only (sunk costs excluded).

**Gate 5 (Launch decision — only Launch cost C remains):**
```
ECV = S × Pc - C
```

**Gate 4 (Pre-launch — Validation (V) and Launch (C) remain):**
```
ECV = S × Pc × Pv - C × Pv - V
```

**Gate 3 (Development — Development (D), Validation (V), Launch (C) remain):**
```
ECV = S × Ps - C × Pt - V × Pd - D
```
Where:
- `Ps` = overall probability of success = Pc × Pt
- `Pt` = probability of technical success = Pd × Pv
- `Pd` = probability Development stage succeeds
- `Pv` = probability Validation stage succeeds
- `Pc` = probability of commercial success given technical success

**Gate 2 (Feasibility — adds Feasibility stage cost F):**
```
ECV = (S × Ps - C × Pt - V × Pd - D) × Pf - F
```
Equivalent expanded form (matches `lib/financial-calculator.ts` Gate 2 branch):
```
ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F
```
Where `Pf` = probability Feasibility stage yields a positive result, `F` = cost of
Stage 2 Feasibility work, `D` = subsequent development cost. The decision-tree
expansion multiplies all post-Feasibility cashflows by `Pf` (the probability we
ever reach them) and subtracts `F` (the sunk feasibility cost). An earlier
revision of this report had `... - F × Pf - F` which is incorrect — `F` is a
sunk cost regardless of feasibility outcome and should not be multiplied by `Pf`.
Reconciled 2026-04-25 against the code's source-of-truth implementation
(see `lib/financial-calculator.ts:107-119`).

**Gate 1:** Too early for reliable financial analysis. Use a scorecard instead (PRISM or similar).

### Variable Definitions

| Variable | Definition | Typical Units |
|-|-|-|
| S | Net present value of future revenues (post-launch, discounted) | $K or $M |
| C | Cost of Launch stage | $K |
| V | Cost of Validation/Testing stage | $K |
| D | Cost of Development stage (current) | $K |
| F | Cost of Feasibility stage | $K |
| Pc | Probability of commercial success given tech success | 0.0–1.0 |
| Pt | Probability of technical success (= Pd × Pv) | 0.0–1.0 |
| Pd | Probability Development stage succeeds | 0.0–1.0 |
| Pv | Probability Validation stage succeeds | 0.0–1.0 |
| Ps | Overall probability of success (= Pc × Pt) | 0.0–1.0 |

### Worked Example: Robo-Picker (Cooper 2019)

At Gate 3, with the following inputs:
- D = $600K (Development cost)
- V = $700K (Validation cost)
- C = $500K (Launch cost)
- S = $8,000K (NPV of revenues)
- Pt = 50% (Pd × Pv = 62.5% × 80%)
- Pc = 60%
- Ps = Pc × Pt = 60% × 50% = 30%

```
ECV = $8,000K × 0.30 - $500K × 0.50 - $700K × 0.625 - $600K
ECV = $2,400K - $250K - $437.5K - $600K
ECV = $1,112.5K ≈ $1.113M
```

---

## Predicting the Probability Inputs

### Commercial Success Probability: Two-Factor Table

Cooper's research identifies two factors that predict Pc. Project teams rate each factor on a scale, and the combination maps to a probability estimate.

| Factor | Sub-components |
|-|-|
| Product Advantage | Unique features, superior performance, compelling value proposition vs. competition |
| Resource Leverage / Newness | Leverage of existing marketing strengths, sales force, distribution, brand; degree of market newness |

High Product Advantage + High Resource Leverage → Pc approaches 70–80%.
Low on both factors → Pc drops to 20–30%.

### Technical Success Probability: Four-Factor Scoring

Four factors predict Pt. Each is scored on a defined scale, averaged, and converted via a linear formula.

| Factor | What It Measures |
|-|-|
| Technical Gap | Distance between current know-how and what the project requires |
| Project Complexity | Number of unknowns, interfaces, interdependencies |
| Technology Skill Base | Depth of in-house expertise in the relevant technology domain |
| Availability of People & Facilities | Whether R&D capacity is actually available for this project |

**Conversion formula (Cooper 2019):**
```
Probability (%) = 9.0 × Mean Score + 5.5
```
Where Mean Score is the average of the four factors on a 1–10 scale. A mean score of 5 → 50% probability.

---

## Productivity Index (PI)

The Productivity Index gauges "bang for buck" — the NPV added per unit of scarce resource spent. It is the recommended ranking criterion when resources are constrained (the standard condition).

**Two equivalent formulations (Cooper 2021):**
```
PI = Project NPV / Dollars Remaining to be Spent
PI = Project NPV / Person-days Needed to Complete the Project
```

Only future ("go-forward") costs and person-days are counted. Sunk costs are excluded.

**Usage in portfolio reviews:** Projects are force-ranked 1 to N by PI. A cumulative resource line is drawn, and projects below the line (lowest PI) are placed on hold or killed. Their freed resources are reallocated to higher-PI projects above the line.

**Dynamic tracking:** PI should be updated as the project progresses. A declining PI mid-stage — especially if it dips below zero — is a red flag that the project's economics have deteriorated and an emergency gate review should be called.

**Example (Cooper 2021, Acme Company):** Before PI-based ranking, Acme had 16 active projects consuming 60.7 FTEs against an available supply of 26 FTEs (2.3× overloaded). After force-ranking by PI and Attractiveness Score, 10 projects were placed on hold. The top 6 projects saw resources increased by 3.0× and could be accelerated.

---

## New Product Vitality Index (NPVI)

NPVI is the primary portfolio-level performance metric used to gauge whether a company's NPD program is generating commercially significant new products.

```
NPVI = % of annual sales generated by new products
       launched in the last 5 years
```

**Benchmarks (IRI Study 2020; Cooper et al. 2024):**
- IRI study average: 22.4%
- Industry range: 25–32% depending on firm mix
- APQC 2002 benchmark: 28%

NPVI below 20% typically signals an under-performing or under-resourced innovation pipeline. High-performing firms achieve 30%+.

---

## Fuzzy Pay-Off Method (FPOM)

The Fuzzy Pay-Off Method (Collan, Fullér & Mezei 2009) is a real-options approach that replaces point-estimate NPV with a fuzzy number distribution, making the treatment of uncertainty more explicit and honest.

### Core ROV Formula

```
ROV = [∫₀^∞ A(x)dx / ∫₋∞^∞ A(x)dx] × E(A+)
```

Where:
- `A` = the fuzzy NPV distribution (triangular or trapezoidal)
- `∫₀^∞ A(x)dx` = area under the positive portion of A
- `∫₋∞^∞ A(x)dx` = total area under A
- `E(A+)` = fuzzy mean value of the positive part of A

Intuitively: ROV = (probability-weighted fraction of positive outcomes) × (expected value of those positive outcomes).

When the entire fuzzy number is above zero, ROV = fuzzy mean of A (the project is purely positive).
When the entire fuzzy number is below zero, ROV = 0 (the project has no option value).

### Triangular Fuzzy Number

A triangular fuzzy number is defined by three parameters: A = (a, α, β) where:
- `a` = peak/mode (most-likely NPV)
- `α` = left width (downside spread: most-likely minus pessimistic)
- `β` = right width (upside spread: optimistic minus most-likely)

Support runs from `a − α` to `a + β`.

**Expected value of positive part** (when the distribution crosses zero, i.e., `a − α < 0 < a + β`):
```
E(A+) = (α − a)³ / (6α²) + a + (β − α) / 6
```

### Trapezoidal Fuzzy Number

A trapezoidal fuzzy number is defined by four parameters: A = (a1, a2, α, β) where:
- `[a1, a2]` = tolerance interval (plateau at membership = 1)
- `α` = left width, `β` = right width

**Expected value:**
```
E(A) = (a1 + a2) / 2 + (β − α) / 6
```

For trapezoidal distributions that cross zero, there are five computational cases depending on the sign of the cutoff point z relative to a1 − α, a1, a2, a2 + β. The full case formulas are given in Collan et al. (2009) sections 2.1–2.2.

### Three-Scenario Practical Application

When project teams have built three cash-flow scenarios (pessimistic/most-likely/optimistic) with assigned probabilities summing to 100%, these can be translated into a fuzzy number with membership shaped by those probabilities. The resulting shape may not be a standard triangular form — it becomes a generalized fuzzy number with probability-weighted shoulders. The FPOM then operates identically on this custom shape.

### FPOM vs. ECV: When to Use Each

| Criterion | ECV (Decision-Tree) | FPOM (Fuzzy) |
|-|-|-|
| Stage of project | Gate 2+ (some data exists) | Any stage (especially early) |
| Nature of uncertainty | Estimable probabilities | Deep/unquantifiable uncertainty |
| Output | Single ECV dollar value | ROV range reflecting scenario spread |
| Ease of explanation | High — intuitive tree | Moderate — requires fuzzy number concept |
| Best use | Ranking, Go/Kill decisions | Portfolio option valuation, technology bets |

---

## Implementation Notes

**Data collection:** The primary implementation challenge is obtaining defensible inputs for Pc, Pt, S, and stage costs. For Pc and Pt, use structured scoring sessions with cross-functional teams (R&D + Marketing + Operations), not single expert estimates. Cooper recommends treating the scoring as a Delphi process — individual scores first, then group discussion, then revised scores.

**ECV in the AI-PRISM context:** The PRISM scorecard can feed directly into ECV. The PRISM overall score predicts Ps (overall probability of success) via the algorithm described in Cooper (2024, AI-PRISM paper). The simplified ECV used in that paper is:
```
ECV = Ps × PV − (D + C)
```
Where PV is present value of future cash flows (equivalent to S), D is Development cost, and C is Launch cost. This simplified form collapses the gate-specific structure for early-stage estimation.

**Recharts implementation:** For the AI-PRISM dashboard, the ECV/PI ranking chart should use a horizontal bar chart (BarChart, layout="vertical") ranked by PI descending. Draw a `ReferenceLine` at the resource limit cutoff. Color bars above the line green (go), bars below red (hold). Show ECV as a secondary axis label on each bar.

**Avoid over-precision:** Do not display ECV to more decimal places than the input data supports. If stage costs are estimated to ±20%, display ECV rounded to the nearest $10K. Use a range annotation (e.g., error bars representing ±1σ of the Pc estimate) to communicate uncertainty visually rather than hiding it behind a false-precision number.

---

## Open Questions & Conflicts

**Q1: Which gate-specific formula does AI-PRISM target?** The PRISM scorecard is described as a "pre-development" tool (Gates 1–2). The Gate 2 formula includes a Feasibility cost term F that may not always be separately estimated. Recommend implementing Gate 3 as default (most complete, most widely cited) with Gate 2 as an option when the project is pre-development.

**Q2: Pc vs. Ps in the PRISM mapping.** Cooper (2019) defines Pc as "probability of commercial success given technical success" — a conditional probability. But the AI-PRISM paper uses Ps (overall success) as the output of the PRISM algorithm. Clarify whether the PRISM → probability mapping outputs Ps or Pc, and propagate the distinction through the ECV formula accordingly.

**Q3: FPOM complexity vs. practitioner usability.** The five-case trapezoidal calculation is non-trivial to implement correctly. Given that the primary users of AI-PRISM are innovation managers (not mathematicians), consider whether a simplified three-point version (pessimistic/most-likely/optimistic) mapped to a triangular fuzzy number provides sufficient accuracy for the intended decisions.

**Q4: How to handle projects with negative ECV.** A negative ECV does not necessarily mean "kill immediately" — it may reflect a strategic platform investment or a technology development project that feeds future projects. The system should flag negative ECV but not automatically recommend kill; it should prompt the user to classify the project type (commercial vs. technology development).

---

## Sources Consulted

- Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca / BobCooper Ebook folder. Pages 1–14.
- Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." *IEEE Engineering Management Review* 51(2): 75–87. Pages 1–14.
- Cooper, R.G. (2021). "Unlocking 'Pipeline Gridlock': Effective Portfolio Management is the Key." *Innovation Management*, Nov 8, 2021. Full paper read.
- Cooper, R.G., Desai, M., Green, L., & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." *Research-Technology Management* 67:1, 55–66. Full paper read.
- Collan, M., Fullér, R., & Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." *Journal of Applied Mathematics and Decision Sciences*, Article ID 238196. Pages 1–10.

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM score feeds Ps, the primary probability input to ECV formulas
- [Ps Reconstruction](14-ps-reconstruction.md) — documents the lookup table and linear approximation used to convert PRISM scores to Ps for ECV calculation
- [Fuzzy Pay-Off Analysis](16-fuzzy-payoff-analysis.md) — FPOM as an alternative/complementary valuation method to ECV, especially for early-stage projects with deep uncertainty
- [Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md) — algorithms that consume ECV and PI as inputs for portfolio-level optimization
- [Portfolio Management](04-portfolio-management.md) — ECV and PI are the primary ranking tools for portfolio prioritization and pipeline gridlock resolution
- [Stage-Gate Process](03-stage-gate-process.md) — gate number determines which ECV formula variant to use
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — confirms ECV formulas are unchanged in 2024-2026; documents the simplified ECV in the "Moneyball" paper
- [R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md) — ECV and PI map to ISO 56008 portfolio-level outcome measurements

## Corrections from the Cooper equation registry (2026-12-15)

The registry in [sources/cooper-equation-registry/](sources/cooper-equation-registry/REGISTRY.md) read ECV 2023's Tables 1 and 2 and Appendix B from the page images, which the text extraction behind this report could not see. Where this report differs, the registry is right:

- **Pc table (Table 1):** the cells run from 3.1% (Me Too, low leverage and newness) to 88.5% (Customer Energizer, high), not 20-30% to 70-80%. Full grid: high leverage 27.0 / 61.6 / 88.5; moderate 10.7 / 36.9 / 71.7; low 3.1 / 16.8 / 47.8 (Me Too / Somewhat Superior / Customer Energizer). No interpolation rule is published.
- **Pt factors (Table 2):** Technical Gap, Project Complexity, Technology Skill Base, Availability of People & Facilities; the source is Cooper (2023), not (2019). Pt covers development and validation together; Pd = Pt / Pv.
- **Pv and Pf** have no published table or formula: Cooper's method for them is the modified Delphi (sec. 5.1).
- **Gate 2:** Appendix B prints the payoff term as S × Ps, without Pf. PrismOS keeps S × Ps × Pf (owner's ruling, 2026-12-15); see the registry's RESIDUE.md, B1.
- **FPOM and Monte Carlo** are not Cooper methods: FPOM is Collan, Fullér and Mezei (2009), and Cooper discusses Monte Carlo only to criticise it (sec. 4.4).
- **Robo-Picker at Gate 4:** $2.74M, now a second fixture; the paper's Gate 5 figure ($6.1M) does not follow from its inputs ($5.9M).
