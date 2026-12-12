# AI in New Product Development: PRISM, RAPID, and Adoption Frameworks

## Summary

Artificial intelligence is entering new-product development at two distinct levels: as an analytical tool that augments human scoring and evaluation of individual projects (exemplified by the AI-PRISM approach), and as a systemic capability that requires its own adoption roadmap before it delivers value (the RAPID process). Both Cooper papers read here were published in 2024–2025, making them the most current practitioner-oriented frameworks available.

The PRISM scoring model (Product Risk and Innovation Success Model) is a 7-factor weighted scorecard designed to predict new product success probability at early stages. When run through an AI engine using Cooper's 10-run reliability method, PRISM scores achieve consistency comparable to or better than human expert panels — with AI standard deviations of 5.7–7.3% versus 8.7% for managers. Cross-model validation between Perplexity Pro and DeepSeek R1 produced an R² of 96.8%, suggesting the score reflects genuine underlying signal rather than model-specific bias.

RAPID (Roadmap for AI Procurement, Implementation, and Deployment) is Cooper's Stage-Gate-style process for adopting an AI solution in an NPD context. It applies the same rigor to the AI investment decision that Stage-Gate applies to product investments: structured front-end homework, business case, pilot gating, and scale-up review. RAPID addresses the "pilot paralysis" phenomenon — the documented tendency for AI projects to get stuck in pilot mode and never reach production (53% failure rate from prototype to production, 80% estimated overall AI failure rate).

---

## PRISM Scorecard: Full Structure and Weights

PRISM is a research-based scoring model with 7 main factors. The weights are calibrated to reflect empirical correlation with new product success outcomes. Each factor has 2–3 sub-questions; the sub-questions are weighted to sum to 10.0 within each factor. The overall PRISM score is the sum of all factor scores on a 0–100 basis.

### Factor Weights and Sub-question Structure

| Factor | Weight | Sub-questions |
|-|-|-|
| 1. Product Advantage | 2.8 | Superior product (unique benefits, solves customer problem better); Differentiated product (unique customer benefits, "wow" factor); Compelling value proposition |
| 2. Market Attractiveness | 1.8 | Market size, growth & potential; Competitive situation (intensity, margins) |
| 3. Leverages Marketing Strengths | 1.4 | Leverage of sales force, distribution, brand name; Leverage of marketing knowledge and customer relationships |
| 4. Leverages Technological Strengths | 1.4 | Leverage of development and manufacturing technology; Leverage of technical know-how and skills |
| 5. Customer Need Level | 1.4 | Depth of unmet customer need; Urgency and importance of the need to the customer |
| 6. Technical Feasibility | 0.8 | Technical gap (distance from current know-how to what's needed); Technical complexity; Newness of technology |
| 7. Environmental Factors | 0.4 | Regulatory, legal, environmental, social headwinds or tailwinds; External forces that may help or hinder |
| **Total** | **10.0** | |

> **Note:** The factor table above uses a simplified grouping with fewer sub-questions per criterion.
> The authoritative PRISM structure has 20 sub-factors across 7 criteria — see [Report 01](01-prism-scoring-model.md)
> and [wiki/prism-scoring.md](wiki/prism-scoring.md) for the complete breakdown.

**Maximum possible raw score (all sub-questions rated 10/10):** Each factor contributes (weight × 10) points. Sum = 10.0 × 10 = 100. The PRISM score is therefore inherently on a 0–100 scale.

**Factor 1 dominance:** Product Advantage (weight 2.8) accounts for 28% of the total score. This reflects Cooper's extensive research showing that product superiority/differentiation is the single strongest predictor of new product success. Projects that score low on Factor 1 are at severe disadvantage regardless of scores on other factors.

### Interpreting PRISM Scores

| Score Range | Interpretation | Recommended Gate Action |
|-|-|-|
| 75–100 | Strong project — high success probability | Go (if resources available) |
| 60–74 | Moderate — borderline pass | Go with conditions; address weak factors |
| 45–59 | Below par — significant weaknesses | Recycle or conditional Hold |
| < 45 | Poor — likely kill candidate | Kill unless strategic exception justified |

These thresholds are approximate and should be calibrated to company-specific data. Cooper's gate scorecard example (Figure 4 in Cooper 2021) shows a score of 70/100 as "a bare pass."

---

## The 10-Run Reliability Method

The AI-PRISM methodology requires running each project through the AI scoring engine 10 times (with identical prompts but independent sessions) and computing the mean and standard deviation of the resulting scores.

**Rationale:** LLMs exhibit non-trivial variability across runs due to temperature settings and sampling randomness. A single run may be unrepresentative. The 10-run method:
1. Provides a mean score that is more stable than any single run
2. Generates a standard deviation that quantifies the model's scoring confidence
3. Enables outlier detection (scores >2σ from mean are flagged for review)
4. Allows comparison across models (cross-model validation)

**Cooper's reliability findings (AI-PRISM paper, 2025):**
- AI standard deviation: 5.7–7.3% across runs (varies by model)
- Human expert panel standard deviation: 8.7% across evaluators
- AI is therefore approximately half as variable as human experts
- Cross-model R² (Perplexity Pro vs. DeepSeek R1): 96.8% — the two models largely agree on which projects are strong vs. weak

**Implementation guidance:**
- Run each PRISM scoring session 10 independent times per factor, not once for the whole scorecard
- Store all 10 raw scores per factor, not just the mean
- Compute and display: mean, std dev, min, max, and a confidence indicator (low/medium/high based on std dev thresholds)
- High confidence: std dev < 5%; Medium: 5–10%; Low: >10%

### When to Re-run

Re-run the full 10-run scoring if:
- Project scope, market definition, or technical approach changes materially
- More than 90 days have elapsed since last run
- A red flag event occurred that changes the project's fundamental characteristics

---

## ECV Integration with PRISM

The AI-PRISM paper provides a simplified formula linking PRISM output to ECV:

```
ECV = Ps × PV − (D + C)
```

Where:
- `Ps` = overall probability of success, derived from the PRISM score via an algorithm
- `PV` = present value of future cash flows (equivalent to S in the gate-specific formulas)
- `D` = Development stage cost
- `C` = Launch (commercialization) cost

**The Ps mapping algorithm:** Cooper describes an algorithm that converts the PRISM score to Ps, but the specific conversion function is proprietary/not fully published in the 2025 paper. For AI-PRISM implementation, a defensible approximation is a sigmoid or logistic function calibrated to produce:
- PRISM score 30 → Ps ≈ 10–15%
- PRISM score 60 → Ps ≈ 30–40%
- PRISM score 80 → Ps ≈ 55–65%
- PRISM score 95 → Ps ≈ 75–85%

This is consistent with Cooper's 2-factor commercial success table and 4-factor technical success scoring described in the 2019 ECV paper. The exact mapping should be validated against any internal project history data available.

---

## RAPID Process: AI Adoption Roadmap

RAPID (Roadmap for AI Procurement, Implementation, and Deployment) is Cooper's Stage-Gate-inspired process for adopting an AI solution within an NPD organization. It mirrors Stage-Gate's structure with 4 stages, 4 gates, and a Post-Scale-Up Review.

### RAPID Structure

```
Vision/Purpose → Gate 1 → Stage 1 → Gate 2 → Stage 2 → Gate 3 → Stage 3 → Gate 4 → Stage 4 → PSUR
(Executive        Exec.    Front-End  Business  Acquisition  Pilot    Pilots    Scale   Scale to   Post-Scale-Up
Commitment)      Commit.  Homework   Case Gate            Gate    Gate      Gate   Production   Review
```

### Stage Descriptions

**Gate 1: Executive Commitment**
Before any stages begin, executive leadership must commit to the AI adoption in principle — understanding that this is a multi-stage investment with uncertain outcomes. Without genuine executive sponsorship, the RAPID process is likely to stall at Gate 3 (Pilot).

**Stage 1: Front-End Homework & Build Business Case**
- Identify the specific NPD problem AI is intended to solve
- Define success criteria (what does "working" look like?)
- Assess available data (quality, quantity, accessibility)
- Survey the vendor landscape
- Estimate costs, timeline, and resource requirements
- Build a business case with ECV or NPV projection

**Gate 2: Business Case Gate**
- Is the business case compelling?
- Is the data foundation adequate?
- Is leadership aligned on the success criteria?
- Kill/hold projects without clear problem definition or data readiness

**Stage 2: Acquisition of AI Solution**
- Issue RFP or conduct vendor evaluation using the 10 vetting criteria (see below)
- Run proof-of-concept (PoC) with shortlisted vendors
- Select vendor; negotiate contract
- Plan pilot program: define scope, participants, timeline, and measurement approach

**Gate 3: Pilot Gate**
- Is the vendor/solution credible based on PoC results?
- Is the pilot plan well-defined and measurable?
- Are resources committed for the pilot stage?

**Stage 3: Pilots**
- Run controlled pilots in one or two business units
- Collect performance data against pre-defined success criteria
- Assess user adoption, process integration, technical reliability
- Identify issues and gaps before scale-up
- Document lessons learned

**Gate 4: Scale Gate**
- Did pilots meet success criteria?
- Is the organization ready to scale?
- Are budget and resources committed for full deployment?
- Kill projects where pilots failed or adoption was poor

**Stage 4: Scale to Production**
- Full organizational deployment
- Change management and training
- Process integration
- Performance monitoring system

**Post-Scale-Up Review (PSUR):**
- Audit actual vs. promised business case results
- Capture lessons for future AI adoption projects
- Decision: continue, expand, or sunset the solution

### Pilot Paralysis and the 80% Failure Rate

Cooper cites two alarming statistics on AI adoption:
- **53%** of AI projects that reach prototype stage fail to reach production
- **~80%** estimated overall AI project failure rate (accounting for projects that never reach prototype)

The RAPID process is specifically designed to prevent pilot paralysis by:
1. Requiring a clear business case before pilots begin (Stage 1 deliverable)
2. Requiring pre-defined success criteria before a pilot is approved (Gate 3 requirement)
3. Requiring a scale plan and resource commitment before pilots run (Gate 4 prerequisite)
4. Setting a realistic timeline — pilots should not run indefinitely

---

## AI Vendor Vetting: 10 Criteria

Cooper's RAPID paper provides 10 criteria for evaluating AI vendors at Stage 2:

| Criterion | What to Assess |
|-|-|
| 1. Data Sources & Quality | What data does the vendor use? Is it current, relevant, and unbiased? |
| 2. Model Transparency | Can the vendor explain how the model works? Is it a black box? |
| 3. Performance Metrics | What accuracy/precision/recall benchmarks does the vendor claim? Are they independently verified? |
| 4. Scalability & Integration | Can the solution integrate with existing NPD tools and data systems? Does it scale as usage grows? |
| 5. Ethical Considerations | Has the vendor assessed potential biases in training data or outputs? |
| 6. Security & Privacy | How is proprietary project data protected? GDPR/IP compliance? |
| 7. Explainability & Interpretability | Can outputs be explained to non-technical users? Can gatekeepers audit the AI reasoning? |
| 8. Ongoing Support & Maintenance | What SLAs, update cycles, and support tiers are offered? |
| 9. Cost Structure and ROI | What is the total cost of ownership? How long to breakeven? |
| 10. Vendor Expertise & Track Record | Does the vendor have domain experience in NPD/innovation? Reference customers? |

**For AI-PRISM specifically:** Criteria 6 (IP security of project data), 7 (explainability of PRISM scores to gatekeepers), and 2 (model transparency/auditability) are the most critical. A gatekeeper who cannot understand why the AI gave a score of 62 vs. 74 will not trust or use the system.

---

## Scientific Discovery and NPD Acceleration

Beyond decision support, AI is being applied directly to the scientific discovery process that feeds NPD. Key application areas (relevant to materials/chemistry industries):

| Application | Description | Relevance to NPD |
|-|-|-|
| Generative molecular design | AI proposes candidate molecules/formulations meeting target property specifications | Expands the design space explored in Stage 2–3 |
| High-throughput screening | ML models predict properties of large candidate sets, prioritizing physical experiments | Compresses Stage 3 development time |
| Literature synthesis | LLMs extract and synthesize findings from thousands of papers | Improves Stage 1 Scoping and Technology Assessment |
| Failure mode prediction | ML models trained on historical test data predict formulation failure modes | Reduces Stage 4 testing failures |
| Process optimization | Bayesian optimization algorithms identify optimal process parameters | Reduces manufacturing scale-up time (Stage 5) |

The most directly applicable to AI-PRISM's current scope is literature synthesis and failure mode prediction, which can feed into PRISM Factor 6 (Technical Feasibility) and Factor 1 (Product Advantage) scoring.

---

## Implementation Notes

**10-run method in the UI:**
- Provide a "Run PRISM Analysis" button that triggers 10 independent API calls to the LLM
- Display a progress indicator (1/10 ... 10/10)
- Show the running mean and standard deviation updating as results come in
- Final display: mean score per factor, overall mean, overall std dev, confidence level
- Store all 10 raw responses for audit/reproducibility

**Factor scoring display:**
- Radar chart (spider chart) showing mean score on each of the 7 factors — visually communicates relative strengths and weaknesses
- For each factor, show a small error bar or range indicator representing the 10-run spread
- Highlight factors where std dev > 10% with an amber indicator (uncertain — may need more data or re-scoring with additional context)

**PRISM → ECV pipeline:**
- After PRISM run completes, surface a CTA: "Calculate ECV"
- Pre-populate Ps from the PRISM score using the calibrated sigmoid mapping
- Let the user input PV, D, C manually (or import from business case template)
- Display ECV with ±range based on Ps uncertainty from the 10-run std dev

**Explainability requirement:**
- For each factor score, display the AI's reasoning in 1–3 sentences alongside the numerical score
- This addresses Cooper's Criterion 7 (explainability) and builds gatekeeper trust
- Implement as a collapsible detail panel per factor, defaulting closed to reduce visual noise

**Cross-model validation:**
- AI-PRISM should ideally run the same project through two different models and compute the R² of factor scores
- If R² > 90%, report "High cross-model agreement"
- If R² < 80%, flag for human review — the models disagree on this project's fundamentals

---

## Open Questions & Conflicts

**Q1: The Ps mapping algorithm is not published.** Cooper (2025) describes an algorithm converting PRISM score to Ps but does not publish the formula. The calibrated sigmoid approximation described above is a reasonable stand-in, but it needs empirical validation against known project outcomes. Recommend testing on any internal project history before deploying in production.

**Q2: Sub-question weightings are partially described.** The paper describes that sub-questions sum to 10 per factor, but the specific sub-question weights for each factor are not fully enumerated in the available source. The full weight table needs to be extracted from the complete PDMA kHUB paper or Cooper's implementation toolkit.

**Q3: RAPID Stage 2 (Acquisition) may not apply if AI-PRISM is built internally.** The RAPID process assumes procurement of an external vendor solution. For an internally-built tool like AI-PRISM, Stage 2 maps to: model selection (which LLM API to use), prompt engineering, and integration architecture — not vendor procurement. The 10 vetting criteria still apply as a quality checklist for the internal build.

**Q4: Pilot scope for AI-PRISM.** What constitutes a "successful pilot" for AI-PRISM? Suggested success criteria: (a) PRISM scores correlate with eventual project outcomes on a holdout set of historical projects; (b) gatekeeper adoption rate >60% after 3 months; (c) time-to-score <30 minutes per project using AI-assisted vs. >2 hours for manual; (d) score consistency (std dev <8%) comparable to or better than human panels.

---

## Sources Consulted

- Cooper, R.G. (2025). "AI-PRISM: Using AI to Score New-Product Projects." PDMA kHUB, February 2025. Published as Cooper (2024) in the file name. Pages 1–15.
- Cooper, R.G. (2024). "Adopting AI for NPD: The RAPID Process." Pages 1–11.
- Cooper, R.G. (2021). "Unlocking 'Pipeline Gridlock'." *Innovation Management*, Nov 2021. (Gate scorecard structure.)
- Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." Pages 1–14. (Probability estimation methods.)

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — full PRISM criteria, weights, and validation data that AI-PRISM operationalizes
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — 14 Cooper papers on AI in NPD including AI-PRISM validation, RAPID process, and Stage-Gate Agentic vision
- [Ps Reconstruction](14-ps-reconstruction.md) — the undisclosed Ps algorithm that AI-PRISM uses to convert scores to probabilities
- [ECV Financial Models](02-ecv-financial-models.md) — the PRISM-to-ECV pipeline where AI-PRISM output feeds financial valuation
- [Stage-Gate Process](03-stage-gate-process.md) — RAPID process mirrors Stage-Gate structure for AI technology adoption
- [Competitive Landscape](23-competitive-landscape-2025-2026.md) — AI feature comparison across innovation management platforms
- [Academic Literature Survey](10-academic-literature-survey.md) — AI/ML applications in NPD including portfolio optimization and scoring
- Cross-reference (2026-12-12): RAPID's stages and gates, from the 2026 paper rather than this report's 2024 version, and SPARK are built as the AI-adoption track: [wiki/spark-rapid.md](wiki/spark-rapid.md).
