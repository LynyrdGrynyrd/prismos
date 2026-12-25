# RESIDUE — Cooper registry: ambiguous, undisclosed, and discrepant items

Extraction lane, 2026-12-14. Everything here is something the corpus does **not** settle.
Nothing in this file should be implemented as "Cooper" without the owner's explicit ruling.
Companion files: `REGISTRY.md` / `REGISTRY.csv` (51 concept rows originally; 56 after the 2026-12-14 image-only pass, rows 52–56 — see `ADDENDUM-image-only.md`).

## A. Concepts with NO Cooper-published calculation

### A1. Pf — probability of feasibility success
- **What the papers DO say:** ECV 2023, Appendix B (journal p.86) defines it in one line —
  "Pf = probability that Feasibility results will be positive" — and uses it as a multiplier
  in the Gate-2 ECV: ECV = S·Ps − C·Pt·Pf − V·Pd·Pf − D·Pf − F (as printed; see B1).
- **What they do NOT say:** no table, no scoring rubric, no anchor values, no worked example,
  no Delphi example for Pf — anywhere in the 116-paper corpus (grep-verified).
- **Closest available estimation routes in Cooper:** the Modified Delphi procedure
  (ECV 2023 §5.1, described for technical and commercial probabilities) and the Gate-1
  instruction to use a (simplified VBS) scorecard instead of financial analysis.
  Neither is stated by Cooper as *the* Pf method. Any Pf estimator in PrismOS is
  PrismOS-derived and must be labelled that way.

### A2. Pv — probability of validation success
- **What the papers DO say:** defined as a conditional probability — "probability that
  Validation and Testing will be a success, given a successful Development stage"
  (ECV 2023, Appendix B). One worked value: Robo-Picker Pv = 80%, presented as a team
  estimate at Gate 3 and carried into the Gate-4 calculation.
- **What they do NOT say:** no Pv table, no factor scoring (contrast Pt, which has the
  four-factor Table 2 — and note Pt *includes* validation, so Table 2 cannot be split
  into Pd and Pv by any published rule), no formula.
- **Consequence for PrismOS:** Pd is only obtainable as Pd = Pt / Pv, so Pv must be
  estimated first (Delphi is Cooper's prescribed general method). A Pv rubric is
  PrismOS-derived.

### A3. PRISM score → Ps algorithm — NOT DISCLOSED
- Both PRISM papers state an algorithm exists and never print it:
  - RTM 2025 (journal p.53, Table 1 note): "Unlike traditional scorecards that yield
    scores out of 100, Perplexity Pro created an algorithm for PRISM that calculates
    a probability of success from the scores."
  - AI-PRISM (PDMA kHUB 2025, Appendix A): "Perplexity created an algorithm for PRISM
    that calculates a probability of success from the scores."
- No functional form, no coefficients, no worked score→probability pair with enough
  precision to reverse-engineer uniquely. Published aggregates (e.g. RTM Table 2:
  Perplexity-with-PRISM mean probability 71.5%, DeepSeek-with-PRISM 68.6%, over
  13 projects × 10 runs) are validation statistics, not the algorithm.
- PrismOS's existing reconstruction (lookup over published observations + linear
  fallback, with the "algorithm not disclosed" UI disclaimer) remains the correct
  posture. Do not upgrade it to "Cooper's algorithm" on this corpus.

### A4. PRISM combined Ps weighting
- AI-PRISM states the Ps used in ECV is "a weighted average of AI-PRISM and managerial
  scoring" — the weights are never given. Any 50/50 (or other) split in code is
  PrismOS-chosen, not Cooper-published.

### A5. FPOM (ROV, E(A+), success factor) — not a Cooper method in this corpus
- Grep of all 116 extracted texts: **zero** Fuzzy Pay-Off / FPOM hits; every "fuzzy"
  hit is "fuzzy front end". The FPOM formulas in the registry are Collan, Fullér &
  Mezei (2009), sourced from PrismOS's own research wiki, included only because
  PrismOS implements FPOM. Never cite Cooper for FPOM.

### A6. Monte Carlo ECV — no Cooper specification
- Cooper discusses MCS only to criticise it (ECV 2023 §4.4, "Clever but Flawed":
  ignores the stagewise kill option; generates scenarios a manager would never let
  continue; needs probabilistic data on every input). He specifies no distributions,
  iteration count, or output statistics. PrismOS's Monte Carlo design (distributions,
  10K iterations, P10/P50/P90) is PrismOS's own.

### A7. NewProd / DanProd algorithms — proprietary
- ECV 2023 §5.2: NewProd (factor + regression analysis on 200 successes/failures,
  Cooper 1992; Dutch test 83% accurate, Bronnenberg & van Engelen 1988) and DanProd
  exist, but "data and algorithms remain confidential". The Tables 1 & 2 in ECV 2023
  are the published, usable residue of that research programme.
- Added 2026-12-15 (report 32): outside this corpus, Cooper 1981 Table III and 1992 Table 1
  print the equations, and 1981 footnote 9 the score-to-probability conversion. Unpublished
  are the factor-score matrices and the commercial software's data.

### A8. CORE consensus rule — narrative only
- The CORE kHUB article (2026) reports means, SDs, correlations and an exploratory
  factor analysis, plus the 65-point TPS cut-off. It defines no consensus function
  (no agreement band, no agreeing-model averaging rule). PrismOS's CORE rules
  (agreement band, consensus = mean of agreeing models) are PrismOS conventions,
  as its own docs already state.
- **Outcome back-test (added 2026-12-15):** one outcome back-test exists — the
  CORE paper tests TPS classification against 20 known project outcomes
  (12/20 = 60% correct, equal to always predicting a kill; Fisher p = 0.65).
  No paper back-tests the Ps conversion itself against outcomes; for Ps,
  validity in the corpus still means inter-model agreement, never calibration.

### A9. Stage-Gate-TD scorecard combination rule
- RTM 2006 (pp.28–29): gatekeepers score 0–10 per criterion and "the resulting scores
  are then combined to yield an overall project attractiveness score" — the article
  prints the criteria (Figure 4) but no weights and no combination arithmetic.

## B. Discrepancies inside the sources (flagged, NOT corrected)

### B1. Gate-2 ECV: S term appears to lack Pf (ECV 2023, Appendix B, journal p.86)
- As printed/rendered: ECV = S·Ps − C·Pt·Pf − V·Pd·Pf − D·Pf − F.
  Every cost term carries Pf; the payoff term S·Ps does not. Logically, Pf × ECV_G3
  would give S·Ps·Pf. Suspected typesetting omission — but it is what the paper
  prints, so the registry records it as printed. **Needs a ruling before coding:**
  implement as printed, or implement the logically consistent S·Ps·Pf form
  (which is what PrismOS currently documents) and note the deviation.
- **Confirmed at 300 dpi, 2026-12-15** (`EXACT-READINGS-2023.md` §4): the S·Ps term has no Pf;
  the Pf opening the next printed line belongs to the V·Pd·Pf term.
- **Ruling, 2026-12-15 (owner):** keep the consistent form S·Ps·Pf and note the deviation
  where the formula is coded (`modules/financials/model/financial-calculator.ts`) and in
  `docs/reference/prism-formulas.md`.

### B2. Table 1 note vs Table 1 cells (ECV 2023, journal p.83)
- Note under Table 1: "The average probability of success is 54.8%."
  The 54.8% note is not the mean of the nine cells (40.5%). Table 1's cells are
  additive on a probit (or t(186)) scale to within rounding (max deviation
  0.051 pp), and 54.8% equals the t(186) CDF at the NewProd model constant ratio
  0.33/2.73 (54.80%). Inference (labelled as such): 54.8% is probably a model
  output — the converted constant — not an observed base rate. Do not cite it as
  a base rate, and do not encode 54.8% as the table average.

### B3. Table 2 "5 factors" vs four factors (ECV 2023, journal p.83)
- Table 2's instruction box: "take the Mean Score across the 5 factors (1-10)".
  The table lists exactly four factors (Technical Gap, Project Complexity,
  Technology Skill Base, Availability of People & Facilities) and the body text
  says "the mean 1–10 score across all four". The equation's anchors
  (1→14.5, 4→41.5, 7→68.5, 10→95.5) are consistent with the printed equation
  regardless of the count wording. Registry uses four.

### B4. Robo-Picker Gate-5 ECV arithmetic (ECV 2023, journal pp.79–80)
- Paper: after validation, Pc "revised upward to 80%; the ECV at Gate 5 was now
  $6.1M". On the paper's own inputs, Gate-5 ECV = $8M × 0.80 − $0.5M = **$5.9M**.
  Gates 3 ($1.1125M) and 4 ($2.74M) check exactly; Gate 5 does not. Use Gates 3–4
  as test fixtures only; the $6.1M figure is unresolved (changed S, changed Pc, or
  a slip — the paper does not say).

### B5. Pc interpolation between anchors — unpublished
- Table 1 gives Pc only at Product Advantage / Leverage scores of 0, 5, 10.
  Cooper gives no rule for intermediate scores (e.g. 7). Bilinear (or any)
  interpolation in PrismOS is PrismOS-derived and must be labelled as such.

### B6. Two different "ECV"s and two different "C"s
- ECV: gate-specific decision-tree form (ECV 2023) vs simplified one-stage form
  ECV = Ps × PV − (D + C) (both PRISM papers). Both are Cooper's, in different
  papers, for different contexts. Screens must say which they compute.
- C: Stage-5 cost only (ECV 2023) vs total project cost (Agile ECV article).
- Ps: chain product Pc × Pt (ECV 2023) vs PRISM-estimated probability (PRISM
  papers). PrismOS already separates these fields; the registry confirms the
  separation is required by the sources, not optional.

### B7. Discount-rate conventions differ by instrument
- ECV's S: discounted at the **risk-free** rate; Cooper rejects risk-adjusted
  discounting as a method (ECV 2023 §4.3). But the VBS Reward item anchors its
  NPV sub-item at a "risk-adjusted discount rate" (VBS Table 2, journal p.176).
  Both are as published; do not harmonise them silently.

### B8. NPVI window: "last 3 (or 5) years"
- The Coming AI Wave footnote defines NPVI over "the last 3 (or 5) years";
  Strategies to Improve Portfolio Management (2024) uses "the last five years"
  (study value 22%, typical 25–32%). PrismOS must state its chosen window.

### B9. VBS Winning-factor weights sum to 0.999
- Table 2 (journal p.176): 0.307 + 0.234 + 0.200 + 0.136 + 0.062 + 0.060 = 0.999.
  Rounding in the printed table. Registry records the printed values; any
  renormalisation in code should be disclosed in a comment.

### B10. RM-Factor printed in two forms (not a discrepancy)
- Agile ECV main text: RM = ¼ × (1−P) / (1 − P^(1/4)); Appendix A: RM = ¼ ×
  [(P − 1) / (P^(1/4) − 1)]. Algebraically identical. Recorded so a future
  extractor does not "discover" a conflict.

## C. Corpus limitations

- ~~**Image-only PDFs (text layer ≈ empty, not grep-searchable):** the 5th Generation
  Stage-Gate paper (IEEE EMR; two identical copies in agile-stage-gate/ and
  artificial-intelligence-in-npd/, 14-byte text extraction) and the AI Revolution
  book chapter (34-byte extraction). Any formulas unique to those two papers are
  **not** covered by the grep sweep and would need a page-image read pass.
  (The 5th-Gen paper's topic is process generations, and ECV 2023/PRISM papers
  cover the probability material, but that is an inference, not a verification.)~~
  **CLOSED 2026-12-14:** page-image vision pass completed — 5th Generation
  Stage-Gate 14/14 pages, AI Revolution chapter 34/34 pages read (identical
  duplicate read once). Findings in `ADDENDUM-image-only.md`; five new concepts
  appended to the registry as rows 52–56. No new probability formula, no PRISM
  algorithm/weights, and no Pf/Pv calculation in either document, so §A1–A4 stand.
  The struck text above is retained as history.
- ~~Short/partial extractions: "Winning With New Products: Doing It Right"
  (978 bytes), "Innovation & Technology Strategy — Three Elements" (1,253 bytes),
  "How Agile Works" (2,041 bytes) — scanned pieces; grep coverage is partial.~~
  **CLOSED 2026-12-14:** same vision pass read all three in full (8/8, 5/5, 13/13
  pages; 74/74 across the five documents). Winning yielded registry rows 53 and
  56; the other two contain no equations/calculation methods (see addendum).
  The struck text above is retained as history.
- Duplicate files across categories (same content, multiple category folders)
  were counted once: 116 distinct PDFs, 119 manifest URL rows verified, plus
  failures recorded in FAILURES.txt (2 site-side file:// links, 1 server-broken
  en-dash PDF) — unchanged from the download pass; nothing was re-downloaded.
- Journal page numbers are as printed on the PDF pages; where a PDF is an
  unpaginated manuscript/kHUB printout, the registry cites PDF pages instead
  and says so.
