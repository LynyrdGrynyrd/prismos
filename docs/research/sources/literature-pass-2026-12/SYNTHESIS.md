# Cross-Lane Synthesis — Innovation / NPD Literature Pass for PrismOS
15 Dec 2026. Five lanes, 96 sources (A: 18 peer-reviewed success-factor/probability; B: 19 process critiques/alternatives; C: 20 portfolio science; D: 20 industry benchmarks; E: 19 forecasting/calibration). Lane files: `lane-A-*.md` … `lane-E-*.md` with matching `*-sources.csv`. Read alongside the Cooper registry (`docs/research/sources/cooper-equation-registry/` in this repo; path adjusted on ingest) and the exact-readings file for Claude Code.

## 1. Contradictions — read these first

1. **Table 1's shape is contradicted by Cooper's own earlier data.** Kleinschmidt & Cooper (1991) found innovativeness–success is **U-shaped**, not the monotone familiarity gradient Table 1 (and any bilinear interpolation over it) assumes. Meta-analytic effect sizes also can't reproduce the table's swing: product advantage r ≈ .48, synergy/leverage r ≈ .31 (Henard & Szymanski 2001; Evanschitzky et al. 2012). The 3.1% and 88.5% cells are model-extrapolated endpoints, not observed rates. → *Builder: if `pcFromTable()` interpolates, label the surface PrismOS-derived and consider capping/flattening the extremes; do not present interpolated Pc as Cooper data.*
2. **Strict gate enforcement hurts exactly the projects ECV is for.** Sethi & Iqbal (2008, J. Marketing, n=120): rigid gate criteria → learning failure → worse performance for novel products; Conditional Go does not mitigate. → *Gate rigidity should scale with novelty; and the app's Conditional Go needs a real conditions field (UX review found none).*
3. **PrismOS's shipped benchmark defaults vs. industry data (Lane D):** Kill-rate band 30–50% is inverted for development projects (APQC average kill 20.3%, top quartile 5.0% — the band only fits an ideas denominator). *(Corrected 2026-12-15:)* Bucket targets are shares of resources remaining; the 45/35/15/5 values are demo seed data, not app defaults. The app's hit-rate bands are >50% strong / 30–50% / <30%, and its TTM tile carries no target. Against the ~70/20/10 practitioner norm in resources, the demo bucket split is still novelty-heavy; launched-product success is 61% (PDMA CPAS 2012) and 53.2% of projects entering Development succeed (Edgett 2011); observed average TTM is 18.4 months. *(Denominators corrected 2026-12-15, report 32.)* → *Fix definitions first, then numbers.*
4. **Summed portfolio ECV is systematically biased under interdependence.** Blau et al. (2000): portfolio value ≠ Σ standalone values with platform sharing/cannibalization; Carazo et al. (2010): scoring/ranking assumes independence and can't enforce multi-constraints. → *The scenarios optimizer should do constrained multiobjective selection over a dependency matrix and show a Pareto set, not crown a single "optimal" portfolio.*
5. **PI is used outside its validity conditions.** Lorie & Savage (1955): PI ranking is optimal only for divisible projects under a single constraint — PrismOS applies it to indivisible projects under many. Loch, Solt & Bailey (2008): ECV/PI/Monte-Carlo machinery is valid under foreseen uncertainty, not unforeseeable (radical) projects — where Lane B's effectuation/discovery-driven logics apply instead.
6. **"More uncertainty ⇒ more option value" is false in general.** Huchzermeier & Loch (2001): across five R&D uncertainty types, variability can *reduce* flexibility value when uncertainty resolves after decisions lock. Adner & Levinthal (2004): sequential investment alone is not a real option — gate continuation ≠ option exercise. FPOM specifically: original Collan et al. (2009, JAMDS — not the EJOR citation that circulates) can return a **negative** real option value via the possibilistic mean; COG-FPOM (Borges et al.) fixes it — as literature. *(Corrected 2026-12-15: the earlier claim that this explains a live app anomaly is withdrawn. As implemented (Collan et al.'s case formulas), FPOM cannot return a negative ROV for ordered inputs; when every outcome is positive the ROV equals the possibilistic mean by construction. Lane C's point about the 2009 formulation stands as literature only, not as a diagnosis of the app.)*

## 2. Corroborations — Cooper holds up here

- **Product advantage is the #1 driver — consensus.** Three independent meta-analyses/study lines (Henard & Szymanski; Evanschitzky et al., 233 studies; Maidique & Zirger) plus Nielsen BASES's ~15× product-performance effect (FMCG caveat). Table 1's column factor is safe.
- **Base rates check out.** Launched-product success ~58–60% across PDMA waves (1990–2003); every empirical study since 1977 puts launched failure ≤40% (Castellion & Markham 2013). Cooper's 54.8% Table 1 note and Stevens & Burley's 1997 stage curve (~60% of launches) sit inside the band; the demo portfolio's 57% average Ps is realistic.
- **NewProd's ~84% classification accuracy was independently replicated** (Bronnenberg & van Engelen 1988, Dutch data) — but it is classification, not calibration; it supports, not weakens, the app's Ps disclaimer.
- **No spend→performance correlation** (BCG and PwC independently) — supports ECV/PI-style value ranking over budget-based allocation.
- **A formal process remains best practice** (Kahn et al. 2012) — "Stage-Gate is dead" is not the scholarly consensus; modified regimes are the norm, and strategy ranks above process.

## 3. Gaps — confirmed field-wide, not Cooper-specific

- **No published Pf estimator exists. No published conditional Pv model exists.** (Lane A, targeted search of the top venues.) Published models predict end-state success only. Cooper's Pd = Pt/Pv is unreplicated bookkeeping.
- **No modern stage-by-stage base-rate table for general corporate NPD.** Pharma has one (Wong et al.: LOA 13.8% from Phase I; transitions 66.4/58.3/59.0); general NPD's only curve is Stevens & Burley (1997).
- **No peer-reviewed benchmark exists against which to grade PRISM's undisclosed Ps algorithm**; ML NPD predictors don't transfer across contexts (Yoo et al. 2023: 84.5% technical / 71.3% commercial on one national programme, no portable coefficients).
- **Strategic buckets have no causal test** — only correlational benchmarking (Best 41.4% vs Worst 15.4% usage), theory (Chao & Kavadias 2008; Hutchison-Krupat & Kavadias 2015), and a warning that bucket UIs bias users toward naïve even spreads (Fügener et al. 2025).
- → *Consequence: Pf/Pv credibility can only come from the firm's own data. Boer (2003) is the citable precedent: stage probabilities sourced from the firm's historical gate database. A PrismOS that logs gate outcomes and back-fits its probability defaults is not a workaround — it is the literature's only route.*

## 4. The estimator design the evidence supports (Lane E, buildable)

1. **Base rate first, required** — show the reference class (stage curve / firm's history) before any judgement is entered. RCF field evidence: UK overruns 38% → 5% after mandate (Park 2021).
2. **~1 hour of calibration training** in-app (GJP: ~10% accuracy gain; teams beat individuals by ~23%).
3. **IDEA-protocol elicitation** (investigate–discuss–estimate–aggregate) rather than Cooper's looser Delphi; Delphi beats averaging but has no consistent edge over other structured procedures; prediction markets are *not* an evidence-backed upgrade (never beat Delphi in lab tests).
4. **Premortem as a feeder step** — with the honest claim (outcome certainty, not temporal perspective, changed explanations, which were longer and more episodic; no percentage is verified; Mitchell, Russo & Pennington 1989), not the misquoted "30% more accurate". *(Corrected 2026-12-15, report 32.)*
5. **Performance-weighted experts (Cooke Classical Model)** once 8–15 seed questions with known outcomes exist — beat equal weighting out-of-sample in 26/33 studies (p = .001). Seeds = the firm's own resolved projects.
6. **Permanent per-rater scoring** (Brier) — intervals as stated are overconfident (90% intervals capture truth 36–50%); elicit, score, feed back.
7. **Ps substitute:** a score→probability mapping fitted on resolved projects, with its Brier score displayed in-app. Transparent and self-correcting beats undisclosed and static.

## 5. Process adds Cooper lacks (Lane B)

- **Discovery-driven planning** (McGrath & MacMillan): assumptions register + reverse income statement bound to gates; pairs directly with ECV. (Method proposal, untested — label as such.)
- **Open gate outcomes** (Grönlund et al.): license-in/out, spin-out, sell — beyond Go/Kill/Hold/Recycle.
- **Parallel-trials mode** (Lenfle & Loch) for high-uncertainty projects.
- **Novelty-scaled gate templates** (Sethi & Iqbal): rigidity proportional to familiarity, the opposite of one-size gates.
- Hybrid Agile–Stage-Gate benefits are **contested/domain-dependent** (positive in manufacturing cases; negative speed/cost association in software, Bianchi et al. 2020) — app copy should say so.

## 6. Verification caveats

- OpenAlex and Crossref both rate-limited (HTTP 429) mid-pass; lanes stopped on those providers per protocol and verified DOIs via publisher/journal pages instead. Four Lane C DOIs remain unverified and are flagged in its files (Cooper et al. 2004; Perlitz et al. 1999; Borges et al. 2018; Lorie & Savage 1955) — one doi.org click each before citing in the repo. Lane D figures taken from summaries of paywalled reports are graded down per entry. Numbers sourced from secondary recountings are flagged **[reported]** in Lane A.
- Klein's premortem "30%" claim is corrected above; treat other pop-management statistics in the app with the same suspicion until traced.

## 7. Suggested builder order of operations

1. Fix benchmark definitions/values (Lane D table) — cheap, high trust impact.
2. Reconcile the two-Ps problem and three ECV formulas (UX review) before adding any new math.
3. Implement Tables 1/2 as guided pickers with the U-shape/extremes caveats attached (§1.1).
4. Add gate-outcome logging now — it is the seed asset for the Classical-Model weighting and fitted Ps that the literature says are the only defensible estimators (§3, §4).
5. Dependency-aware optimizer as the v2 portfolio work (§1.6). *(Corrected 2026-12-15, report 32: no CoG-FPOM fix is needed, since PrismOS's FPOM cannot return a negative ROV for ordered inputs.)*
