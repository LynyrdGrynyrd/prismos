# Data Flywheel

> Synthesized from Reports 26, 05, 21, 14 and 32. Last updated: 2026-12-26.

## Summary

The PrismOS data flywheel is an architecture where every gate decision, human score correction, and post-launch outcome becomes labeled training data that improves future scoring accuracy. At ~2,000 tests/year PrismOS gathers decision data quickly, but Ps calibration needs resolved outcomes: a fitted calibration slope needs 85 to 175 resolved projects (report 32), creating a defensible competitive advantage through a self-improving scoring system. The concept is central to Report 26 (LLM Agents for NPD Workflows) and connects the AI-PRISM scoring pipeline (Report 05) to portfolio optimization (Report 21) and the undisclosed Ps algorithm reconstruction (Report 14).

## Key Facts

- **Core concept**: Every gate decision + outcome = training data; scoring improves with each cycle
- **Data volume**: report 26 estimated ~2,000 tests a year, but calibration needs resolved outcomes. A fitted calibration slope needs 85 to 175 resolved projects; with 30 to 60, only the overall rate (mean Ps against the observed rate) is worth showing (report 32)
- **Cold start**: Seeded with the lookup table fitted to Cooper's published 2025 score-to-Ps examples (Report 14), not to outcomes
- **Ground truth**: Post-launch value realization data (actual vs. projected revenue/cost/timeline) provides the ultimate calibration signal -- available 12-36 months after gate decisions
- **Seven data signals captured**: AI-PRISM scores (all 10 runs), human gatekeeper scores, gate decisions, human edits to AI scores, debate transcripts, post-launch actuals, cancellation reasons
- **Anti-sycophancy safeguards required**: Score distribution monitoring, devil's advocate agent, outcome-anchored calibration, blind re-scoring of historical projects
- **No competitor has this**: No NPD platform currently implements a self-improving scoring data flywheel
- **Risk warning**: Hallucination, bias amplification, and accountability gaps are serious risks; gate decisions must remain human-controlled

## Details

### The Flywheel Loop

```
Score Project (AI-PRISM, 10-run method)
    |
    v
Gate Decision (Human: Go/Kill/Hold)
    |
    v
Project Execution (Stages progress)
    |
    v
Post-Launch Outcome (Revenue, cost, timeline vs. projected)
    |
    v
Labeled Training Data (PRISM score + decision + outcome)
    |
    v
Model Calibration (Refine Ps lookup, adjust scoring prompts)
    |
    v
Better Scoring (Next cycle)
```

### Data Signals to Capture

| Signal | Type | Value | When Available |
|--------|------|-------|----------------|
| AI-PRISM scores (all 10 runs, per factor) | Raw prediction | Baseline | Immediately |
| Human gatekeeper scores | Expert judgment | Calibration anchor | At gate review |
| Gate decision (Go/Kill/Hold) | Label | Decision outcome | At gate review |
| Human edits to AI scores | Implicit feedback | Correction signal | During review |
| Debate transcripts | Reasoning trace | Explainability + training | During scoring |
| Post-launch actual vs. projected | Ground truth | Ps calibration | 12-36 months later |
| Project cancellation reasons | Failure label | Negative training data | At cancellation |

### Ps Model Calibration Timeline

**Stage 1 -- Cold Start (Months 0-6)**: Start from the lookup table fitted to Cooper's published 2025 examples (Report 14). Score projects using the AI-PRISM 10-run method. Capture human corrections. No model updates yet -- accumulate data.

**Stage 2 -- Calibration (Months 6-18)**: With ~1,000-2,000 scored projects, begin analyzing: Do AI scores predict gate decisions? Where do AI and human scores diverge systematically? Update prompt templates based on systematic biases found. The Ps lookup table remains generic (fitted to Cooper's published examples).

**Stage 3 -- Outcome Feedback (Months 18-36)**: Early projects begin reaching post-launch review. Compare PRISM scores at Gate 3 to actual market outcomes. Begin empirical Ps calibration -- the lookup table becomes organization-specific. How many outcomes that takes: with 60 resolved projects a fitted slope can land anywhere from 0.32 to 2.00 when the truth is 1.00 (report 32). This is where PrismOS's Phase 3 value realization feature (actual vs. projected revenue/cost/timeline) provides the ground truth.

**Stage 4 -- Continuous Learning (Month 36+)**: Sufficient data for statistical validation. The Ps model is now calibrated to the organization's specific context (industry, risk tolerance, market segment). New projects scored against organization-specific priors, not just Cooper's general conversion.

### Post-Launch Value Realization as Ground Truth

PrismOS Phase 3 already implements post-launch value realization tracking: review forms comparing projected vs. actual revenue, cost, and timeline, with variance cards and lessons learned. This data is the ultimate flywheel input:

- **Hit rate** (% of projects meeting their targets) calibrates aggregate Ps accuracy
- **Per-project variance** (actual/projected ratio) provides individual calibration data points
- **Portfolio-level average variances** reveal systematic scoring biases (e.g., consistently over-optimistic on market size)

### Connection to Portfolio Optimization

Report 21 documents Bayesian updating as a Tier 1 optimization approach:
- Model each project's probability of success as a Beta distribution
- Update at each gate review with pass/fail outcomes: `Beta(alpha + k, beta + n - k)`
- Recompute ECV using the posterior mean as updated Ps
- Re-run portfolio optimization with updated project values

The data flywheel feeds this Bayesian updating loop: as more gate outcomes accumulate, the Beta distributions narrow, ECV estimates become more precise, and portfolio optimization becomes more reliable.

### Anti-Sycophancy Safeguards

The OpenAI GPT-4o sycophancy incident (April 2025) demonstrated that optimizing for user satisfaction can produce a system that confirms biases rather than challenging them. Required safeguards:

1. **Track score distribution over time** -- if scores drift upward, the system may be adapting to user preferences rather than project quality
2. **Maintain devil's advocate agent** -- one agent in the scoring panel is prompted to challenge optimistic assessments
3. **Anchor to outcomes** -- calibrate against post-launch data, not user satisfaction with scores
4. **Blind comparison** -- periodically re-score historical projects without revealing prior scores to detect drift
5. **Include Kill/Hold outcomes** -- survivorship bias in training data (only tracking Go decisions) would corrupt the flywheel

### Implementation Phases in PrismOS

| Phase | Scope | Timeline |
|-------|-------|----------|
| Phase 5a | Decision logging: capture all gate decisions, scores, and human edits in structured format | Months 1-3 |
| Phase 5b | Multi-agent scoring with structured deliberation; debate transcripts as explainability artifacts | Months 3-6 |
| Phase 5d | Outcome tracking integration; Ps calibration pipeline; score drift monitoring dashboard | Months 9-12 |
| Phase 6 | Organization-specific Ps model; continuous learning; portfolio-level agents | Month 12+ |

## PrismOS Implementation Status

| Feature | Status | Phase |
|---------|--------|-------|
| AI-PRISM 10-run scoring | Shipped | Phase 2 |
| Post-launch value realization tracking | Shipped | Phase 3 |
| Decision logging (gate decisions + scores) | Started 2026-12-15: each gate decision's snapshot keeps the criterion scores, their wording version, the Ps model and when the probabilities were entered; outcomes come from Final post-launch reviews. Since 2026-12-26 Portfolio counts, for each stage, the projects that got through, stopped or are still in it, beside the range their estimates allow: counts, not a calibration. No calibration screen until enough projects resolve | Phase 5a |
| Human edit capture (implicit feedback) | Not started | Phase 5a |
| Debate transcripts | Not started | Phase 5b |
| Ps calibration pipeline | Not started | Phase 5d |
| Score drift monitoring dashboard | Not started | Phase 5d |
| Organization-specific Ps model | Not started | Phase 6 |

## Sources

- Report 26 -- LLM Agents for NPD Workflows: Section 8 "Data Flywheel Architecture" -- primary source for flywheel design, stages, signals, and anti-sycophancy safeguards
- Report 05 -- AI in NPD: AI-PRISM 10-run reliability method that generates the raw prediction data
- Report 21 -- Portfolio Optimization Algorithms: Section 6 "Bayesian Approaches" -- Beta-Bernoulli updating for gate probabilities
- Report 14 -- Ps Reconstruction: Cooper's published score-to-Ps examples behind the lookup table that seeds the cold start
- Report 19 -- Cooper Publications 2024-2026: confirms Ps algorithm remains undisclosed; flywheel is the path to organization-specific calibration
- Report 32 -- Builder Packet v2.2: how many resolved projects a calibration claim needs, and Cooper's one outcome back-test of his PRISM-era scoring
