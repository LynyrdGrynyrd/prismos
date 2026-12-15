# Cooper Probability & Equation Registry — for PrismOS

Extraction lane, 2026-12-14. Corpus: the owner's Cooper article collection (not in this repository) — 116 distinct PDFs in 8 category folders (manifest.csv, 119 verified URL rows; duplicates are the same file linked from multiple categories). **No GitHub repo was edited.**

## How this registry was built

- All 116 PDFs were text-extracted (pdftotext -layout) and grepped for: probability, ECV, scorecard, scoring, Delphi, Productivity Index, NPVI, FPOM/fuzzy, plus every explicit equation/table in the named target papers.
- **Key tables are images in the PDFs and are invisible to pdftotext.** ECV 2023 Tables 1 & 2 (journal p.83, PDF p.10) and Appendix B (journal p.86), SPARK Table 1 (journal p.48) and the VBS tables were read from rendered page images (pdftoppm). The Dell blind-verification lane was cancelled at the owner's direction; the verified source for Tables 1 & 2 is the parent agent's vision transcription, internally checked: **Table 2's printed equation 9.0 × Mean Score + 5.5 reproduces all four printed anchors exactly (mean 1 → 14.5%, 4 → 41.5%, 7 → 68.5%, 10 → 95.5%)**, and Table 1's extremes match the body text ('almost 90%' / 'close to zero').
- Evidence types: `Cooper-explicit equation` / `Cooper-table` / `Cooper-method` / `scorecard-weighted-sum` / `NOT-DISCLOSED`. A NOT-DISCLOSED row means the corpus states the concept exists but publishes no calculation — see RESIDUE.md.
- Scope: **every variable in every PrismOS equation** is covered — how it is calculated, its inputs and how each input is obtained, units/range, assessment timing, and a worked numeric check where Cooper gives one.

## Headline findings

1. **Pt has the corpus's only probability equation:** Pt (%) = 9.0 × Mean Score + 5.5 over 4 factors scored 1–10 (ECV 2023, Table 2).
2. **Pc is a 3×3 lookup table, not an equation** (ECV 2023, Table 1): 88.5 / 61.6 / 27.0 (high leverage), 71.7 / 36.9 / 10.7 (moderate), 47.8 / 16.8 / 3.1 (low) for Energizer / Somewhat / Me-Too. No interpolation rule is published.
3. **Pd is backed out, not scored:** Pd = Pt / Pv (Robo-Picker: 0.50 / 0.80 = 62.5%). **Pv and Pf have no published calculation at all** — Delphi/team estimate only.
4. **PRISM's score → Ps algorithm is NOT disclosed** in either PRISM paper. Both say Perplexity 'created an algorithm'; neither prints it.
5. **S is discounted at the risk-free rate** (Robo-Picker: 5-year DCF, risk-free; illustration rate 10%). Cooper explicitly rejects risk-adjusted discounting. Probabilities carry the risk.
6. **FPOM and Monte Carlo are not Cooper methods in this corpus:** FPOM appears nowhere (Collan et al. 2009, via PrismOS's own docs); Monte Carlo is discussed only to be criticised. Both are labelled NOT-DISCLOSED / not-Cooper in the registry.
7. **Two arithmetic/print discrepancies in ECV 2023 itself:** Table 1's 'average probability 54.8%' ≠ the 9-cell mean (40.5%), and the stated Gate-5 ECV $6.1M ≠ $5.9M from its own stated inputs. Both flagged, neither silently corrected.

## Variable quick reference

| Symbol | What it is | How Cooper obtains it | Units / range | Assessed when |
|---|---|---|---|---|
| S / PV | Payoff if successful | PV of post-launch earnings, DCF (worked case: 5 years) at the **risk-free** rate | currency (PV at gate date) | Each gate, from the business case |
| C | Commercialization (Stage 5) cost | Business-case estimate; go-forward only (prod. facilities/equipment + launch marketing). *Agile paper: C = total project cost — different scope* | currency | Each gate |
| V | Validation/Testing (Stage 4) cost | Business-case estimate; go-forward only | currency | Each gate |
| D | Development (Stage 3) cost | Business-case estimate; go-forward only | currency | Each gate |
| F | Feasibility (Stage 2) cost | Business-case estimate; go-forward only | currency | Gate 2 only |
| Pc | P(commercial success \| technical success) | Table 1 lookup (Product Advantage × Leverage/Newness, anchors 0/5/10) **or** Modified Delphi | 0–1 (table cells 3.1%–88.5%) | Beginning of Development (Gate 3) for the table; re-estimated at later gates |
| Pt | P(technical success, development + validation combined) | Pt (%) = 9.0 × mean of 4 factor scores (1–10) + 5.5, **or** Modified Delphi | 0–1 (equation range 14.5%–95.5%) | Beginning of Development (Gate 3) for the table |
| Pd | P(development success) | Derived: Pd = Pt / Pv (only derivation in corpus) | 0–1 | Gate 3 |
| Pv | P(validation success \| development success) | **No published calculation** — Modified Delphi / team estimate | 0–1 | Gate 3 (and re-estimated at Gate 4) |
| Pf | P(feasibility result positive) | **No published calculation** — defined only, used in Gate-2 ECV | 0–1 | Gate 2 |
| Ps | P(overall success) | Chain: Ps = Pc × Pv × Pd = Pc × Pt. *PRISM papers also use a separate PRISM-estimated Ps — not the same number, do not merge* | 0–1 | Each gate |
| ECV | Expected Commercial Value | Gate-specific decision-tree formulas (G2–G5); none at Gate 1 | currency | Gates 2–5 |
| PI | Productivity Index | PI = NPV / resources remaining, or (Agile) ECV / work or investment yet to be made | currency or value per person-day | Portfolio reviews / gates, tracked over time |
| resourcesRemaining | PI denominator | Remaining person-days OR remaining dollars to complete; sunk costs excluded | person-days or currency | At evaluation date |
| RM-Factor | Risk-Mitigating Factor (Agile) | (1/N) × [(P − 1) / (P^(1/N) − 1)] | 0–1 (0.66–0.88 for typical P, N) | Per Agile project evaluation |
| N | Iterations/sprints | Planned sprint count; equal cost C/N and equal probability P^(1/N) per iteration | positive integer | Project plan |
| NPVI | New Product Vitality Index | Annual sales from products launched in last 3 (or 5) years ÷ annual sales revenue | % (typical 25–32%) | Annual / portfolio level |
| ROV, E(A+), FPOM success factor | Fuzzy Pay-Off outputs | **Not Cooper** — Collan et al. (2009) triangular fuzzy NPV method, via PrismOS docs | currency / 0–1 possibilistic | Per project, if FPOM used |

## Full registry (mirror of REGISTRY.csv)

### 1. Expected value (general, two outcomes) — `EV`

- **Formula / method:** EV = P1 x R1 + P2 x R2
- **Variables / inputs:** P1,P2 = probabilities of outcomes 1,2; R1,R2 = consequences/results of each outcome
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article p.3 · PDF p.2
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'the expected value of the Go decision here is simply: EV = P1 x R1 + P2 x R2'
- **Notes / discrepancies:** Foundation definition for all ECV formulas.

### 2. ECV, single-stage / one-iteration — `ECV`

- **Formula / method:** ECV = R x P - C
- **Variables / inputs:** R = reward/payoff (usually PV of future earnings); C = cost of undertaking project (development + commercialization); P = probability of success
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.3-4 · PDF p.3
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'ECV = R x P - C ... Note that the traditional NPV would be: NPV = R - C'
- **Notes / discrepancies:** Failure outcome consequence is zero other than loss of C.

### 3. ECV, Gate 5 (launch decision) — `ECV_G5`

- **Formula / method:** ECV = S * Pc - C
- **Variables / inputs:** S = payoff if successful (usually PV of future income stream); Pc = probability of commercial success given technical success; C = cost of Stage 5, Commercialization
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.85-86 (Appendix B) · PDF pp.12-13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B, Gate 5: 'ECV = S * Pc - C' (read from rendered Appendix B page image, journal p.86)
- **Notes / discrepancies:** Only launch cost remains at Gate 5. Verified from page image, not only pdftotext.

### 4. ECV, Gate 4 (validation decision) — `ECV_G4`

- **Formula / method:** ECV = S * Pc * Pv - C * Pv - V
- **Variables / inputs:** Pv = probability Validation/Testing succeeds given successful Development; V = cost of Stage 4, Validation and Testing; S,Pc,C as above
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B, Gate 4: 'ECV = S * Pc * Pv - C * Pv - V' (rendered page image, journal p.86)
- **Notes / discrepancies:** Verified from page image.

### 5. ECV, Gate 3 (development decision) — `ECV_G3`

- **Formula / method:** ECV = S * Ps - C * Pt - V * Pd - D
- **Variables / inputs:** Ps = overall probability of success; Pt = probability of technical success overall; Pd = probability Development (Stage 3) succeeds; D = cost of Stage 3, Development; V,C,S as above
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) and worked example journal pp.79-80 · PDF pp.6-7 and p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'ECV = S x Ps - C x Pt - V x Pd - D; ECV = 8000 x 0.30 - 500 x 0.50 - 700 x 0.625 - 600' = $1.113M (Robo-Picker)
- **Notes / discrepancies:** Canonical worked example: S=$8M, Ps=0.30, Pt=0.50, Pd=0.625, C=$500K, V=$700K, D=$600K -> ECV $1,112.5K (paper rounds to $1.113M).

### 6. ECV, Gate 2 (feasibility decision) — `ECV_G2`

- **Formula / method:** ECV = S * Ps - C * Pt * Pf - V * Pd * Pf - D * Pf - F (AS PRINTED in Appendix B)
- **Variables / inputs:** Pf = probability Feasibility results will be positive; F = cost of Stage 2, Feasibility; other symbols as above
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B, Gate 2 as rendered: 'ECV = S*Ps - C*Pt*Pf - V*Pd*Pf - D*Pf - F' — evidence is the full-page 300-dpi render of journal p.86. (The earlier crop file `crop-gate2-equation-p86.png` starts below the equation line and does not show the S·Ps term; it is not evidence for this reading.)
- **Notes / discrepancies:** DISCREPANCY / RESIDUE: as printed, the S*Ps term carries NO Pf factor, while every cost term does. Logically Pf x ECV_G3 would put Pf on the S term too (S*Ps*Pf). Suspected typesetting omission in the paper; do NOT silently 'fix' - see RESIDUE.md.

### 7. ECV, Gate 1 (idea screen) — `ECV_G1`

- **Formula / method:** NO FORMULA - 'Too early to use financial analysis. Instead, use a scorecard'
- **Variables / inputs:** n/a
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** Cooper-method
- **Evidence:** Appendix B, Gate 1: 'Too early to use financial analysis. Instead, use a scorecard, a simplified version of the VBS presented by Cooper and Sommer [2023a].'
- **Notes / discrepancies:** Explicit absence of a Gate-1 ECV formula in Cooper.

### 8. Overall probability of success (chain rule) — `Ps`

- **Formula / method:** Ps = Pc * Pv * Pd = Pc * Pt
- **Variables / inputs:** Pc = P(commercial success | technical success); Pv = P(validation success | development success); Pd = P(development success); Pt = P(technical success) = Pv * Pd
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'Ps = probability of success of the project, overall, a chain of probabilities = Pc * Pv * Pd = Pc * Pt'
- **Notes / discrepancies:** Conditional chain: each probability is conditional on the preceding stages succeeding.

### 9. Probability of technical success (Table 2 equation) — `Pt`

- **Formula / method:** Pt (%) = 9.0 x Mean Score + 5.5
- **Variables / inputs:** Mean Score = mean of the four factor scores, each scored 1-10: (1) Technical Gap, (2) Project Complexity, (3) Technology Skill Base, (4) Availability of People & Facilities. Assessed at beginning of Development. Pt includes BOTH development and validation success.
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.83, Table 2 · PDF p.10
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Table 2 footnote (page image): '* Equation is: Tech Success Probability = 9.0 x Mean Score + 5.5'; anchor row: score 1 -> 14.5%, 4 -> 41.5%, 7 -> 68.5%, 10 -> 95.5% (all satisfy the equation exactly)
- **Notes / discrepancies:** CONFIRMED from rendered page image (ecv2023-tables-p10.png), not pdftotext - the table is an image in the PDF. DISCREPANCIES: (a) Table 2's instruction box says 'take the Mean Score across the 5 factors' but the table lists FOUR factors and the body text says 'the mean 1-10 score across all four'; (b) body text says factors are 'scored 1-10 in Table 2' - anchors printed only at 1, 4, 7, 10.

### 10. Probability of commercial success (Table 1, two-factor matrix) — `Pc`

- **Formula / method:** Pc = Table 1 lookup: rows = Resource Leverage & Newness to Firm (High=10 / Moderate=5 / Low=0), columns = Product Advantage (Customer Energizer=10 / Somewhat Superior=5 / 'Me Too'=0). NO closed-form equation is printed.
- **Variables / inputs:** Product Advantage score (0, 5 or 10 anchor); Resource Leverage & Newness score (0, 5 or 10 anchor). Assessed at beginning of Development. Pc is conditional on technical success.
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.83, Table 1 · PDF p.10
- **Evidence type:** Cooper-table
- **Evidence:** Table 1 cells (page image), rows High/Moderate/Low leverage x cols Me-Too/Somewhat/Energizer: 27.0% / 61.6% / 88.5%; 10.7% / 36.9% / 71.7%; 3.1% / 16.8% / 47.8%
- **Notes / discrepancies:** CONFIRMED from rendered page image. DISCREPANCIES: (a) The 54.8% note is not the mean of the nine cells (40.5%). Table 1's cells are additive on a probit (or t(186)) scale to within rounding (max deviation 0.051 pp), and 54.8% equals the t(186) CDF at the NewProd model constant ratio 0.33/2.73 (54.80%). Inference (labelled as such): 54.8% is probably a model output — the converted constant — not an observed base rate. Do not cite it as a base rate, and do not encode it as the cell mean. (b) No interpolation rule for scores between anchors (e.g. 7) is given - any interpolation in code is PrismOS-derived, not Cooper. (c) Body text (journal p.82) says high-on-both gives 'almost 90%' and low-on-both 'close to zero', consistent with 88.5% / 3.1%.

### 11. Probability estimation, Modified Delphi (technical and commercial) — `Pt / Pc (Delphi)`

- **Formula / method:** Method, no equation: small expert group discusses technical risks and possible solutions (~1 hour); each member privately writes best probability estimate on a post-it; estimates posted; if estimates diverge, reasons are discussed and another vote is taken (no more than three votes to consensus); the average estimate is used as the success probability.
- **Variables / inputs:** Group = project technical people + invited subject-matter experts, facilitated
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.81-82, sec. 5.1 · PDF pp.8-9 (also Agile ECV article, 'Estimating Probabilities of Success')
- **Evidence type:** Cooper-method
- **Evidence:** 'each group member is asked to privately write down their best estimate of the probability of technical success on a post-it note... the average estimate is simply used as the success probability... no more than three votes are needed to reach consensus'
- **Notes / discrepancies:** Cooper: 'the modified Delphi method is likely the most universally applicable' (Agile ECV version). Also usable for Pc 'given technical success'. This is Cooper's prescribed fallback where no table applies.

### 12. Probability of development success, derived (Robo-Picker case) — `Pd`

- **Formula / method:** Pd = Pt / Pv  (worked case: 0.50 / 0.80 = 0.625 = 62.5%)
- **Variables / inputs:** Pt = 50% (combined development + validation); Pv = 80% (validation success given development success)
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.79-80 (case example) · PDF pp.6-7
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'Probability of Development Success (Stage 3 only) = 62.5% (a calculated number: 0.50/0.80)'
- **Notes / discrepancies:** This is the ONLY Pd derivation in the corpus: Pd is backed out of Pt and Pv, not scored independently. Overall case chain: 0.6 x 0.8 x 0.625 = 0.30 = Ps.

### 13. Probability of validation success — `Pv`

- **Formula / method:** NO standalone formula or table in the corpus. Defined only as a conditional probability; value obtained by Modified Delphi / team estimate (Robo-Picker case value: 80%).
- **Variables / inputs:** Pv = probability Validation and Testing (field trials) will be a success, given a successful Development stage
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (definition, Appendix B) and pp.79-80 (case value) · PDF pp.6-7, p.13
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** Appendix B: 'Pv = probability that Validation and Testing will be a success, given a successful Development stage'; case: 'Probability of Success of Validation (field trials) = 80%'
- **Notes / discrepancies:** See RESIDUE.md. Any Pv scoring rubric in PrismOS is PrismOS-derived, not Cooper-published.

### 14. Probability of feasibility success — `Pf`

- **Formula / method:** NO formula, table or scoring rubric in the corpus. Defined only as 'probability that Feasibility results will be positive'; used as a multiplier in the Gate-2 ECV.
- **Variables / inputs:** Pf as defined; F = cost of Stage 2, Feasibility
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** Appendix B, Gate 2: 'where Pf = probability that Feasibility results will be positive'
- **Notes / discrepancies:** See RESIDUE.md. No anchor values, no Delphi worked example, no table for Pf anywhere in the 116-paper corpus (grep-verified).

### 15. Probability-adjusted NPV (described and REJECTED by Cooper) — `pNPV`

- **Formula / method:** Probability-adjusted NPV = S x Pt x Pc - D - V - C
- **Variables / inputs:** S = payoff; Pt, Pc as above; D, V, C = development, validation, commercialization costs
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.80, sec. 4.1 · PDF pp.7-8
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'Probability-adjusted NPV = S x Pt x Pc - D - V - C. Such an approach amounts to making the NP process and decision a one-stage, one-gate process'
- **Notes / discrepancies:** Cooper presents this only to criticize it: it 'always underestimates the project's true economic value' (Robo-Picker: $600K vs ECV $1.113M). Register it as a Cooper-described, Cooper-rejected formula - do not implement as a Cooper recommendation.

### 16. ECV, simplified single-probability form (PRISM papers) — `ECV_simple`

- **Formula / method:** ECV = Ps x PV - (D + C)
- **Variables / inputs:** Ps = probability of NP success (from PRISM); PV = present value of future earnings; D = development cost; C = commercialization and launch costs
- **Source:** Cooper 2025, AI-PRISM: A New Lens for Predicting New Product Success, PDMA kHUB, 28 Feb 2025 [artificial-intelligence-in-npd/AIPRISM.pdf]
- **Location:** kHUB article, PDF p.5 (also PRED, journal p.51, PDF p.1: 'ECV = Present value of future earning x Probability of success - Cost to do project') · 
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'ECV = Ps x PV - (D+C). Where: Ps = probability of NP success from Figure 1'
- **Notes / discrepancies:** DISCREPANCY of form, not error: the PRISM papers use this one-stage simplified ECV, NOT the gate-specific Appendix-B formulas of ECV 2023. PrismOS must not conflate the two; label which ECV a screen uses.

### 17. PRISM scorecard structure (7 criteria, 20 sub-criteria) — `PRISM_score`

- **Formula / method:** Scorecard-weighted-sum structure: 7 main criteria, weights sum to 10 (Product Advantage 2.8; Market Attractiveness 1.8; Leverages Marketing Strengths 1.4; Leverages Technological Strengths 1.4; Customer Need Level 1.4; Technical Feasibility 0.8; Environmental Factors 0.4). Each criterion's sub-criteria weights also sum to 10. Sub-criteria are scored (0-10 in use).
- **Variables / inputs:** 20 sub-criteria with weights as printed in Table 1 of the source (e.g. Product Advantage subs: unique features 4.0, superior quality/performance 3.0, better value proposition 3.0)
- **Source:** Cooper 2025, Using AI to Predict New Product Success (Gen AI for New Product Success), Research-Technology Management 68(4), Jul-Aug 2025 [artificial-intelligence-in-npd/PredictingNewProductSuccessJune2025.pdf]
- **Location:** journal p.53, Table 1 · PDF p.3
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Table 1 note: 'Main criteria weights add to 10. Subcriteria weights also add to 10 for each main criterion.'
- **Notes / discrepancies:** Weights CONFIRMED from text layer of Table 1. The paper does NOT print the arithmetic that turns the weighted scores into a probability - see the Ps row below.

### 18. PRISM probability of success — `Ps_PRISM`

- **Formula / method:** NOT DISCLOSED. The papers state an algorithm exists but never print it, its functional form, or its coefficients.
- **Variables / inputs:** Inputs per the papers: the 7 criterion / 20 sub-criterion PRISM scores
- **Source:** Cooper 2025, Using AI to Predict New Product Success (Gen AI for New Product Success), Research-Technology Management 68(4), Jul-Aug 2025 [artificial-intelligence-in-npd/PredictingNewProductSuccessJune2025.pdf] ; Cooper 2025, AI-PRISM: A New Lens for Predicting New Product Success, PDMA kHUB, 28 Feb 2025 [artificial-intelligence-in-npd/AIPRISM.pdf]
- **Location:** PRED journal p.53, Table 1 note, PDF p.3; AIPR Appendix A, PDF p.12 · 
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** PRED: 'Unlike traditional scorecards that yield scores out of 100, Perplexity Pro created an algorithm for PRISM that calculates a probability of success from the scores.' AIPR Appendix A: 'Perplexity created an algorithm for PRISM that calculates a probability of success from the scores.'
- **Notes / discrepancies:** See RESIDUE.md. Published sample outputs exist (figures/tables of scores vs probabilities, e.g. PRED Table 2: Perplexity-with-PRISM mean 71.5%, DeepSeek-with-PRISM 68.6% over 13 projects x 10 runs) but no formula. Any score->Ps mapping in PrismOS is a reconstruction/approximation and must be labelled as such.

### 19. PRISM Ps used in ECV (combined human + AI estimate) — `Ps_combined`

- **Formula / method:** Ps used in ECV is 'a weighted average of AI-PRISM and managerial scoring' (weights not stated)
- **Variables / inputs:** AI-PRISM probability estimate; managerial (human PRISM) probability estimate
- **Source:** Cooper 2025, AI-PRISM: A New Lens for Predicting New Product Success, PDMA kHUB, 28 Feb 2025 [artificial-intelligence-in-npd/AIPRISM.pdf]
- **Location:** kHUB article, PDF p.5 · 
- **Evidence type:** Cooper-method
- **Evidence:** 'The probabilities of success - a weighted average of AI-PRISM and managerial scoring in Figure 1 - are used in the ECV equation'
- **Notes / discrepancies:** The averaging weights are NOT given. See RESIDUE.md.

### 20. Agile ECV, N-iteration — `ECV_agile`

- **Formula / method:** ECV = R x P - C x RM-Factor
- **Variables / inputs:** R = reward/payoff (PV of future earnings); P = overall probability of success for the entire project; C = total project cost (equal investment C/N per iteration); N = number of iterations/sprints
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.5-6 and Appendix B (eq. 14) · PDF pp.6, 12-13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'ECV = R x P - C x RM Factor (14)'
- **Notes / discrepancies:** Derivation in Appendices A (4 iterations) and B (N iterations) via nested expected values.

### 21. Risk-Mitigating Factor, general N iterations — `RM`

- **Formula / method:** RM-Factor = (1/N) x [(P - 1) / (P^(1/N) - 1)]
- **Variables / inputs:** P = overall probability of success; N = number of iterations
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** Appendix B, eq. (15); article pp.12-13 · PDF pp.12-13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'RM-Factor = 1/N x [(P - 1) / (P1/N - 1)] (15)'
- **Notes / discrepancies:** RM-Factor is between 0 and 1; for P in 40-70% and many iterations it ranges 0.66-0.84, i.e. iterations raise project value by 16-34% of C.

### 22. Risk-Mitigating Factor, 4 iterations — `RM_4`

- **Formula / method:** RM-Factor = 1/4 x [(P - 1) / (P^(1/4) - 1)]  (main text prints the algebraically identical form 1/4 x (1-P) / (1 - P^(1/4)))
- **Variables / inputs:** P = overall probability of success
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article p.4 (main text form) and Appendix A, eq. (7) · PDF pp.4, 11
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Main text: 'RM-Factor = 1/4 x (1-P) / (1- P1/4)'; Appendix A: 'RM-Factor = 1/4 x [(P - 1) / (P1/4 - 1)]'
- **Notes / discrepancies:** The two printed forms are algebraically identical (numerator and denominator both negated) - NOT a discrepancy in value. RM ranges 0.73-0.88 for P from 40% to 70% (4 iterations).

### 23. Per-iteration probability (chain decomposition) — `P_iter`

- **Formula / method:** P_per-iteration = P^(1/N); chain: P^(1/N) x P^(1/N) x ... (N times) = P
- **Variables / inputs:** P = overall probability of success; N = number of iterations
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.4, 6 · PDF pp.4, 6
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'the probability of good in any one iteration is P1/4 ... Overall probability (the chain) = P1/4 x P1/4 x P1/4 x P1/4 which equals P'
- **Notes / discrepancies:** Assumes equal probability per iteration and equal cost per iteration (C/N).

### 24. Risk-Return Ratio, single stage — `RR`

- **Formula / method:** Risk-Return Ratio = Upside gain / Downside loss = (P x R - C) / C
- **Variables / inputs:** P, R, C as in single-stage ECV
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article p.5 · PDF p.5
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'Risk-Return Ratio = (P x R - C) / C ... large values denote a less risky situation (some firms use the reciprocal)'

### 25. Risk-Return Ratio, N iterations — `RR_N`

- **Formula / method:** Risk-Return Ratio = [N x (P x R - RM-Factor x C)] / C
- **Variables / inputs:** N, P, R, C, RM-Factor as above; denominator uses only the next sprint's investment, C/N
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article p.6 · PDF pp.6-7
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'Risk-Return Ratio = [N x (P x R - RM-Factor x C)] / C ... more than N times better than for the single iteration case'
- **Notes / discrepancies:** Cooper himself notes the limit pathology: as N grows very large the ratio tends to infinity / zero decision risk, 'a trivial situation which would never occur'.

### 26. Productivity Index (NPV form) — `PI`

- **Formula / method:** PI = NPV / resources required to complete the project (person-days or dollars of go-forward cost)
- **Variables / inputs:** NPV from the project's (updated) Business Case; denominator = person-days or dollars that must still be spent to complete; sunk costs excluded
- **Source:** Cooper & Sommer 2023, Dynamic Portfolio Management for New Product Development, Research-Technology Management 66(3), 19-31 [portfolio-management/Dynamic_Portfolio_Management_for_New_Product_Development_RTM_2023.pdf]
- **Location:** journal pp.22-23 · PDF pp.6-7 (also PAN sec. 3.2, PDF pp.7-8, same definition)
- **Evidence type:** Cooper-explicit equation
- **Evidence:** DYN: 'The PI is simply the value of the project divided by the constraining resource, usually person-days or dollars... one simply takes the estimated NPV from the project's business case, updated as the project moves forward, and divides by the person-days or dollars that must be spent in order to complete the project. Note that sunk costs are not relevant.'
- **Notes / discrepancies:** Rank-order projects by PI until resources run out (forced ranking; DYN Table 2 column headed 'Productivity Index = NPV / Dev Costs').

### 27. Productivity Index, Agile-Stage-Gate (ECV form) — `PI_ASG`

- **Formula / method:** PI_A-SG = ECV / Work Yet To Be Done in Project (work-days), or PI_A-SG = ECV / Investment Yet To Be Made
- **Variables / inputs:** ECV (Agile form) as above; denominator = remaining work or remaining investment only
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.8-9 · PDF p.9
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'PIA-SG = ECV / Work Yet To Be Done in Project (work-days) or PIA-SG = ECV / Investment Yet To Made... a probability-adjusted Productivity Index, which gauges the bang for buck of the project'
- **Notes / discrepancies:** Cooper explicitly substitutes ECV for NPV in the PI numerator for ambiguous/Agile projects.

### 28. New Product Vitality Index — `NPVI`

- **Formula / method:** NPVI = annual sales from new products launched in the last 3 (or 5) years, as a percentage of the business's annual sales revenue
- **Variables / inputs:** Window = 3 or 5 years (varies by firm/source); numerator and denominator as stated
- **Source:** Cooper 2024, The Coming AI Wave / Artificial Intelligence Revolution in NPD, IEEE Eng Mgmt Review [artificial-intelligence-in-npd/1b_The_Coming_AI_Wave_-The_Impact_on_Product_Development_-_in_Engineering_Mgmt_Review.pdf]
- **Location:** footnote definition, PDF p.6 (also STRAT, journal p.61: 'percentage of annual sales generated by NPs launched in the last five years... Typically NPVI is 25 percent to 32 percent') · 
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'NPVI = new product vitality index: annual sales from new products launched in the last 3 (or 5) years as a percentage of the business's annual sales revenue'
- **Notes / discrepancies:** DISCREPANCY: the look-back window is printed as '3 (or 5) years' in one source and 'last five years' in another; the study value in STRAT is 22% with a typical range of 25-32%. PrismOS must state which window it uses.

### 29. NPD Productivity (firm-level, ADL/APQC definition) — `PROD`

- **Formula / method:** Productivity = Output / Input = new-product sales (or profits) / R&D (NPD) spending
- **Variables / inputs:** Output measured as five-year sales from new products as % of company sales; input as R&D spending as % of company sales (ADL study form)
- **Source:** Cooper 2006, Formula for Success, Marketing Management, Mar-Apr 2006, pp.21-24 [best-practices-in-npd/5-Formula-for-Success.pdf]
- **Location:** magazine pp.19, 21 (printed folios) · PDF pp.3, 1 (also MAXP, Figure 1: 'R&D Productivity: NP Sales to R&D Spending')
- **Evidence type:** Cooper-explicit equation
- **Evidence:** FFS: 'productivity is defined as output (measured as new product sales) divided by input (research and development spending)... output (new-product sales or profits) divided by input (R&D or NPD costs and time)'
- **Notes / discrepancies:** Firm-level benchmarking metric, NOT a project-selection formula. 'Formula for Success' contains no other formula despite its title - it is a seven-principles summary.

### 30. SPARK score (AI-adoption projects, RAPID gates) — `SPARK`

- **Formula / method:** SPARK score = SUM over 7 factors of (weight_i x score_i), scores 0-10, weights: Strategic Alignment 2.0, Business Impact 2.0, Technical Feasibility 1.5, Data Availability & Quality 1.5, Cost & Resource Requirements 1.0, Ease of Implementation 1.0, Ethical Issues/Risks/Regulatory Compliance 1.0 (weights sum to 10, so score is out of 100). Threshold: 65/100 or above = positive project.
- **Variables / inputs:** score_i = evaluator's 0-10 agreement score on factor statement i (10 = strongly agree); project score uses the average evaluator's score
- **Source:** Cooper 2025, Making Go/Kill Decisions for AI in NPD: The SPARK Model, IEEE Eng Mgmt Review 53(5), Oct 2025 [artificial-intelligence-in-npd/Making_Go_Kill_DecisionsAIAppsNPDTheSPARKModelEMR2025.pdf]
- **Location:** journal p.48, Table 1 and sentence below it; threshold journal p.49 · PDF pp.3-4
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Table 1 (rendered page image, journal p.48) weights 2.0/2.0/1.5/1.5/1.0/1.0/1.0; 'In use, the weights for each Factor are multiplied by the 0-10 scores and added to get the SPARK project score out of 100.'; 'scores of 65 out of 100 typically denoting a positive project'
- **Notes / discrepancies:** Weights and threshold CONFIRMED from rendered Table 1 image. SPARK was itself created by Perplexity Pro at Cooper's direction (like PRISM) - provenance note, weights ARE published here, unlike PRISM's Ps algorithm.

### 31. Value-Based Scorecard, factor scores (S-R-W) — `VBS_factor`

- **Formula / method:** Each main factor score (0-10) = weighted sum of its item scores, using the within-factor item weights in Table 2: Strategy & Mission items 0.50 / 0.50; Reward vs Risk items (NPV, PI) 0.50 / 0.50; Likelihood of Winning items: Unique Superior Product 0.307, Market Attractiveness 0.234, Leverages Core Competencies 0.200, Value-in-Use 0.136, Familiarity 0.062, Technical Fit & Feasibility 0.060.
- **Variables / inputs:** Item scores 0-10 against printed 0 / 5 / 10 anchor phrases (Table 2); S = Strategy & Mission, R = Reward vs Risk, W = Likelihood of Winning
- **Source:** Cooper & Sommer 2023, Value-Based Strategy-Reward-Win Portfolio Management for New Products, IEEE Eng Mgmt Review 51(1) [portfolio-management/Value-Based_Strategy-Reward-Win_Portfolio_Management_for_New_Products__Cooper__Sommer_-_EMR_2023.pdf]
- **Location:** journal p.176, Table 2; factor construction described journal p.174 · PDF pp.3, 5
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Table 2 'WTS' column: 0.50, 0.50 | 0.50, 0.50 | 0.307, 0.234, 0.200, 0.136, 0.062, 0.060; text: factor scores are 'computed by adding, in a weighted fashion, the decision makers' scores on the items that make up each factor... with equal weights of 0.5 for this [Strategy] factor'
- **Notes / discrepancies:** Winning-factor weights sum to 0.999, not 1.000 - rounding in the printed table; note it, do not renormalize silently. Weights are 'suggestions' per the paper; firms may derive their own (paired-comparison / AHP-style method in Appendix A, or statistical derivation from past projects as in NewProd).

### 32. Value-Based Scorecard, total Project Value Score — `VBS_total`

- **Formula / method:** Project Value Score = 10 x (S x R x W)^(1/3)  (geometric mean of the three factor scores, multiplied by 10, giving a score out of 100)
- **Variables / inputs:** S, R, W = the three factor scores, each 0-10
- **Source:** Cooper & Sommer 2023, Value-Based Strategy-Reward-Win Portfolio Management for New Products, IEEE Eng Mgmt Review 51(1) [portfolio-management/Value-Based_Strategy-Reward-Win_Portfolio_Management_for_New_Products__Cooper__Sommer_-_EMR_2023.pdf]
- **Location:** journal p.174, Figure 1 footnote text · PDF p.3
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'the three main S-R-W factors are then integrated in a multiplicative way... a zero on any one factor results in a project value score of zero... This is the geometric mean of the three value factors. Taking the geometric mean yields a combined factor score out of 10, which is multiplied by 10 to yield the total Project Value Score out of 100.'
- **Notes / discrepancies:** NON-COMPENSATORY by design: 'combining the three value factors is not a compensatory or additive model'. Eco-Stage-Gate version (Cooper 2025, EMR) confirms: 'the three main VBS factors... are multiplied rather than added to yield the project score'.

### 33. Stage-Gate-TD scorecard (technology development projects) — `TD_score`

- **Formula / method:** Method: gatekeepers score the project 0-10 on each criterion of the TD scorecard (Figure 4: incl. strategic, technical, commercial-assumption and reward criteria, e.g. Contribution to Profitability, Payback Period, Time to Commercial Start-up); 'the resulting scores are then combined to yield an overall project attractiveness score'. No weights or combination formula are printed in the article.
- **Variables / inputs:** Criterion scores 0-10, scored by gatekeepers at the gate meeting; same high-level criteria used gate to gate with progressively tougher sub-questions
- **Source:** Cooper 2006, Managing Technology Development Projects (Stage-Gate-TD), Research-Technology Management 49(6), Nov-Dec 2006 [next-generation-stage-gate/2-Managing-Technology-Development-Projects-Stage-Gate-TD.pdf]
- **Location:** journal pp.28-29 · PDF pp.7-8
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Figure 4 caption: 'Use a scorecard (0-10 scale) to rate and prioritize TD projects.' Text: 'the gatekeepers score the project on zero-to-ten scales, as in Figure 4. The resulting scores are then combined to yield an overall project attractiveness score.'
- **Notes / discrepancies:** Combination arithmetic (weights / mean / sum) NOT stated - see RESIDUE.md. Cooper stresses the process value over the number: 'it is the process... that provides the real value, and not so much the final score itself'.

### 34. CORE consensus (AI jury of models) — `CORE`

- **Formula / method:** NO FORMULA published. Descriptive method: several AI models score the same projects independently with AI-PRISM; agreement is summarized with means, standard deviations and correlations/factor analysis; a 'predicted success' is a total project score (TPS) above 65, 'predicted failure' below 65.
- **Variables / inputs:** TPS = total project score out of 100 from a model's AI-PRISM scoring; 65 = gate-meeting cut-off 'typically used... to separate good projects from weak ones'
- **Source:** Cooper 2026, Finding the CORE Truth: How a Consensus of AI Models Sharpens New-Product Investment Decisions, PDMA kHUB, 29 Oct 2026 [artificial-intelligence-in-npd/COREMakingNPDDecsionsPDMAKHUBOct2026.pdf]
- **Location:** kHUB article, PDF pp.2-6 · 
- **Evidence type:** Cooper-method
- **Evidence:** 'The five-model average (65.5) and managements' average (63.3) are ironically close to the 65-point cut-off typically used at gate meetings'; 'a predicted success means a TPS above 65; predicted failure means below 65'; average SD 2.34 points (5 AI models) vs 12.21 (management)
- **Notes / discrepancies:** No consensus function (mean-of-agreeing-models, band width, etc.) is defined in the article - factor analysis is reported narratively. Any CORE implementation rule in PrismOS is PrismOS-derived. See RESIDUE.md. **Outcome back-test (added 2026-12-15):** one outcome back-test exists in the corpus — the CORE paper tests TPS classification against 20 known project outcomes (12/20 = 60% correct, equal to always predicting a kill; Fisher p = 0.65). No paper back-tests the Ps conversion itself against outcomes; for Ps, validity in the corpus still means inter-model agreement, never calibration.

### 35. NewProd predictive model (historical, referenced) — `NewProd`

- **Formula / method:** NO FORMULA in corpus. Referenced as a research-based scorecard model built by factor analysis and regression analysis on 200 NP successes and failures, yielding key success-driver factors and their weights; probabilities of success 'could be estimated from such algorithm models'.
- **Variables / inputs:** 200-project success/failure sample (Cooper 1992 study)
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.81-82, sec. 5.2 · PDF pp.8-9
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** 'NewProd was an early model developed by studying 200 NP successes and failures, using factor analysis and regression analysis to identify the key success-driver factors and their weights [Cooper, 1992]... a Dutch study of NewProd... when making a prediction about commercial success or failure at the beginning of Development, the model is 83% accurate [Bronnenberg and van Engelen, 1988]'
- **Notes / discrepancies:** The model itself, its factors/weights as an algorithm, and the DanProd variant are proprietary/confidential per the article ('data and algorithms remain confidential'). Ancestor of the Table 1 / Table 2 approach. See RESIDUE.md. **Outside the corpus (added 2026-12-15, report 32):** Cooper 1981 Table III and 1992 Table 1 print the equations, and 1981 footnote 9 the score-to-probability conversion; unpublished are the factor-score matrices and the commercial software's data.

### 36. Payoff / present value of future earnings (calculation) — `S / PV`

- **Formula / method:** S = present value (PV) of the project's future post-launch earnings, computed as a discounted cash flow over the forecast horizon (Robo-Picker worked case: five-year DCF) discounted at the RISK-FREE rate - NOT a risk-adjusted rate and NOT WACC, because the probabilities (Pc, Pt) carry the risk adjustment in ECV
- **Variables / inputs:** Inputs: forecast post-launch earnings by year (sales/profit forecast, typically 5 years post-launch in the worked case); risk-free discount rate (paper's illustration uses 10%)
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.79-80 (case: 'Payoff if successful = $8M, based on a five-year discounted cash flow using a risk-free discount rate'); journal p.86 Appendix B definition · PDF pp.6-7; PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B: 'S = Payoff if the project is successful (usually the present value of the project's future income stream)'; case: 'Payoff if successful = $8M ($ millions), based on a five-year discounted cash flow using a risk-free discount rate'
- **Notes / discrepancies:** Units: currency (present value at the gate date). Cooper REJECTS the risk-adjusted discount rate as a method (ECV 2023 sec. 4.3, journal p.81: arbitrarily defined, 'not based on financial fact or theory', double-penalizes year-5 income: discount factor 3.1 at 25% vs 1.6 at 10% risk-free). CONTRAST: the VBS Reward item (VBS Table 2) anchors its NPV item at a 'risk-adjusted discount rate' - a different instrument, do not merge the two conventions.

### 37. Commercialization / launch cost — `C`

- **Formula / method:** C = total cost of Stage 5, Commercialization: production facilities and equipment plus marketing launch costs (Robo-Picker case: $500K). Only GO-FORWARD costs count - sunk costs already spent are excluded from every gate ECV
- **Variables / inputs:** Input: Stage 5 cost estimate from the business case at the gate
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B); case journal pp.79-80 · PDF pp.6-7; PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B: 'C = Cost of Stage 5, Commercialization'; case: 'Commercialization cost (production facilities and equipment; marketing launch costs) = $500K'; Appendix B note: 'sunk costs are not relevant to the decision to move forward; one only counts the go-forward costs'
- **Notes / discrepancies:** Units: currency. Timing: estimated at each gate for the remaining Stage 5 spend. In Agile ECV, C instead denotes TOTAL project cost (development + commercialization) - same letter, different scope; see residue note.

### 38. Validation / testing cost — `V`

- **Formula / method:** V = total cost of Stage 4, Testing and Validation (Robo-Picker case: $700K, extensive field trials at selected farms)
- **Variables / inputs:** Input: Stage 4 cost estimate from the business case at the gate
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B); case journal pp.79-80 · PDF pp.6-7; PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B: 'V = Cost of Stage 4, Validation and Testing'; case: 'Testing and Validation (field trials) cost = $700K'
- **Notes / discrepancies:** Units: currency, go-forward only.

### 39. Development cost — `D`

- **Formula / method:** D = total cost of Stage 3, Development (Robo-Picker case: $600K)
- **Variables / inputs:** Input: Stage 3 cost estimate from the business case at the gate
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B); case journal pp.79-80 · PDF pp.6-7; PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B: 'D = Cost of Stage 3, Development'; case: 'Development cost = $600K ($ thousands)'
- **Notes / discrepancies:** Units: currency, go-forward only. Robo-Picker total project cost D+V+C = $1.8M, which is also the traditional NPV deduction: NPV = $8M - $1.8M = $6.2M.

### 40. Feasibility / scoping cost — `F`

- **Formula / method:** F = cost of Stage 2, Feasibility (the spend authorised at Gate 2). No worked-case value is given in ECV 2023 (the Robo-Picker case starts at Gate 3, feasibility already done)
- **Variables / inputs:** Input: Stage 2 cost estimate at Gate 2
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.86 (Appendix B) · PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Appendix B, Gate 2: 'F = cost of Stage 2, Feasibility'
- **Notes / discrepancies:** Units: currency, go-forward only. F appears ONLY in the Gate-2 ECV.

### 41. Resources remaining (PI denominator) — `resourcesRemaining`

- **Formula / method:** resourcesRemaining = the investment still to be made to complete the project: remaining person-days OR remaining dollars (never both summed; use one constraining resource). Sunk costs excluded. In gate-ECV terms it is the sum of the not-yet-spent stage costs at that gate (e.g. at Gate 3: D + V + C)
- **Variables / inputs:** Input: remaining stage-cost / work estimates at the evaluation date
- **Source:** Cooper & Sommer 2023, Dynamic Portfolio Management for New Product Development, Research-Technology Management 66(3), 19-31 [portfolio-management/Dynamic_Portfolio_Management_for_New_Product_Development_RTM_2023.pdf]
- **Location:** journal pp.22-23 (PI definition); ECV 2023 Appendix B sunk-cost note journal p.86 · PDF pp.6-7; PDF p.13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Dynamic Portfolio Management: PI denominator is 'the person-days or dollars that must be spent in order to complete the project. Note that sunk costs are not relevant... only the go forward costs are counted.'
- **Notes / discrepancies:** Units: person-days or currency - pick the constraining resource and state which. PI rises mechanically late in a project as the denominator approaches zero (paper notes this explicitly).

### 42. Reward and total cost (Agile ECV variables) — `R / C_agile`

- **Formula / method:** R = reward or payoff from the project, usually the present value of future earnings (same construction as S). C (Agile paper) = TOTAL cost of undertaking the project (development + commercialization costs), assumed spent in equal instalments C/N per iteration
- **Variables / inputs:** Inputs: PV of future earnings; total project budget; N iterations
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.3, 5-6 · PDF pp.3, 6
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'where R is the reward or payoff from the project (usually the present value of future earnings); C is the cost of undertaking the project (development and commercialization costs)'
- **Notes / discrepancies:** SCOPE WARNING: Agile-paper C = total project cost; ECV-2023 C = Stage 5 cost only. PrismOS fields must not share an unqualified 'C'.

### 43. Number of iterations (Agile ECV) — `N`

- **Formula / method:** N = number of planned iterations/sprints in the project, each carrying an equal investment C/N and an equal per-iteration success probability P^(1/N); a Go/Kill decision is possible after each iteration
- **Variables / inputs:** Input: project plan (planned sprint count)
- **Source:** Cooper 2019, The Expected Commercial Value (Agile-Stage-Gate ECV article, (c) R.G. Cooper 2019) [agile-stage-gate/12-ECV-Article.pdf = portfolio-management/5-ECV-Article.pdf, identical duplicate]
- **Location:** article pp.5-6, Appendix B · PDF pp.6, 12-13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'For the situation with N iterations... ECV = R x P - C x RM Factor (14)'
- **Notes / discrepancies:** Range: positive integer. Cooper warns the model breaks down as N -> very large (team spends all its time demoing, Risk-Return Ratio tends to infinity).

### 44. Fuzzy Pay-Off Method: Real Option Value — `ROV (FPOM)`

- **Formula / method:** ROV = (positive area / total area) x E(A+)  where A is the triangular fuzzy NPV defined by pessimistic / most-likely / optimistic NPV scenarios
- **Variables / inputs:** Inputs: three NPV scenario values (pessimistic, most-likely, optimistic). NO probability estimates required.
- **Source:** NOT A COOPER FORMULA: no Cooper paper in the 116-paper corpus contains FPOM (grep for fuzzy pay-off / FPOM across all 116 extracted texts = 0 hits). Formula is Collan, Fullér & Mezei (2009) as implemented in PrismOS (see PrismOS docs/research/wiki/ecv-formulas.md).
- **Location:**  · 
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** Corpus grep evidence: every 'fuzzy' hit in the corpus is 'fuzzy front end', none is the Fuzzy Pay-Off Method.
- **Notes / discrepancies:** Include in PrismOS by all means, but NEVER cite Cooper as its source. See RESIDUE.md.

### 45. Fuzzy Pay-Off Method: expected positive value E(A+) — `E(A+) (FPOM)`

- **Formula / method:** With triangular fuzzy number A = (a, alpha, beta), a = most-likely NPV, alpha = left spread, beta = right spread: Case 1 (entire distribution above zero, a - alpha > 0): E(A+) = a + (beta - alpha)/6. Case 2 (straddles zero, a - alpha < 0 < a): E(A+) = a + (beta - alpha)/6 + (alpha - a)^3 / (6 x alpha^2). Case 3 (most-likely below zero, a < 0 < a + beta): E(A+) = (a + beta)^3 / (6 x beta^2). Case 4 (entire distribution below zero): ROV = 0
- **Variables / inputs:** Inputs: a, alpha, beta derived from the three NPV scenarios
- **Source:** NOT A COOPER FORMULA: Collan et al. (2009), via PrismOS docs/research/wiki/ecv-formulas.md; absent from the Cooper corpus (see ROV row).
- **Location:**  · 
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** As stated in the PrismOS wiki synthesis of Collan et al.; no Cooper text to quote.
- **Notes / discrepancies:** Success factor (next row) is a POSSIBILISTIC measure, not a probability - PrismOS's own spec carries that disclaimer.

### 46. Fuzzy Pay-Off Method: success factor — `FPOM_success_factor`

- **Formula / method:** Success factor = positive area / total area of the triangular fuzzy NPV distribution (the fraction of the possibilistic distribution above zero)
- **Variables / inputs:** Inputs: the same triangular distribution as E(A+)
- **Source:** NOT A COOPER FORMULA: Collan et al. (2009), via PrismOS docs. Absent from the Cooper corpus.
- **Location:**  · 
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** PrismOS spec-v3: 'This is a possibilistic measure of favorable outcomes, not a classical probability.'
- **Notes / discrepancies:** Do not display the FPOM success factor on the same axis/label as Pc/Pt/Ps probabilities.

### 47. PRISM total score — `PRISM_total`

- **Formula / method:** Total score (0-100) = SUM over the 7 criteria of (criterion score 0-10 x criterion weight), weights summing to 10 (2.8, 1.8, 1.4, 1.4, 1.4, 0.8, 0.4). Criterion score = weighted mean of its sub-criterion scores, sub-weights summing to 10 within each criterion (i.e. criterion score = SUM(sub-score x sub-weight)/10).
- **Variables / inputs:** Inputs: rater scores (0-10) on all 20 sub-criteria; published criterion and sub-criterion weights
- **Source:** Cooper 2025, Using AI to Predict New Product Success (Gen AI for New Product Success), Research-Technology Management 68(4), Jul-Aug 2025 [artificial-intelligence-in-npd/PredictingNewProductSuccessJune2025.pdf]
- **Location:** journal p.53, Table 1 (weights); figures show totals out of 100 · PDF p.3
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Table 1 note: 'Main criteria weights add to 10. Subcriteria weights also add to 10 for each main criterion. Unlike traditional scorecards that yield scores out of 100...' (implying PRISM's weighted total is on the traditional 0-100 scale before the undisclosed probability conversion)
- **Notes / discrepancies:** The aggregation arithmetic above is the standard scorecard construction the paper's weights imply and its figures display (scores out of 100; CORE paper: gate cut-off 65 points). Cooper does NOT print the aggregation formula as an equation - the weighted-sum form is confirmed by the weight structure (sums to 10 at both levels) and the 0-100 totals in the figures. The score-to-Ps step remains NOT-DISCLOSED (registry row 18).

### 48. PRISM strengths / weaknesses impact — `Impact_i`

- **Formula / method:** Impact of criterion i = (criterion score - 5) x criterion weight; impacts sum to (total score - 50). Positive = strength, negative = weakness.
- **Variables / inputs:** Inputs: criterion scores and weights
- **Source:** Cooper 2025, Using AI to Predict New Product Success (Gen AI for New Product Success), Research-Technology Management 68(4), Jul-Aug 2025 [artificial-intelligence-in-npd/PredictingNewProductSuccessJune2025.pdf]
- **Location:** journal p.54, Figure 3 (impact / strengths-weaknesses assessment) · PDF p.4
- **Evidence type:** Cooper-method
- **Evidence:** Figure 3 caption: 'A strengths/weaknesses assessment with the impact of various factors on success probability' - the paper SHOWS the impact profile but prints NO formula for it.
- **Notes / discrepancies:** The (score - 5) x weight formula is the PrismOS convention (documented as such in PrismOS prism-formulas.md: 'Cooper's Figure 2 shows a strengths profile, but no source gives the formula'). Keep the PrismOS-derived label.

### 49. Monte Carlo simulation (Cooper's position) — `MCS`

- **Formula / method:** NO Cooper formula or input specification. Cooper discusses Monte Carlo Simulation only as an alternative NPV method and criticises it (ECV 2023 sec. 4.4, 'Monte Carlo Simulation - Clever but Flawed'): it ignores the stagewise kill option, can generate impossible scenarios no manager would allow to continue, and requires probabilistic data on every NPV input.
- **Variables / inputs:** Inputs a user would need (per Cooper's description): optimistic / most-likely / pessimistic values with probabilities for every financial input (sales year 1, year 2, ..., manufacturing costs, ...)
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal p.81, sec. 4.4 · PDF pp.8-9
- **Evidence type:** NOT-DISCLOSED
- **Evidence:** 'Monte Carlo Simulation (MCS) is a mathematical method for calculating the odds of multiple possible outcomes... through repeated computer-generated scenarios' - description only; Cooper gives no distributions, no iteration count, no output statistic.
- **Notes / discrepancies:** Any Monte Carlo ECV in PrismOS (distributions, 10K iterations, P10/P50/P90) is a PrismOS design decision, NOT a Cooper method. See RESIDUE.md.

### 50. Net Present Value (traditional, as Cooper defines it) — `NPV`

- **Formula / method:** NPV = R - C in the single-stage statement (payoff minus all project costs); in business-case form, NPV = present value of future earnings minus total project costs (Robo-Picker: $8M - $1.8M = $6.2M). Cooper's position: NPV alone 'always overstates the true value' because it implicitly assumes a 100% chance of success.
- **Variables / inputs:** Inputs: payoff S and all stage costs D+V+C
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.79-80; Agile ECV article p.3 · PDF pp.3, 6-7
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Agile ECV: 'the traditional NPV would be: NPV = R - C'; ECV 2023 case: 'Traditional NPV = $6.2M... which management dismisses immediately as fantasy - this implicitly assumes a 100% chance of both technical and commercial success'
- **Notes / discrepancies:** NPV is the input to PI (NPV form) and the thing ECV replaces at gates. Register as Cooper-defined but Cooper-insufficient, not rejected outright (unlike probability-adjusted NPV and the risk-adjusted discount rate, which he rejects as methods).

### 51. Robo-Picker worked check: ECV progression across gates — `ECV_progression`

- **Formula / method:** Gate 3 (Pc 60%, Pv 80%, Pd 62.5%): ECV = $1.1125M. Gate 4 (after successful Development): ECV = S x Pc x Pv - C x Pv - V = 8000 x 0.6 x 0.8 - 500 x 0.8 - 700 = $2.74M; the EV coming out of Validation = 0.80 x (S x Pc - C) = 0.80 x $4.3M = $3.44M ('buy an investment worth $3.44M for only $700K'). Risk-mitigation value at Gate 3 = ECV - probability-adjusted NPV = $1.113M - $0.600M = $513K.
- **Variables / inputs:** S=$8M, C=$500K, V=$700K, D=$600K throughout; probabilities as stated per gate
- **Source:** Cooper 2023, Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists, IEEE Eng Mgmt Review 51(2) [portfolio-management/Expected_Commercial_Value_for_NPD_Projects_-_Engineering_Managment_Review_2023_-_Cooper.pdf.pdf]
- **Location:** journal pp.79-80 and Appendix B worked calculation (journal pp.85-86) · PDF pp.6-7, 11-13
- **Evidence type:** Cooper-explicit equation
- **Evidence:** 'the ECV of the project at Gate 3 is $1.113M'; 'management reasoned that at Gate 4, they could buy an investment worth $3.44M for only $700K'; 'The economic value of risk mitigation here is $513K, which is almost half the ECV'
- **Notes / discrepancies:** DISCREPANCY: the paper states that after Validation, Pc 'was revised upward to 80%; the ECV at Gate 5 was now $6.1M'. But Gate-5 ECV on the stated inputs = 8000 x 0.80 - 500 = $5.9M, not $6.1M. Either S or Pc changed off-page, or the $6.1M is an arithmetic slip in the paper. Flagged in RESIDUE.md - do not use Gate-5 $6.1M as a test fixture; Gates 3 and 4 check exactly.

### 52. Adoption-window duration regression (industrial revolutions) — `Window`

- **Formula / method:** Window = 530313 × e^(−0.005 × Year); R² = 99.49% as printed. Predicted 4th-revolution (AI) window about 22 years.
- **Variables / inputs:** Window = adoption-window duration in years; Year = start year of the industrial revolution. Printed points: 1st 1765 → 85 yr; 2nd 1870 → 44 yr; 3rd (Information Age) → 28 yr; 4th (AI/biotech/robotics) → 22 yr predicted. No SE, n, CI or fitting method printed.
- **Source:** Cooper 2025, The AI Revolution in New Product Development, Ch. 5 in *Leveraging AI for Business Innovation* (World Scientific, proof 05/20/25) [artificial-intelligence-in-npd/AIRevolutionNPDBookChapterLeveragingAIBuisnessInnovation_2026.pdf]
- **Location:** chapter p.27, Figure 12 · PDF p.27
- **Evidence type:** Cooper-explicit equation
- **Evidence:** Figure 12 (vision-read, verified 250 dpi): 'Window = 530313e^-0.005 x Year; R² = 99.49% = highly predictive'; windows 85 / 44 / 28 / 22 years.
- **Notes / discrepancies:** Technology-adoption forecast, NOT a project-valuation or probability-of-success formula. Added 2026-12-14 image-only pass (ADDENDUM-image-only.md). Rogers segments in same figure: 2.5/13.5/34/34/16% (Figure 13 prints Laggards 15%).

### 53. Sample Gate 3 scorecard (generic Stage-Gate, 6 factors / 19 items) — `Gate3_score`

- **Formula / method:** Each of 19 items scored at the gate meeting on e.g. 1–5 or 0–10 point scales; item scores ADDED to yield six Factor Scores; Factor Scores ADDED, weighted or unweighted, to yield the Project Score; Project Score must pass a minimum hurdle for a Pass and is used to rank projects. Factors: (1) Strategic (2 items), (2) Product & competitive advantage (3), (3) Market attractiveness (3), (4) Leverages core competencies (3), (5) Technical feasibility (3), (6) Risk vs. return (5: NPV, IRR % or ROI %, payback years, certainty of estimates, low cost/fast).
- **Variables / inputs:** Item scores 1–5 or 0–10 (example scales); weights (if any), normalization and hurdle value NOT specified; NPV/IRR/ROI/payback formulas not given.
- **Source:** Cooper 2000, Winning With New Products: Doing It Right, Ivey Business Journal, Jul–Aug 2000, pp.54–60 [best-practices-in-npd/7-Winning-With-New-Products-Doing-It-Right.pdf]
- **Location:** journal p.59, boxed table · PDF p.7
- **Evidence type:** scorecard-weighted-sum
- **Evidence:** Box 'Sample Gate 3 Go/Kill & Prioritization (Scoring) Criteria' (vision-read, verified 250 dpi): questions scored 'e.g., 1-5 or 0-10 point scales' and added to six Factor Scores, added weighted or unweighted to Project Score, minimum hurdle, ranking.
- **Notes / discrepancies:** Distinct from Stage-Gate-TD scorecard (row 33, TD projects, combination unstated): this generic Gate 3 model DOES state an aggregation rule. Any weights/hurdle value in PrismOS is PrismOS-chosen. Added 2026-12-14 image-only pass.

### 54. Forced ranking within Strategic Buckets with resource cut-line — `forced_ranking`

- **Formula / method:** At a quarterly portfolio review, rank-order projects best-to-worst WITHIN Strategic Buckets (buckets of similar project types ranked separately); allocate required resources (person-days or funds) down the list until resources run out; draw a line there; below-line projects killed or put on hold, resources reallocated above the line. Ranking criterion: Productivity Index primarily, Scorecard Score (most recent gate, reported /100 as %) in combination; combination rule/weights NOT stated.
- **Variables / inputs:** PI = NPV/PDs (row 26); Scorecard Score /100 % (no criteria/weights/computation given in this paper); required vs available resources in FTEs/person-days/funds. Worked example: 7 projects, 9 FTEs available, 21.2 FTEs required (table total), top 3 resourced, 4 of 7 on hold.
- **Source:** Cooper 2022, The 5-th Generation Stage-Gate Idea-to-Launch Process, IEEE Eng Mgmt Review 50(4), pp.43–55 [agile-stage-gate/5th_Gen_Stage-Gate_in_Engineering_Mgmt_Review_-_Cooper.pdf]
- **Location:** journal pp.46–48, Figure 4 p.48 · PDF pp.5–7
- **Evidence type:** Cooper-method
- **Evidence:** Figure 4 (vision-read, verified 250 dpi): Ambo 88.1%/PI 340 rank 1, Mama 85.2%/318 rank 2, Thermo 86.0%/300 rank 3, Primo 72.2%/211 rank 4, Dental-A 70.0%/190 rank 5, Cup-Hold 72.4%/186 rank 6, Toddler-BR 74.5%/199 rank 7; averages 78.3%, PI 249; totals current 9.0, required 21.2, after ranking 9.0 FTEs.
- **Notes / discrepancies:** Figure 4 order is not strictly PI-descending (PI 199 ranks below PI 186), so judgement enters. PRINTED ANOMALY: Cumulative Resources reads 3, 6, 8 (top three sum to 9) then 26 for below-line rows (required total 21.2); store as printed. Scorecard /100 % is a scale variant vs TD 0–10 (row 33); no conversion documented. Added 2026-12-14 image-only pass.

### 55. Cost/Benefit ratio (small-project ranking metric) — `C_B_ratio`

- **Formula / method:** Named only: for smaller projects (modifications, extensions, cost reductions) a simpler metric such as a Cost/Benefit ratio can be used to rank projects. No formula, values, or direction convention beyond the printed Cost/Benefit orientation.
- **Variables / inputs:** Cost and Benefit undefined in the paper; orientation as printed is Cost/Benefit (inverse of a return/cost ratio) — do not silently invert.
- **Source:** Cooper 2022, The 5-th Generation Stage-Gate Idea-to-Launch Process, IEEE Eng Mgmt Review 50(4), pp.43–55 [agile-stage-gate/5th_Gen_Stage-Gate_in_Engineering_Mgmt_Review_-_Cooper.pdf]
- **Location:** journal p.47 · PDF p.6
- **Evidence type:** Cooper-method
- **Evidence:** Vision-read jnl p.47: smaller projects ranked by a simpler metric such as a Cost/Benefit ratio (contrast PI + Scorecard Score for major projects).
- **Notes / discrepancies:** Distinct from Risk-Return Ratio (rows 24–25) and R/C_agile (row 42). Any concrete definition in PrismOS is PrismOS-derived. Added 2026-12-14 image-only pass.

### 56. Risk-reward portfolio bubble diagram (quadrant classification) — `bubble_diagram`

- **Formula / method:** Visual classification, no equation: horizontal axis = project value (e.g. NPV); vertical axis = risk of probability [sic, risk/probability]; bubble size = resources committed (legend: annual project resources); shading = product line; circles = projects. Quadrants as positioned: upper-left Pearls, upper-right Bread and Butter, lower-left Oysters, lower-right White Elephants.
- **Variables / inputs:** No axis scales, quadrant boundary values, coordinates or probability calculation printed; placements illustrative only.
- **Source:** Cooper 2000, Winning With New Products: Doing It Right, Ivey Business Journal, Jul–Aug 2000, pp.54–60 [best-practices-in-npd/7-Winning-With-New-Products-Doing-It-Right.pdf]
- **Location:** journal p.60 · PDF p.8
- **Evidence type:** Cooper-method
- **Evidence:** Vision-read p.60: 'Risk-Reward Portfolio Bubble Diagram'; legend 'Circles = projects, Size = annual project resources, Shading = product line'; quadrant labels Pearls / Bread and Butter / Oysters / White Elephants.
- **Notes / discrepancies:** Not a Risk-Return Ratio calculation (rows 24–25). Any axis scaling or quadrant thresholds in PrismOS are PrismOS-chosen. Added 2026-12-14 image-only pass.

## Coverage / grep log

- Target papers read in full (text + rendered table pages): ECV 2023 (IEEE EMR 51(2)); Agile ECV article (2019); AI-PRISM (PDMA kHUB 2025); Predicting New Product Success (RTM 2025); SPARK (IEEE EMR 53(5) 2025); Maximizing Productivity in Product Innovation; Formula for Success (Marketing Management 2006 — no formula despite the title; seven principles + the firm-level productivity definition); VBS S-R-W (IEEE EMR 51(1) 2023); Dynamic Portfolio Management (RTM 66(3) 2023).
- Also yielding registry rows: Stage-Gate-TD scorecard (RTM 2006), CORE (PDMA kHUB 2026), Accelerating Innovation / Pandemic lessons (PI §3.2), The Coming AI Wave (NPVI footnote), Strategies to Improve Portfolio Management (NPVI values).
- Grep terms across all 116 extracted texts: `probability`, `ECV`, `scorecard`, `scoring`, `Delphi`, `Productivity Index`, `NPVI / vitality index`, `FPOM / fuzzy`. FPOM: **zero** relevant hits (all 'fuzzy' hits are 'fuzzy front end'). Monte Carlo: mentioned only as a criticised alternative. No other paper in the corpus contains an explicit probability formula or probability table beyond those registered above.
- Image-only / near-empty text extractions (not text-searchable, flagged in RESIDUE.md): the 5th Generation Stage-Gate paper (two identical copies, 14-byte text layer), the AI Revolution book chapter (34-byte text layer), and a few short scanned pieces.
- **Correction 2026-12-14 (image-only vision pass, ADDENDUM-image-only.md):** those five documents (5th Generation Stage-Gate 14/14 pp., AI Revolution chapter 34/34, Winning With New Products 8/8, Innovation & Technology Strategy 5/5, How Agile Works 13/13 — 74/74 pages) have now been read page-by-page from rendered images. Five new concepts were appended as rows 52–56 above; no new probability formula and no PRISM/Pf/Pv calculation was found. The sentence above is retained as history.
