# Reverse-Engineering Cooper's PRISM Ps Function — Harvest, Identifiability, and Fitting Plan

**Status of the claim, stated once and plainly:** the target is a *defensible PrismOS-derived reconstruction consistent with every published (score → Ps) point* — not a recovery of the actual Perplexity-built algorithm. That algorithm has never been printed: the kHUB paper's Appendix A says only "Perplexity created an algorithm for PRISM that calculates a probability of success from the scores" (AIPRISM.pdf, PDF p.12), the RTM paper repeats it ("Perplexity Pro created an algorithm…", journal p.53), and the CORE paper (Oct 2026) still calls it "empirically derived algorithms (not shown)". Nothing below changes that. What the harvest *does* show is that the published outputs are so tightly structured that a reconstruction can be pinned to within ~±1pp across the entire observed range — for the 2025 regime.

Data: `ps-datapoints.csv` in this folder (30 rows). All figure values were read from rendered page images, not pdftotext.

---

## 1. The harvest — what the published record actually contains

**30 rows total**, in four richness tiers:

| Tier | Count | Contents |
|---|---|---|
| Individual points with total score **and all 7 criterion scores** | **23** | Project XXX: 6 managers + AI-PRISM (kHUB Fig.1); Robo-Crop: TAM (RTM Fig.2) + 5 AI runs (RTM Fig.4); SuperFlo IoT Pump: 5 AI runs (IEEE EMR Table 1); SmartFlo: 2 assessments (2026, Tables 7–8) |
| Aggregate rows with criterion scores (means of raters/runs) | 4 | XXX managers' average (76.0→70.6), Robo-Crop evaluator mean (74.0→68), Robo-Crop AI mean (74.1→68.3), SuperFlo AI mean (70.1→63.4) |
| Aggregate validation statistics, no scores | 3 | 13-project means: Perplexity Ps 71.5% (SD 5.7), DeepSeek 68.6% (SD 5.0); CORE 36-project mean TPS by model (Claude 62.5 … DeepSeek 72.5), no Ps |
| Points with all **20 sub-scores** | **0** | **No worked example anywhere in the corpus publishes sub-scores.** The 20 sub-questions and their weights are printed (kHUB Table 3: main weights PA 2.8, MA 1.8, LMS 1.4, LTS 1.4, CNL 1.4, TF 0.8, EF 0.4, summing to 10; sub-weights sum to 10 per criterion), but every example stops at criterion level. Sub-score-level reconstruction is impossible from the published record, full stop. |

**Findings the repo did not have:**

1. **Ten run-level points are new.** The repo's reconstruction (`docs/research/14-ps-reconstruction.md`, `ps-model.ts`) fits 11 points from kHUB Fig.1 + RTM Fig.2. It does not use RTM **Figure 4** (5 AI runs on Robo-Crop, decimal Ps: 78.3→73.4, 74.3→68.6, 73.5→67.5, 69.8→63.1, 74.6→68.9) or the **IEEE EMR paper's Table 1** (the earlier SuperFlo IoT Pump version of the study: 5 runs, 71.7→65.3, 73.8→67.9, 66.4→59.0, 69.4→62.6, 69.1→62.2, each with full criterion scores). The EMR paper (DOI 10.1109/EMR.2025.3559770) is a distinct publication from the RTM/kHUB pair and appears nowhere in the repo's fitting set.
2. **Three of the repo's 11 points are duplicates.** ROB, LEC and RW have *identical criterion vectors and identical (score, Ps)* in kHUB's "Project XXX" and RTM's "Robo-Crop" — the same scoring carried across papers under two project names. Distinct 2025-era points: **17**, not 18–21.
3. **The 2025 line survives the new data almost exactly** (see §4): on the 17 strict distinct points the repo's stored linear option has RMSE **0.332pp** (max err 0.77) — *better* than on its own fitting set (0.505). Whatever Perplexity's algorithm is, over scores 66–92 its 2025 behaviour is, to within rounding, a straight line.
4. **The 2026 points are a different regime, and the papers hint why.** SmartFlo at TPS 71.26 → Ps 80.3% and 74.88 → 86.7% sit 15–18pp above the 2025 line. Both assessments were made *just before Gate 2 / end of Stage 1*, and the Table 7 text frames 80.3% as "a much higher-than-average success rate **at this point**". Two live hypotheses, not separable with n=2: (a) the algorithm was revised in 2026; (b) the conversion is **stage-conditioned** (Ps = probability of *eventual* success given survival to the current stage rises as stages are cleared — which would make a single score→Ps function the wrong object entirely, and would align PRISM with the ECV chain where later-gate Ps is conditional). Any fit that pools 2025 and 2026 points without a regime/stage term is misspecified.
5. **Weights may not be universal.** The CORE paper's Table 1 note states the criterion weights "differ by project type" and are "not shown" for that study. The kHUB Table 3 weights reproduce the published totals to rounding (e.g. TAM/XXX: Σ wᵢcᵢ = 80.6 ≈ 81), so they are right for the 2025 examples — but a reconstruction fitted on them inherits that caveat.

**Not harvestable:** the 13-project validation study publishes per-project Ps only as unlabeled scatter points in a Perplexity-vs-DeepSeek plot (regression y = 0.9254x + 0.0796, R² = 0.968) with no scores attached — it validates cross-model agreement, not the score→Ps map, and cannot be digitised into fitting points. One outcome back-test exists: the CORE paper tests TPS classification against 20 known project outcomes (12/20 = 60% correct, equal to always predicting a kill; Fisher p = 0.65). No paper back-tests the Ps conversion itself against outcomes (the 13 projects' real results are never reported); for Ps, validity in the corpus still means inter-model agreement, never calibration. That distinction must survive into any PrismOS claim.

---

## 2. NewProd (1979+) — a different animal; reconstruction is the wrong frame

From Lane A (verified there) and the Co-Scientist cross-check:

- **Functional form:** factor analysis of 77 candidate success/failure items on ~200 industrial products → a set of underlying dimensions; a **discriminant function** on those dimensions classifying success vs. failure. Reported performance is **~84% correct classification** (in-sample; via Sharma & Mahajan 1980's review), independently replicated at 84% by Bronnenberg & van Engelen (1988) on Dutch data — who warned the prediction variance was too large for confident use except in clear-cut cases, and whose per-factor threshold/veto variant classified 18/19 on a sample of 19.
- **Coefficients:** no reusable printed coefficient set exists in the accessible published record. Lane A's verdict: the lineage's algorithm is "effectively proprietary in practice" — NewProd was commercialised (and its descendants DanProd likewise), and what the journals publish is the factor structure, the classification accuracy, and outcome base rates (Cooper 1980: per 100 developed products, 21.9% killed pre-launch, 18.7% commercial failures, 59.4% successes), not a fittable equation.
- **Frame check:** NewProd answers a *classification* question (will this product succeed?) from *measured project characteristics*; PRISM answers a *calibration-shaped* question (map an expert scorecard total to a probability) where the inputs are judgements, not measurements. Reconstructing NewProd would mean re-running discriminant analysis on the original ~200-case dataset, which is not published. **The transferable assets from NewProd are methodological, not numerical:** (i) discriminant/logistic structure on a small factor set is the historically validated shape for score→outcome models in this field; (ii) Bronnenberg & van Engelen's threshold/veto rule is a published, citable alternative to pure averaging for scorecards; (iii) its 84%-classification-not-calibration history is exactly why PrismOS's "relative index, not calibrated probability" disclaimer is the honest label. PRISM reconstruction (§§3–5) is a function-fitting problem on published input/output pairs; NewProd is not, and the plan treats it only as prior/method evidence.

---

## 3. Candidate model families and identifiability — the honest arithmetic

Effective sample: **n = 17 distinct 2025-era points** (score range 66.4–92, Ps range 59–90), of which 17 carry criterion vectors (13 distinct criterion vectors after cross-paper duplicates). Aggregates excluded from fitting (they are means of Ps, per the repo's own argument, corroborated by the SuperFlo text: "63.4%—calculated as the average of AI-PRISM's five [runs]"). The 2 SmartFlo points form a separate regime (n=2: nothing is fittable; they are a *detection* of regime change, not data for a second curve).

| Family | Parameters | n vs. params | Verdict |
|---|---|---|---|
| Linear on total score | 2 | 17 vs 2 | **Identified, and empirically near-perfect** (RMSE 0.32). The default reconstruction. |
| Logistic on total score (Ps = 100/(1+e^(−k(x−m)))) | 2 | 17 vs 2 | Identified but **worse** — see §4. The observed map has no visible S-curvature in 66–92; forcing asymptotes at 0/100 bends the fit where there are no data. Keep as a bounded-behaviour variant, not the primary. |
| Power / anchored variants (repo tried these) | 2–3 | 17 vs ≤3 | Identified; no evidence they beat linear in-range; anchoring at (0, ~5) and (100, ~95) is extrapolation theatre — there are **no published points below 66.4**, so all low-end behaviour is assumption, and must be labelled as such in-product. |
| Linear/logistic on 7 criterion scores | 8 (7 weights + intercept) | 13 distinct criterion vectors vs 8 | **Formally fittable, practically underdetermined.** Criterion scores in the published examples are highly collinear (good projects score well on everything), and Environmental Factors is 9.0 in 10 of 18 criterion rows — its coefficient is essentially unidentified. An OLS fit (§4) returns RMSE 0.18 in-sample, but that is overfitting arithmetic, not information: it cannot be distinguished from "Ps is a function of the weighted total" because the examples barely vary the criterion *mix* at fixed total. The two candidate structures (function of total vs. free criterion weights) are **observationally equivalent on this dataset**. Do not ship criterion-level coefficients as if estimated. |
| Isotonic regression / lookup refinement | ~n knots | — | Defensible as *interpolation bookkeeping* (the repo's lookup default), and with the 10 new points the knots get denser in 66–79. It is not a model of the algorithm; its advantage over the line (RMSE 0.21 on the old set) is mechanical — several points are knots. Keep as the faithful-reproduction option, labelled as interpolation over published points. |
| Symbolic regression (PySR etc.) | unbounded | 17 points | **Underdetermined by construction.** With n=17 and one effective input, PySR will rediscover the line (or a numerically equivalent rational function) and dress it as discovery. Its legitimate use is narrow: testing whether *any* simple closed form in (total, stage, regime) beats the line out-of-sample once stage/regime data exist. Running it now produces false precision. The Colab plan (§5) includes it as a *guarded* step with complexity caps and LOO gating. |
| Two-regime / stage-conditioned model | ≥4 | 17 + 2 | The scientifically interesting family — and currently **unfittable**: 2 points cannot pin a second curve or a stage shift. It is a hypothesis to design data collection around (§5, step 0), not a fit to run. |

**Identifiability bottom line:** the published record identifies exactly one thing well — a 2-parameter map from total score to Ps for the 2025 examples, in the range 66–92. Everything richer (criterion weights in the conversion, sub-score effects, curvature, floor/ceiling behaviour, stage conditioning) is underdetermined by the published data, and any deliverable that presents such parameters as recovered fact would be fabrication. The reconstruction's credibility comes from saying so.

---

## 4. PRELIMINARY feasibility check (run 2026-12-15, local, on the harvested CSV)

Label: **PRELIMINARY** — a feasibility check on the harvest, not a result to ship.

Fitting set — **two conventions, never mix them:** (a) **17 strict distinct points** (individual runs only; aggregates and 2026 points excluded; cross-paper duplicates collapsed); (b) **18 points** = the 17 plus the published kHUB AI-PRISM mean-of-runs column (78.8→74.0). The earlier refit in this section in fact used 16 points (AMB dropped) and is superseded.

| Model | Fit | In-sample RMSE | Max \|resid\| | LOO RMSE |
|---|---|---|---|---|
| **Repo stored linear option** Ps = 1.2255·score − 22.56 | (repo's, OLS on its original 11 rows, which count ROB, LEC and RW twice) | 0.332 pp on the 17 strict | 0.77 | — |
| OLS linear refit, 17 strict distinct points | Ps = 1.2181·score − 21.98 | 0.327 pp | 0.85 | — |
| OLS linear refit, 18 points (incl. kHUB mean column) | Ps = 1.2180·score − 21.97 | 0.318 pp | — | — |
| 2-parameter logistic on total | k = 0.0627, midpoint 61.45 | 0.94 pp | 2.83 | 1.20 |
| Criterion-level OLS (7 + intercept) | coefs ≈ [3.22, 2.24, 1.55, 1.83, 1.90, 0.80, 0.41], b = −20.63 | 0.18 pp (in-sample only — overfit, see §3) | — | not meaningful at this n/p ratio |

Readings:
- The ten new points (RTM Fig.4 + EMR Table 1) fall on the repo's existing line to within 0.8pp worst-case. **The harvest's main effect is to strengthen, not revise, the current reconstruction** — the refit lines (17 strict: 1.2181, −21.98; 18 points: 1.2180, −21.97) are within noise of the repo's (1.2255, −22.56). The lookup table is the operative Ps model; the linear option exists in the model config and in `calculatePs` but is dormant — no screen selects it and it never engages as an automatic fallback; do not describe it as a fallback. Optionally refit the stored linear option on the 17 strict points and note the expanded provenance.
- The logistic's failure is informative: Perplexity's algorithm, whatever it is, does **not** behave like a squashed sigmoid over the observed range. Combined with integer-Ps rounding in the manager examples and 0.1-precision in the AI runs, the outputs are consistent with a *linear map + rounding*, or a lookup table built from one.
- Criterion-level coefficients land suspiciously close to (linear slope × published criterion weights) = [3.43, 2.21, 1.72, 1.72, 1.72, 0.98, 0.49] — exactly what you'd expect if Ps depends on the scores *only through* the published weighted total. This is weak positive evidence for the total-score-only structure, and simultaneously proof the dataset can't separate the two structures (§3).
- The 2026 SmartFlo points under the 2025 line: predicted 64.8 / 69.2 vs. stated 80.3 / 86.7 — residuals +15.5 / +17.5pp, ~50× the 2025 RMSE. No refit should chase them; they are the regime/stage question (§1.4), and with n=2 the correct treatment is a flagged regime indicator in the data model, not a second curve.

---

## 5. Validation strategy and the Colab plan

### Validation strategy (applies to any candidate)
1. **Leave-one-out on the harvested points** is the primary metric (n is too small for a holdout split); report LOO RMSE and LOO max error, not just in-sample R². Gate: a candidate must beat the incumbent line's LOO (≈0.35pp on the expanded set) to displace it — complexity must pay rent.
2. **Sanity constraints, checked mechanically:** monotonic non-decreasing in total score; bounded to [0, 100] after clamping, with clamping events reported (a model that needs clamping inside 50–100 is misbehaving); behaviour at prose anchors — Cooper's text says a Ps of "50% or 60% is good, given that the typical success rate at this point in the new product process is 30%" (EMR paper), and the scorecard's own lookup bands in the repo's methodology pages (e.g. 75–100 "Strong GO") should not produce absurd Ps under the candidate.
3. **Regime discipline:** fit and report 2025 and 2026 separately, always. A pooled fit is a known-misspecified model.
4. **Aggregate consistency checks:** predict the four aggregate rows from their criterion/total means and confirm the prediction lands within ~1pp of the printed mean Ps (it will, if aggregates are mean-of-Ps and the map is near-linear — a genuine, if weak, out-of-sample-ish check, since aggregates were not fitted).
5. **Duplicate discipline:** identical (score, Ps) pairs appearing in multiple papers count once. Rater identity is not a random effect we can estimate at this n — note it, don't model it.

### What additional data would change the answer
- **More published worked examples, especially below score 66 and above 92** — the entire floor/ceiling shape is currently assumption. One published example in the 40s would do more than any algorithm.
- **The stage/regime question resolved:** any 2026+ example at a *late* stage, or a 2025-style example at Gate 2, would separate "algorithm changed" from "stage-conditioned". Failing that, a direct statement in a future Cooper piece.
- **Sub-scores for even one worked example** — would make the sub-score tier fittable for the first time.
- **The firm's own resolved projects (Lane E's route):** 30–60 completed projects with PRISM scores at gate time and known outcomes would let PrismOS fit *its own* logistic calibration (score → observed frequency) — a different and ultimately more defensible object than imitating Perplexity's map, and the only route to a Ps that is calibrated against reality rather than against another model's outputs. This is the strategic answer; the reconstruction is the bridge.
- **Cooper's 13-project dataset** (scores + both models' Ps per project, which exists in his files but is published only as a scatter) — would triple the criterion-level n overnight. Worth one polite ask via PDI; not obtainable from the literature.

### Google Colab notebook plan
One notebook, `prism_ps_reverse_engineering.ipynb`, reading `ps-datapoints.csv` as its only input (upload or mount from Drive):

0. **Ingest & audit** — pandas load; parse criterion vectors; assert the tiering (individual / aggregate / regime flags); collapse duplicates; print the n-by-tier table. No fitting before this cell passes.
1. **Baseline reproduction** — score the repo's current models (lookup interpolation, stored linear option 1.2255/−22.56 — dormant in the app, not a fallback — deprecated 1.29/−27.61) on the expanded set; per-point residual table. (Reproduces §4's headline locally.)
2. **Total-score families** — scikit-learn / scipy: OLS linear, logistic (curve_fit), isotonic regression (`IsotonicRegression`), monotone spline (optional); LOO-CV loop for each; constraint checks from §5.2 as assertions. Output: comparison table + residual plots.
3. **Criterion-level probe (guarded)** — ridge-regularised linear model on the 7 criteria with LOO; report how LOO degrades vs. the total-score line (expected: it does not beat it) and the coefficient-vs-(slope×weights) comparison. Purpose is to *demonstrate* underdetermination, not to produce weights.
4. **Symbolic regression (guarded)** — PySR (`pip install pysr`, Julia backend) on total score only, complexity cap ≤ 9, operators +−×÷, LOO-gated acceptance: a discovered expression is reported only if its LOO beats the line's. Expected outcome per §3: it returns the line. The cell exists so the question is answered by experiment, not assertion.
5. **Regime analysis** — fit 2025-only; score the 2026 points as residuals; plot. No 2026 fit (n=2). Output: the regime-gap figure for the builder packet.
6. **Forward-calibration scaffold (the Lane E bridge)** — a template logistic-regression cell that takes a user-supplied CSV of *resolved* projects (score at gate, outcome 0/1) and fits a Platt-style calibration with Brier score and calibration curve — inert until such data exist, but it defines the data schema PrismOS should start logging today (project, gate, PRISM total + criteria, Ps shown, outcome, date).
7. **Report cell** — auto-generates a one-page markdown summary (fits, LOO table, constraint checks, regime note) with the mandatory framing: "PrismOS-derived reconstruction, consistent with all published points as of [date]; not Cooper's or Perplexity's algorithm."

Libraries: pandas, numpy, scipy, scikit-learn, matplotlib, pysr (step 4 only). Runtime: minutes on a free CPU tier for steps 0–3, 5–7; PySR is the only step that benefits from a paid tier, and it is explicitly the least important step.

---

## 6. Bottom line for the builder

- Keep the repo's lookup table as the operative Ps model (the linear branch in `calculatePs` is dormant/unselected — no screen selects it and it is not an automatic fallback); optionally refit the stored linear option on the expanded 17 strict points (1.2181·score − 21.98; or 1.2180·score − 21.97 on the 18-point convention — state which) and update the provenance note to include RTM Fig.4 and the EMR Table 1 — the reconstruction is now supported by 17 strict distinct points across **three** papers, not 11 across two.
- Add the two SmartFlo points to the data model as a flagged 2026/stage regime — visible in the UI's honesty copy ("2026 examples run 15–18 points higher; the conversion may be stage-dependent"), never pooled into the fit.
- Do not fit or ship criterion-level or sub-score-level conversion parameters: the published record cannot identify them (§3), and the one worked example with sub-scores does not exist.
- Start logging resolved-project outcomes against gate-time PRISM scores now (§5, step 6 schema). The reconstruction imitates Perplexity's outputs; only outcome data can ever make Ps *true*.
