# Builder Packet v2.2: Ps Refit, NewProd and Base Rates

> **Source**: the owner's research agent, builder packet v2.2 and its verification of the builder's 28 correction notes ([sources/builder-packet-v2/](sources/builder-packet-v2/README.md)) | **Date**: 2026-12-15 | **Status**: Complete

---

## Summary

The packet checked PrismOS against Cooper's corpus, tried to reconstruct how PRISM turns a score into Ps, and recovered Cooper's NewProd screening models (1981, 1985, 1992). The builder answered version 2 with 28 correction notes. Version 2.2 checked each against the primary sources (22 right, 6 partly right, none wrong) and applied them.

For PrismOS it settles four things:

1. **The Ps conversion stands.** The shipped lookup table fits Cooper's 2025 examples within 1.22 points. Refits agree once the points are counted one way.
2. **NewProd's equations reproduce Cooper's printed cases within rounding**, once the 1985 printing's misprint is set right, and with one inferred step for 1992 (section 2). A calculator that takes factor scores is honest. A rebuild of the 1992 questionnaire is not, because the step from questions to factors was never published.
3. **Outcome data needs a long wait.** A fitted calibration slope means little before about 85 resolved projects.
4. **Every success rate needs its denominator.** "Of launched products" fits beside Pc. Rates from the start of Development disagree by a factor of two, so none ships.

## 1. The PRISM score-to-Ps conversion

PrismOS converts a PRISM total to Ps with `DEFAULT_PS_MODEL` (`modules/prism/model/ps-model.ts`). It is a lookup table through 8 points Cooper printed in 2025 and 3 extrapolated ones, read by linear interpolation. Report 14 reconstructs it.

The packet and the builder counted Cooper's 2025 points differently. The verification settled it: count them one of two ways, and never mix the two.

| Points | Their least-squares line | RMSE | Shipped line (1.2255 × score − 22.56) | Shipped table |
|-|-|-:|-:|-:|
| 17: every individual 2025 rating and AI-PRISM run | 1.2181 × score − 21.98 | 0.327 | 0.332 | 0.390 |
| 18: the 17 plus Project XXX's published AI-PRISM mean (78.8 → 74.0) | 1.2180 × score − 21.97 | 0.318 | 0.323 | 0.379 |

- The table's largest miss is 1.22 points (a run scoring 66.4 at Ps 59.0) on either count.
- The shipped line is the least-squares line on report 14's original 11 rows. Those rows count raters ROB, LEC and RW twice, because two papers print them.
- The packet's "refit on 17" (1.2191 × score − 22.07) did use 17 points, but the wrong 17: it took the 18-point set and dropped rater AMB as a copy of RW, so it mixed the two counts. AMB scored the same total and Ps but different criteria. The refit is withdrawn. The verification's recount says it used 16 points; that does not reproduce (16 points give 1.2190 × score − 22.06).
- Cooper's ten 2025 AI-PRISM runs on two projects, with Project XXX's published mean, fit 1.2125 × score − 21.55 within 0.09 points.
- The packet's data file gave RW's Environmental Factors score as 7. Only 9 reproduces the published averages (kHUB 8.7, RTM 8.5). Version 2.2 corrects it.
- His two 2026 SmartFlo examples sit 15.5 and 17.5 points above the line, about 50 times the 2025 RMSE (49 to 55 on the 18-point count, 47 to 53 on the 17). Report 14's addendum already treats them as a separate regime.

PrismOS keeps the table. Splicing the line in below a score of 68 would change 8 of the demo's 18 Ps values by 1 to 4 points and flip three status bands. It would also make Ps fall as the score rises at 68 (67.99 → 60.76, 68.00 → 60.00).

### Table 1's 54.8%

Cooper's 2023 Table 1 (Pc from product advantage and leverage) prints an average of 54.8%. Its nine cells average 40.46%, so the note is not their mean. The cells are additive on a probit or t(186) scale to within 0.051 points. The Student t CDF with 186 degrees of freedom at 0.33 / 2.73, NewProd's constant over its standard error, is 54.80%.

A PrismOS-derived inference follows: 54.8% is probably the model's value for an average project, not an observed base rate. `modules/financials/model/probability-tables.ts` says so (PR #84).

## 2. NewProd: what reproduces

Cooper's NewProd screen rates a project on standardized factors, sums coefficient × factor score into a product score PS, and converts PS to a probability of success.

| Version | Factors | Coefficients | Constant |
|-|-|-|-:|
| 1981 (*IEEE Transactions on Engineering Management* EM-28(3), Table III; 195 cases, R² 0.42, standard error 2.73) | 8 | superiority 1.744, resource compatibility 1.138, market need 0.801, economic disadvantage −0.772, newness to the firm −0.354, technological compatibility 0.342, market competitiveness −0.301, customness −0.225 | 0.328 |
| 1992 (*JPIM* 9, Table 1) | 9 | superiority/quality 1.48, economic advantage 0.86, company/project fit 1.19, technological compatibility 0.23, familiarity 0.49, market need 0.70, competitive situation 0.25, defined opportunity 0.30, project definition 0.23 | 0.33 |

The 1985 printing (*JPIM* 2) repeats the 1981 equation with two factors turned around: economic advantage and product scope carry positive signs. It prints the economic coefficient as 0.722.

**The conversion** is published once, in 1981 (p.59, footnote 9): "the computed t value, using a prediction interval of 2.73, yields the probabilities", so t = PS / 2.73. The footnote gives no degrees of freedom; 186 is the regression's own, from its F(8,186). A normal curve fits the 1985 decimals as well (largest gap 0.06 points, against 0.15 for t on 186), and the two never differ by more than 0.09 points. The 1992 paper prints neither a standard error nor a conversion, so applying the 1981 rule to the 1992 model is an inference.

| Check | Printed | Recomputed | Gap |
|-|-|-|-|
| 1985 A.C. motor, mean evaluator, PS from its eight factor scores with 0.772 | 3.32 | 3.318 | 0.002 |
| The same with the 1985 printing's 0.722 | 3.32 | 3.343 | +0.023, within rounding on this row; but all four rows run high with 0.722 (+0.023 to +0.039, two beyond the ±0.033 rounding bound) while 0.772 fits all four, and 1981 and the 1988 reprint print 0.772: 0.722 is a misprint |
| 1985, four PS to probability | 91.3, 93.5, 71.5, 88.8% | 91.21, 93.35, 71.46, 88.73% | at most 0.15 points |
| 1992 Ceram, four evaluators, PS to probability | 76, 85, 93, 38% | 75.75, 84.68, 93.02, 38.07% | equal as printed whole percents |
| 1992 Ceram, mean evaluator | 83% | 82.24% | 0.76 points |
| 1992 Ceram, factor percentiles to PS (PrismOS-derived: percentiles read as normal z-scores) | 2.53 | 2.545 | inside the rounding range 2.452 to 2.640 |

Any divisor from 2.664 to 2.700 would reproduce all five Ceram percents. 2.73 misses only the mean, so the mean evaluator is not claimed as exact.

**What cannot be validated:**

- **The 1992 questions-to-factors step.** Scoring a case needs a 30 × 9 factor-score matrix and the item standardization, and Cooper printed neither. No published case gives item ratings either. So a rebuild that takes factor scores directly is the only stage that can be tested.
- **Bronnenberg & van Engelen's Table 4** (1988, the Dutch test) prints predicted and actual scores but no factor inputs, so it cannot test a calculator. Its printed best-fit line (0.59, 0.74) is not reproduced from its own rows: least squares gives 0.36 and 0.45, and other standard fits give slopes of 0.34 to 0.65.
- **The "mean weighted evaluator"** weights each evaluator by unpublished confidence weights. For the A.C. motor, the plain mean of the three scores is 3.127, against 3.32 printed.

**Its record is classification, not calibration:**

- **1981:** 84.1% correct (164 of 195) by split-half cross-validation within the build sample, not an external holdout.
- **1992:** 73.2% (131 of 179) on new cases, against a base rate of 63.7%. 87.5% of predicted successes succeeded; 59.3% of predicted failures failed.
- **Dutch test:** 16 of 19 cases.
- **Danish test:** 20 of 26 (77%); the paper's figure caption says 73%.
- **No test of the probabilities themselves.** Nothing checks whether the printed probabilities match how often projects succeed.

**The name.** A third-party listing, not checked in the USPTO's records, shows NEWPROD as US registration 2,245,533, held by Cooper's firm from 1999 and cancelled in 2021. "NewProd 3000" is still sold. PrismOS keeps the name out of product names.

**Decision** (owner, 2026-12-15):

- PrismOS offers a calculator only, named "Success Screen (Cooper 1992)", with factor wording in PrismOS's own words.
- It stores nothing and never appears on a financial screen.
- "NewProd" appears only in citations and in one sentence on the method.

## 3. How much outcome data a calibration claim needs

PR #83 stores what a gate-outcome ledger needs: each decision freezes Ps, the criterion scores, the Ps model and the probabilities' last edit. How long before such a ledger can say anything? The builder's simulations, each run twice by separate agents, give the numbers.

| Resolved projects | Middle 95% of fitted calibration slopes (true slope 1.00) | 95% half-width of an observed success rate near 50% |
|-:|-|-:|
| 30 | 0.02 to 2.76 | ±0.17 |
| 60 | 0.32 to 2.00 | ±0.12 |
| 120 | 0.52 to 1.66 | ±0.09 |
| 240 | 0.64 to 1.40 | ±0.06 |

- **A recalibration slope** needs 85 to 175 resolved projects at a 60% base rate, when the score explains little (Cox-Snell R² 0.10 to 0.05). That is the shrinkage criterion of Riley et al. (2020), *BMJ* 368:m441.
- **One rater's skill:** a rater who knows the true odds beats the base-rate forecast with 77% power only after 160 resolved forecasts. Among 10 raters, there is a 40% chance that at least one looks skilled by luck.
- **Cooper's one outcome back-test of his PRISM-era scoring** checked CORE's classification of 20 projects with known outcomes. CORE was right on 12. Always predicting a kill would also be right on 12 (Fisher exact p 0.65).
- **Settings › PRISM Recalibration** compares hit rates between two buckets. With 10 projects per bucket, that difference has a 95% half-width of ±0.44. PR #83 removed its confidence tiers and suggests nothing below 10 per bucket.

So at 30 to 60 resolved projects only the overall rate is worth showing: mean Ps against the observed success rate, with its interval.

## 4. Base rates and their denominators

| Figure | Denominator | Source | In PrismOS |
|-|-|-|-|
| 61.0% succeed | launched products | PDMA CPAS 2012 (Markham & Lee 2013), read from summaries | Pc reference row |
| 56% chemicals, 61% other materials | launched products, assumed from the CPAS headline measure (Rutkowski's table prints no denominator, year or sector n) | CPAS 2012 sector rows, Lee & Markham (2016) via Rutkowski (2022), *Marketing of Scientific and Research Organizations* 45(3), Table 2 (DOI 10.2478/minib-2022-0014); secondary-quoted | Pc reference rows |
| 59.1% | unweighted mean of the nine CPAS sector rows | Rutkowski (2022) | not used; the CPAS overall rate is 61.0% |
| 53.2% succeed | projects entering Development | PDI/APQC, Edgett (2011) | hit-rate and kill-rate citations; not a Pc anchor |
| 60% | unclear: the packet calls it a launched-product rate in one place and a rate from the start of Development in another | Cooper, Edgett & Kleinschmidt (2004), Part I | not used |
| 1 in 4 succeed | development projects | Cooper (2000), *Ivey Business Journal*, p.55 | corrected in the wiki; reports 03 and 04 carry a note |
| 59.4% succeed | developed products (about 76% per launched product) | Cooper (1980), via the packet's census | not used |

- **"Of launched products" fits Pc.** Cooper defines Pc as commercial success given technical success, and his ECV tree launches every technically successful project. In practice the rate leans high, since some projects die between technical success and launch (Cooper 1980: 59.4% per developed product, about 76% per launched one).
- **Rates from the start of Development conflict.** Cooper's 1 in 4 and Edgett's 53.2% differ by 2.1 times. The packet's follow-up proposed a 25% prior with a 10-45% band, which excludes Edgett's measured 53.2% (and the 2004 study's 60%, if that counts from the start of Development). No Pt or Ps anchor ships until the owner chooses one; either could anchor only Ps at Gate 3, never Pc.
- **Other figures:** the 2012 sector failure rates run from 35% (investment goods) to 45% (consumer goods and services); lane D's 35-49% belongs to PDMA's third best-practices study (2004). Best firms' success is 82.5% or 82.2% in two summaries, and arithmetic cannot choose between them. The follow-up's "chemicals and materials 16%, about 72-74 firms" is not in its cited source.

## 5. Citation and packet corrections

Applied to the repository's copies of the registry and the literature pass in this change (lane C and the master table included), except where noted:

- **FPOM** is Collan, Fullér & Mezei (2009). The registry said "Collan, Fullerton & Luukka".
- **Dickinson et al. (2001)** is DOI 10.1109/17.969428, pp. 518-527.
- **Perlitz, Peske & Schrank (1999)** is *R&D Management* 29(3), 255-270, DOI 10.1111/1467-9310.00135.
- **Borges et al. (2018)**, the centre-of-gravity FPOM, is *Fuzzy Sets and Systems* 353, 111-123, DOI 10.1016/j.fss.2018.03.008. The lane C copy gives a 2017 working-paper title; it is left as read and corrected here.
- **Cooper, Edgett & Kleinschmidt (2004):** cite Part I (*RTM* 47(1), 31-43) for performance figures such as the 60% success rate and 18.4-month time to market. Cite Part II (47(3), 50-59) for portfolio methods and buckets.
- **NewProd's 84%** is split-half cross-validation within the build sample (lane A said "in-sample").
- **The IDEA protocol** asks three questions for an event probability: lowest, highest, best estimate. Its four-step format is for quantities. Showing a base rate before the first round is a PrismOS addition, not part of IDEA.
- **Mitchell, Russo & Pennington (1989)** found that outcome certainty, not temporal perspective, changed explanations. No "about 30% more reasons" figure is in the abstract; the full text is paywalled, so the figure is unverified. Report 31 quotes the 30%; its corrections section now says so.
- **Wong, Siah & Lo:** 13.8% and 6.9% are two estimators on the same data, not a discrepancy.
- **Cooper & Kleinschmidt (1993):** fit had a moderate influence on outcomes in chemicals, not a null effect. No repository copy cites it; the packet's cross-check 2 arrives already corrected.
- **Cooper (1980):** 59.4% counts successes per developed product, not per launch.
- **NewProd is published, not proprietary.** The registry (row 35, residue item A7), lane A and the prism-scoring wiki called its algorithm undisclosed, as does the packet's reverse-engineering plan (§2, kept as received). Cooper printed the equations (1981 Table III, 1992 Table 1) and the conversion (1981 footnote 9); unpublished are the factor-score matrices and the commercial software's data. The registry, lane A and the wiki now say so.
- **CORE back-test:** one outcome test of Cooper's PRISM-era scoring exists (section 3). Registry row 34 and the registry's residue list, item A8, now say so.
- **The Gate 2 evidence:** a full-page render of Cooper (2023) p.86 shows the payoff term S × Ps without Pf. The packet's page crop starts below that line, so it was never evidence for the reading. The owner's ruling (PrismOS applies Pf) stands.
- **Not ingested:** the packet's crops of Tables 1 and 2 carry each other's file names.

## 6. What PrismOS takes

Already shipped:

- **PR #82:** the kill split reads the stage, and a stored Ps model without its table loads as the default.
- **PR #83:** decision snapshots, the probabilities' edit date, and the Recalibration tab's counts.
- **PR #84:** "fitted", not "calibrated"; the two Ps; the Gate 2 note; Tables 1 and 2 in Cooper's wording; the 54.8% comment; the point counts.

In this change:

- **The sources:** the packet's new files, redacted, are in `sources/builder-packet-v2/`. Its corrections are applied to the registry and literature copies. The PDFs are listed in the PDF inventory.
- **Launched-product rows beside Table 1**, in the Estimate Pc dialog and the Success Probabilities calculator. This portfolio's launched product projects come first, counted by their Final post-launch review (k of n, with a percent from 30). PDMA 2012's rates for all industries, chemicals and other materials follow, each with its source. No band, default or Pc is drawn from them, and Pt gets no published row.
- **The Success Screen (Cooper 1992) calculator**, at `/calculators/success-screen` with its method page. It takes each of the nine factors' percentile among new-product projects, reads it as a z-score, and applies the 1992 equation and the 1981 conversion. Results show once all nine are entered, with `SUCCESS_SCREEN_DISCLAIMER` beside the probability. Tests pin the printed cases above, and guards keep it off financial screens and keep "NewProd" to citations and one method sentence.

## 7. Not adopted

- **Gate 2 as printed, behind a setting.** The owner ruled for S × Ps × Pf with a disclosure note.
- **A linear Ps fallback, or the 2026 points as knots** (section 1; report 14).
- **A "NewProd-compatible reconstruction" module, and the 30-item questionnaire as a stored scorecard.** The questions-to-factors step cannot be validated. A stored scorecard waits for the owner.
- **The follow-up reports' "firm-calibrated at 30 projects" tier and "prudent ECV".** The slope spread at 30 is 0.02 to 2.76. An ECV must follow its gate's formula.
- **Archetype priors for chemicals and the 25% development-start prior** (section 4).
- **Per-rater Pc, Pv, Pd and Pf estimates and kill reasons.** Both wait for storage decisions.

## Cross-references

- [14 — Ps Reconstruction](14-ps-reconstruction.md): the table, the line and the 2026 gap
- [31 — Literature Pass](31-literature-pass-2026-12.md): the pass these follow-ups check; its corrections
- [01 — PRISM Scoring Model](01-prism-scoring-model.md): NewProd's lineage and coefficients
- [02 — ECV Financial Models](02-ecv-financial-models.md): Pc, Pt and the gate formulas
- [03 — Stage-Gate Process](03-stage-gate-process.md), [04 — Portfolio Management](04-portfolio-management.md): the 1-in-4 figure
- [11 — Consulting Reports Survey](11-consulting-reports-survey.md): the 60.2% figure
- [30 — Cooper in the AI Era](30-cooper-ai-era-2024-2026.md): CORE and the 2026 Ps examples
- [Cooper equation registry](sources/cooper-equation-registry/REGISTRY.md): every formula in the 116-paper corpus, with the corrections above; NewProd's printed equations are in section 2
