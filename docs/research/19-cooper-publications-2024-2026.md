# Cooper Publications & PRISM Updates: 2024-2026

> **Source Agent**: research-cooper-2024-2026 | **Date**: 2026-04-10 | **Status**: Complete

---

## Executive Summary

Robert G. Cooper has been extraordinarily prolific in 2024-2026, publishing at least **14 papers** across IEEE Engineering Management Review, Research-Technology Management, Industrial Marketing Management, and PDMA kHUB. The dominant theme is **AI integration into NPD**, culminating in the AI-PRISM validation studies and the visionary "Stage-Gate Agentic" concept.

**Critical finding for PrismOS**: The PRISM scoring model (7 criteria, 20 sub-factors, published weights) remains unchanged across all 2024-2026 publications. The Ps conversion algorithm remains undisclosed. No updates to PRISM weights, sub-criteria definitions, or calibration data beyond what was documented in report 01 and report 14. The ECV formulas are also unchanged.

**New frameworks**: Cooper introduced the Value-Based Scorecard (VBS), Eco-Stage-Gate, and the RAPID process for AI deployment. The "Stage-Gate Agentic" vision paper signals where Cooper sees the future — autonomous AI agents executing Stage-Gate activities with human oversight at gates.

---

## Complete Publication Inventory (2024-2026)

### 2026 Publications

| # | Title | Venue | Date | Key Topic |
|-|-|-|-|-|
| 1 | "Moneyball for New Product Development" | PDMA kHUB / IEEE EMR (accepted) | Feb 2026 | AI-PRISM as Moneyball for NPD; Source Quality Rating Framework |
| 2 | "Stage-Gate Agentic: The Coming Revolution in the New Product Process" | PDMA kHUB | 2026 | Autonomous AI agents in Stage-Gate |
| 3 | "Predicting New Product Success with AI" | Stage-Gate International | Mar 2026 | AI-PRISM overview (likely SGI whitepaper version) |
| 4 | "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success" | IEEE Engineering Management Review | Mar 2026 | AI adoption framework |

### 2025 Publications

| # | Title | Venue | Date | Key Topic |
|-|-|-|-|-|
| 5 | "From Intuition to Insight: Leveraging AI to Forecast New Product Success" | IEEE EMR (Early Access) | Apr 2025 | AI-PRISM validation (R² = 96.8% cross-model) |
| 6 | "A New AI Model Shows Promise in Predicting New Product Success" | Research-Technology Management, 68 | Jul-Aug 2025 | PRISM/AI-PRISM peer-reviewed validation |
| 7 | "Eco-Stage-Gate: Building Sustainability Into Product Innovation" | IEEE EMR | Oct 2025 | Sustainability-integrated Stage-Gate; VBS scorecard |
| 8 | "Agile Innovation in a Manufacturing Company: How Tetra Pak Evolved Its PDP" | RTM, 68(4), 42-51 | 2025 | Agile-Stage-Gate-SAFe hybrid case study |
| 9 | "The NPD Game Is Won or Lost in the First Five Plays: How AI Can Help" | IEEE EMR | 2025 | AI in fuzzy front end; 22% FFE adoption rate |
| 10 | "The Stage-Gate Model: An Overview" | Stage-Gate International | Dec 2025 | Updated Stage-Gate overview |
| 11 | "SMEs' Use of AI for New Product Development" | IEEE EMR / Industrial Marketing Mgmt | 2025 | SME AI adoption rates (4% per application) |

### 2024 Publications

| # | Title | Venue | Date | Key Topic |
|-|-|-|-|-|
| 12 | "AI and New Product Development" | RTM, 67(1), 70-75 | Jan 2024 | AI-NPD positioning map; facilitator vs. originator |
| 13 | "The AI Transformation of Product Innovation" | Industrial Marketing Mgmt, 119, 62-74 | May 2024 | AI impact on NPD; 13-15 year adoption window |
| 14 | "Stage-Gate Is Not Waterfall... Find Out Why and How" | IEEE EMR | 2024 | Dispelling Stage-Gate misconceptions |
| 15 | "Overcoming Roadblocks to AI Adoption in Innovation" | RTM, 67(5) | Sep 2024 | Seven barriers to AI adoption in NPD |
| 16 | "The Adoption and Performance Impact of AI in NPD: A Management Report" | PDMA kHUB | Aug 2024 | 6% adoption, 35% KPI improvement |
| 17 | "Adopting AI for NPD: The RAPID Process" | PDMA kHUB / RTM | Aug 2024 | Gated process for AI technology deployment |
| 18 | "Breaking Barriers: Understanding Roadblocks to AI Adoption in NPD" | SGI / RTM | May-Jun 2024 | AI adoption barriers analysis |
| 19 | "How to Build AI into your Innovation Process" | Stage-Gate International | May 2024 | Practical AI integration guide |
| 20 | "A Gated Framework for AI Technology Acquisition and Deployment (TA&D)" | Stage-Gate International | Feb 2024 | RAPID precursor / companion piece |

### 2023 (Latest Pre-Period Reference)

| # | Title | Venue | Date | Key Topic |
|-|-|-|-|-|
| -- | "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists" | IEEE EMR | Apr 2023 | Most recent detailed ECV treatment |
| -- | "Dynamic Portfolio Management for New Product Development" | RTM, 66(3) | 2023 | VBS scorecard introduction; PI methodology |
| -- | "Value-Based Strategy-Reward-Win Portfolio Management for New Products" | IEEE EMR | 2023 | 10-item VBS scorecard |

---

## Key Findings Relevant to PrismOS

### 1. PRISM Scoring Model: No Changes

**The PRISM model is stable.** Across all 2024-2026 publications:
- 7 criteria, 20 sub-factors — unchanged
- Criterion weights (summing to 10.0) — unchanged
- Sub-factor weights (summing to 10 within each criterion) — unchanged
- Scoring range (0-10 per factor) — unchanged
- The RTM Jul-Aug 2025 paper remains the authoritative peer-reviewed source

**No new calibration data points** have been published beyond the 16 points documented in report 14 (`docs/research/14-ps-reconstruction.md`).

### 2. Ps Algorithm: Still Undisclosed

Cooper's Ps conversion algorithm remains unpublished across all reviewed sources. The PDMA kHUB article states that "Perplexity created an algorithm for PRISM that calculates a probability of success from the scores" but the algorithm itself is not disclosed in any 2024-2026 publication. PrismOS's lookup-table approximation from the 16 published calibration points remains the best available approach.

### 3. AI-PRISM Validation Results (New Data)

The IEEE EMR Early Access paper (Apr 2025) provides the most rigorous validation data:

- **13 real projects** evaluated across **10 runs each** using Perplexity Pro
- **Cross-model validation**: Perplexity Pro vs. DeepSeek yielded R² = 96.8%
- AI standard deviations were **less than half** those of human evaluators (teams of 6-9 managers)
- AI-PRISM positioned as "additional evaluator" — not autonomous decision-maker
- **Source Quality Rating Framework** introduced to weight information by credibility

### 4. ECV Formula: No Changes

The ECV formulas remain as documented. The most recent detailed treatment is the April 2023 IEEE EMR paper. No modifications to gate-specific formulas or probability decomposition (Ps = Pc x Pt) have been published.

The "Moneyball" 2026 paper shows a simplified ECV: `ECV = Ps x PV - (D + C)`, which matches the Gate 5 simplified formula already in PrismOS.

### 5. New Framework: Eco-Stage-Gate (2025)

Cooper's Eco-Stage-Gate adds sustainability as a first-class concern:
- ESG screening criteria at every gate
- Product lifecycle analysis (LCA) integrated into business cases
- **10-item Value-Based Scorecard (VBS)** with three dimensions: Strategy, Reward, Win
- Sustainability/carbon footprint and customer experience as explicit selection factors

The VBS is a portfolio-level prioritization tool (complementary to PRISM, not a replacement):

| Dimension | Focus |
|-|-|
| **Strategic & Mission** | Strategic alignment, ESG policy fit |
| **Reward** | Financial return, market opportunity |
| **Likelihood of Winning** | Competitive advantage, feasibility |

### 6. New Framework: Stage-Gate Agentic (2026)

Cooper's most forward-looking paper envisions autonomous AI agents performing Stage-Gate activities:
- AI agents can build business cases, design products, run simulations, and plan launches
- Gates remain human-controlled decision points
- Companies like Siemens, Dassault, GE, Autodesk building integrated agentic platforms
- Design → simulation → optimization → prototype → testing as continuous integrated loop

### 7. New Framework: RAPID Process (2024)

A gated process model for deploying AI technology within NPD organizations:
- Stage-gated approach to AI adoption itself
- Addresses high failure rate of AI initiatives
- Emphasizes user needs, front-end homework, and iterative testing

### 8. AI Adoption Statistics (Baseline for PrismOS Positioning)

| Metric | Value | Source |
|-|-|-|
| Overall AI adoption in NPD (global) | 24% | Cooper, RTM Sep 2024 |
| US firms using AI in NPD | 18% | Cooper, PDMA kHUB Aug 2024 |
| German firms using AI in NPD | 31% | Cooper, PDMA kHUB Aug 2024 |
| AI adoption in fuzzy front end | 22% | Cooper, IEEE EMR 2025 |
| SME adoption per AI application | 4% or less | Cooper, IEEE EMR 2025 |
| Firms using AI for go/no-go decisions | **0%** | Cooper, PDMA kHUB Aug 2024 |
| KPI improvement from AI adoption (large firms) | 35% | Cooper, PDMA kHUB Aug 2024 |
| KPI improvement from AI adoption (SMEs) | 27% | Cooper, IEEE EMR 2025 |
| Business value as driver of adoption | ~50% of variability | Cooper, PDMA kHUB Aug 2024 |

---

## Co-Author Activity

### Scott Edgett
- **No new publications found** from 2024-2026 in NPD/portfolio management academic literature
- Continues as CEO of Stage-Gate International
- Published 70+ academic articles historically, but no recent entries in searched databases
- Most recent significant co-authored work with Cooper appears to be pre-2024

### Elko Kleinschmidt
- **No new publications found** from 2024-2026
- Most recent visible work is from earlier periods
- The Cooper-Edgett-Kleinschmidt trio's foundational portfolio management work remains the reference standard but has not been updated

### Tammy McCausland
- Co-authored "AI and New Product Development" with Cooper (RTM, Jan 2024)
- Active collaborator on AI-NPD research

### Tetra Pak Co-Authors
- J. Ingby, C. Kallrot, P. Mott, T. Vedsmand co-authored the Agile-Stage-Gate case study (RTM, 2025)

---

## PDMA / JPIM Activity

### Journal of Product Innovation Management (JPIM) 2024-2025

- **"Fueling Innovation Management Research: Future Directions and Five Forward-Looking Paths"** — JPIM, 41(5), 893-948 (2024). Comprehensive review of emerging research directions including liquid innovation and AI-enabled decision-making. Not Cooper-authored but relevant to the field.
- **Special Issue on literature reviews and meta-analyses** scheduled for Vol 42, Issue 1 (2025)
- No JPIM articles specifically on PRISM scoring, ECV validation, or Cooper's NPD portfolio models found in 2024-2026

### PDMA kHUB
Cooper has been prolific on PDMA's kHUB platform, publishing at least 5 articles in 2024-2026:
- AI-PRISM: A New Lens for Predicting New Product Success (Feb 2025)
- The Adoption and Performance Impact of AI in NPD (Aug 2024)
- Adopting AI for NPD: The RAPID Process (Aug 2024)
- Selecting the Right AI Solutions for NPD (2024)
- Stage-Gate Agentic (2026)

---

## Stage-Gate International Activity

### Commercial Offerings (as of April 2026)
- **Webinar**: "Winning at New Products with AI" — 90-min private session with Cooper ($TBD)
- **Workshop**: "AI Roadmap Workshop Series" — four 2-hour sessions with SGI Managing Partners
- **No commercial AI-PRISM software tool announced** as of this research date

### Publications
- Multiple whitepapers on AI in NPD (May 2024)
- Updated Stage-Gate Model overview (Dec 2025)
- "Predicting New Product Success with AI" (Mar 2026)

---

## Specific Recommendations for PrismOS

### No Action Required (Stable)

1. **PRISM weights**: No changes. The 7-criterion, 20-sub-factor model with published weights remains current.
2. **Ps calibration**: No new data points. The 16-point lookup table in `DEFAULT_PS_MODEL` remains the best approximation.
3. **ECV formulas**: No changes to gate-specific formulas or probability decomposition.
4. **Ps disclaimer**: Continue displaying. Cooper still has not disclosed the algorithm.

### Recommended Enhancements (New)

5. **Value-Based Scorecard (VBS)**: Consider implementing the 10-item S-R-W scorecard as an alternative/complementary portfolio prioritization view. This is distinct from PRISM (project-level Ps prediction) and serves portfolio-level ranking. Cite: Cooper, IEEE EMR 2023; Eco-Stage-Gate 2025.

6. **Eco-Stage-Gate checklist**: Add optional ESG/sustainability gate criteria. Cooper's Eco-Stage-Gate adds environmental screening at every gate. This could be a gate health dashboard extension.

7. **Source Quality Rating**: The "Moneyball" paper introduces a framework for weighting information sources by credibility. Consider adding a data-quality indicator alongside PRISM scores.

8. **AI-PRISM prompt refinements**: Cooper's iterative prompt engineering findings (addressing AI "laziness" and ensuring supplementary research) should inform updates to PrismOS's AI-PRISM Prompt Generator.

9. **Agentic architecture readiness**: The "Stage-Gate Agentic" vision suggests designing PrismOS's API and data model to accommodate future agentic AI workflows where AI agents feed data into PRISM/ECV calculations automatically.

10. **Adoption statistics in documentation**: Include Cooper's AI adoption stats (0% for go/no-go decisions, 35% KPI improvement) in PrismOS marketing materials to position the platform.

### Monitor

11. **Commercial AI-PRISM tool**: Cooper states AI-PRISM is "ready to go public." If Stage-Gate International launches a commercial tool, PrismOS should monitor for any newly disclosed algorithm details.

12. **Ps algorithm disclosure**: Any future Cooper publication revealing the exact Ps conversion algorithm would require updating `DEFAULT_PS_MODEL` and potentially the entire Ps calculation pipeline.

---

## Research Gaps & Limitations

### What We Could Not Find

1. **The Ps algorithm**: Still undisclosed. This is the single most important missing piece for PrismOS.

2. **Additional calibration data**: No new validation data points beyond the 16 published in Cooper's 2025 papers. More data points would improve the lookup table accuracy.

3. **Full text of several papers**: Academia.edu (403), ResearchGate (403), and IEEE Xplore (418) blocked automated access. Papers were characterized through search snippets, abstracts, and secondary sources. The following papers may contain additional details:
   - "Moneyball for New Product Development" (Feb 2026) — full text not accessed
   - "Stage-Gate Agentic" (2026) — full text not accessed
   - "Driving Business Value" (Mar 2026) — minimal details found

4. **Edgett and Kleinschmidt publications**: No recent (2024-2026) publications found from Cooper's principal co-authors. They may have unpublished work or work behind paywalls not indexed by the searched sources.

5. **Independent PRISM validation studies**: No third-party empirical validation of the PRISM model was found. All validation data comes from Cooper's own research.

6. **JPIM scoring model papers**: No JPIM articles specifically on NPD scoring models or PRISM validation found in 2024-2026. The journal's focus has shifted toward AI-enabled innovation and organizational topics.

7. **Conference presentations**: Stage-Gate International conference/workshop materials are not publicly accessible.

### Paywalled Sources (Known to Exist but Not Fully Accessed)

| Paper | Source | Access Barrier |
|-|-|-|
| "From Intuition to Insight" (2025) | IEEE Xplore | Subscription |
| "Eco-Stage-Gate" (2025) | IEEE Xplore | Subscription |
| "Stage-Gate Is Not Waterfall" (2024) | IEEE Xplore | Subscription |
| "AI and NPD" (2024) | Taylor & Francis | Subscription |
| "AI Transformation of Product Innovation" (2024) | ScienceDirect | Subscription |
| "SMEs' Use of AI for NPD" (2025) | ScienceDirect/IEEE | Subscription |
| "Overcoming Roadblocks" (2024) | Taylor & Francis | Subscription |

---

## Source Files

Detailed individual source summaries saved to `docs/research/sources/`:

| File | Paper |
|-|-|
| `cooper-2026-moneyball-npd.md` | Moneyball for New Product Development |
| `cooper-2026-stage-gate-agentic.md` | Stage-Gate Agentic |
| `cooper-2025-from-intuition-to-insight.md` | From Intuition to Insight (IEEE) |
| `cooper-2025-rtm-prism-validation.md` | A New AI Model Shows Promise (RTM) |
| `cooper-2025-ecostage-gate.md` | Eco-Stage-Gate |
| `cooper-2025-agile-tetrapak.md` | Agile Innovation / Tetra Pak |
| `cooper-2025-npd-game-first-five-plays.md` | NPD Game Won or Lost in First Five Plays |
| `cooper-2025-smes-ai-npd.md` | SMEs' Use of AI for NPD |
| `cooper-2024-ai-npd-rtm.md` | AI and New Product Development (RTM) |
| `cooper-2024-ai-transformation-imm.md` | AI Transformation of Product Innovation |
| `cooper-2024-stage-gate-not-waterfall.md` | Stage-Gate Is Not Waterfall |
| `cooper-2024-overcoming-roadblocks-ai.md` | Overcoming Roadblocks to AI Adoption |
| `cooper-2024-ai-adoption-impact-npd.md` | Adoption and Performance Impact of AI in NPD |
| `cooper-2024-rapid-process.md` | RAPID Process for AI Deployment |
| `cooper-2023-ecv-high-uncertainty.md` | ECV Under High Uncertainty (2023 reference) |

---

## Citations

1. Cooper, R.G. (2026). "Moneyball for New Product Development." PDMA kHUB / IEEE Engineering Management Review.
2. Cooper, R.G. (2026). "Stage-Gate Agentic: The Coming Revolution in the New Product Process." PDMA kHUB.
3. Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE Engineering Management Review.
4. Cooper, R.G. (2025). "From Intuition to Insight: Leveraging AI to Forecast New Product Success." IEEE Engineering Management Review, Early Access, DOI: 10.1109/EMR.2025.355977.
5. Cooper, R.G. (2025). "A New AI Model Shows Promise in Predicting New Product Success." Research-Technology Management, 68.
6. Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation." IEEE Engineering Management Review.
7. Cooper, R.G., Ingby, J., Kallrot, C., Mott, P., & Vedsmand, T. (2025). "Agile Innovation in a Manufacturing Company: How Tetra Pak Evolved Its Product Development Process." Research-Technology Management, 68(4), 42-51. DOI: 10.1080/08956308.2025.2498587.
8. Cooper, R.G. (2025). "The NPD Game Is Won or Lost in the First Five Plays: How AI Can Help in Product Innovation." IEEE Engineering Management Review.
9. Cooper, R.G. (2025). "The Stage-Gate Model: An Overview." Stage-Gate International.
10. Cooper, R.G. (2025). "SMEs' Use of AI for New Product Development: Adoption Rates by Application and Readiness-to-Adopt." IEEE Engineering Management Review / Industrial Marketing Management. DOI: 10.1016/S0019-8501(25)00016-1.
11. Cooper, R.G. & McCausland, T. (2024). "AI and New Product Development." Research-Technology Management, 67(1), 70-75. DOI: 10.1080/08956308.2024.2280485.
12. Cooper, R.G. (2024). "The AI Transformation of Product Innovation." Industrial Marketing Management, 119, 62-74.
13. Cooper, R.G. (2024). "Stage-Gate Is Not Waterfall... Find Out Why and How." IEEE Engineering Management Review.
14. Cooper, R.G. (2024). "Overcoming Roadblocks to AI Adoption in Innovation." Research-Technology Management, 67(5). DOI: 10.1080/08956308.2024.2372746.
15. Cooper, R.G. (2024). "The Adoption and Performance Impact of AI in New Product Development: A Management Report." PDMA kHUB.
16. Cooper, R.G. (2024). "Adopting Artificial Intelligence for New Product Development: The RAPID Process." PDMA kHUB / Research-Technology Management.
17. Cooper, R.G. (2024). "Breaking Barriers: Understanding the Roadblocks to AI Adoption in NPD." Stage-Gate International / Research-Technology Management.
18. Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review. DOI: 10.1109/EMR.2023.3268148.
19. Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3).
20. Cooper, R.G. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for New Products." IEEE Engineering Management Review.
21. Spanjol, J. et al. (2024). "Fueling Innovation Management Research: Future Directions and Five Forward-Looking Paths." Journal of Product Innovation Management, 41(5), 893-948.

---

## Corrections (2026-12-09)

This report covered sources up to 10 April 2026. Later sources and a re-check of the earlier ones change the points below. [Report 30](30-cooper-ai-era-2024-2026.md) has the sources and the details.

- **New Ps data points exist.** Cooper's 2026 AI-PRISM examples convert a score of 71.26 to Ps 80.3% (May 2026) and 74.88 to 86.7% (June 2026). That is 15-18 points above his 2025 conversion, which PrismOS's `DEFAULT_PS_MODEL` follows. The algorithm is still not published. See the [report 14 addendum](14-ps-reconstruction.md#addendum-2026-12-09-the-2025-line-and-the-2026-gap).
- **The PRISM weights now differ by project type.** Cooper's October 2026 CORE paper says the factors are "weighted (weights not shown; they differ by project type)". The criteria and the published weight set are unchanged.
- **AI reliability now comes from several models.** The CORE paper replaces repeated runs of one model with a comparison across models and averages the ones that agree.
- **The VBS weights are published.** The 2023 paper gives suggested weights and a cube-root total; see [vbs-scorecard.md](wiki/vbs-scorecard.md). Only the 12-item Eco-Stage-Gate version's weights are unpublished.
- **Free copies.** From Intuition to Insight, Eco-Stage-Gate, the 2024 RTM AI paper, the 2024 IMM paper, the SMEs paper, Overcoming Roadblocks and Driving Business Value all have free author PDFs on bobcooper.ca.
- **Dates and venues.** "Stage-Gate Agentic: The Coming Revolution" was posted on kHUB on 10 Dec 2025. "Stage-Gate Is Not Waterfall" is in the Product Development Institute library (28 Jun 2024), not IEEE EMR. "Moneyball for New Product Development" is not on Cooper's article list as of 9 Dec 2026, so its acceptance at IEEE EMR is unconfirmed.
- **DOIs.** From Intuition to Insight is 10.1109/EMR.2025.3559770. The SMEs paper is "The Adoption and Impact of AI by SMEs for New Product Development", IEEE EMR, doi 10.1109/EMR.2024.3478479. Eco-Stage-Gate is IEEE EMR 53(5), October 2025, doi 10.1109/EMR.2024.3493492. The VBS paper is Cooper and Sommer, IEEE EMR 51(1), March 2023, doi 10.1109/EMR.2023.3260319.
- **Adoption figures.** The 2026 estimates are about 39% of businesses using AI for at least one NPD application, at about 14% average usage per application (PDMA keynote write-up, Nov 2026).

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM model confirmed stable across all 2024-2026 publications; no weight or sub-criteria changes (true to April 2026; see Corrections)
- [Ps Reconstruction](14-ps-reconstruction.md) — no new calibration data; Ps algorithm remains undisclosed (true to April 2026; see Corrections)
- [AI in NPD](05-ai-in-npd.md) — RAPID process, AI-PRISM validation, and AI adoption statistics documented here extend that report
- [Stage-Gate Process](03-stage-gate-process.md) — 5th Generation Stage-Gate, Eco-Stage-Gate, and Stage-Gate Agentic updates
- [ECV Financial Models](02-ecv-financial-models.md) — ECV formulas confirmed unchanged; simplified ECV in "Moneyball" paper
- [Portfolio Management](04-portfolio-management.md) — VBS (Value-Based Scorecard) and IRI 2020 portfolio benchmarks
- [Framework Gap Analysis](12-framework-gap-analysis.md) — Eco-Stage-Gate and VBS are new frameworks not yet in PrismOS
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — Cooper's PDMA kHUB articles extend PDMA Handbook content
- [NPD Success Factors](08-npd-success-factors.md) — success factor findings confirmed stable in recent publications
- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — Eco-Stage-Gate aligns with ISO 56000:2025 sustainability concepts
- [Cooper in the AI Era, 2024-2026](30-cooper-ai-era-2024-2026.md) — 36 later or missed sources, CORE, the 2026 Ps examples and these corrections

> Cross-reference (2026-12-12): this report flagged the VBS. PrismOS now implements the Value-Based Scorecard as published in Cooper & Sommer (2023), Table 2: 2/2/6 items, the printed weights and 10 × ∛(S × R × W) (S-09, `modules/strategy/model/vbs.ts`). See [the VBS wiki page](wiki/vbs-scorecard.md).
