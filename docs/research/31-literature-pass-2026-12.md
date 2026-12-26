# Literature Pass Beyond Cooper: What It Confirms, Corrects and Suggests

> **Source**: the owner's research agent, five lanes and a synthesis, 96 sources ([sources/literature-pass-2026-12/](sources/literature-pass-2026-12/SYNTHESIS.md)) | **Date**: 2026-12-15 | **Status**: Complete

---

## Summary

The pass read the literature around Cooper's methods in five lanes: A, success factors and probability estimation; B, critiques of the stage-gate process and its alternatives; C, portfolio science; D, industry benchmarks; E, forecasting and calibration. Each source has a grade, and claims read from summaries are marked.

For PrismOS it does three things:

1. **It confirms the core choices.** Product advantage is the strongest success factor in three separate meta-analyses. Launched-product success runs 53-61% across PDMA and PDI/APQC data, so the demo's 57% average Ps is realistic. Ranking by value rather than by spend is supported. The Ps disclaimer is the right stance: Cooper's NewProd model was tested on classifying wins and losses, not on giving calibrated probabilities.
2. **It finds no published estimator for Pf or Pv anywhere.** The gap is field-wide, not Cooper's. The defensible routes are the modified Delphi or the firm's own gate history (Boer 2003).
3. **It challenges one shipped default:** the 30-50% kill-rate band. That band came from one unsourced line in report 17.

Several of its claims about the app were wrong. Section 3 lists them, checked against the code.

## 1. What it confirms

| Finding | Sources (lane) | PrismOS |
|-|-|-|
| Product advantage is the #1 success driver | Henard & Szymanski 2001; Evanschitzky et al. 2012; Maidique & Zirger 1984, 1990 (A) | Table 1's column factor stands |
| Launched-product success is 53-61%; failure has been 40% or less since 1977 | PDMA CPAS 2012; Edgett 2011; Castellion & Markham 2013 (A, D) | The demo's 57% average Ps is realistic; the hit-rate bands (50% / 30%) sit on these figures |
| NewProd's ~84% accuracy is classification, not calibration | Cooper 1979; Bronnenberg & van Engelen 1988 (A) | Keeps the Ps disclaimer |
| Spend does not predict performance | BCG 2025; PwC Strategy& 2018 (D) | Supports ranking by ECV and PI |
| A formal process is still best practice, as one of seven dimensions | Kahn et al. 2012 (B) | Supports the gate core |
| No published Pf or Pv estimator; Pd = Pt / Pv is Cooper's bookkeeping | Lane A, targeted search of the top venues | Matches the registry and the Estimate Pt dialog |

## 2. What it challenges

- **Kill rate.** PDI/APQC (Edgett 2011): the average business kills 20.3% of the projects that enter Development, the top quartile 5.0%, the bottom quartile 30.0%. A 30-50% "healthy" band fits only if the denominator includes idea-stage kills. Report 03 already gives per-gate guidance: kill hard before Development, under 10% after Gate 3. The app now splits the rate there (section 4).
- **Table 1's shape.** Kleinschmidt & Cooper (1991) found success U-shaped in innovativeness, and the meta-analyses put synergy's effect (r ≈ .31) well below product advantage's (r ≈ .48). The 3.1% and 88.5% corner cells are the model's endpoints, not observed rates. PrismOS reads Table 1 as a plain lookup, with no interpolation, and now says so on the method page.
- **PI as a selector.** Ranking by a profitability index is optimal only for divisible projects under one constraint (Lorie & Savage 1955). PrismOS applies PI to whole projects; the Scenarios optimizer already offers an exact MILP, and the PI method page now says why.
- **Summed ECV.** Portfolio value is not the sum of standalone values when projects share platforms, resources or markets (Blau et al. 2004). The gate-specific ECV page now says so.
- **Gate rigidity.** Strict gate criteria hurt novel projects through learning failure, and Conditional Go does not fix it (Sethi & Iqbal 2008). Not acted on; see section 5.

## 3. Checked against the app

The UX review and the synthesis made claims about PrismOS. Each was checked in the code on 2026-12-15.

| Claim | What the code does | Verdict |
|-|-|-|
| Hit-rate floor of 80% | `Phase2KpiCards.tsx` bands hit rate at 50% and 30%; the 80% mark belongs to the bucket balance score | Wrong |
| Median time-to-market target of 365 days | The TTM tile carries no target or status by design | Wrong |
| Bucket targets in points, not resources | `bucket-allocation.ts` compares targets with each bucket's share of resources remaining; 45/35/15/5 is demo data | Wrong |
| FPOM returns a negative option value, explaining ROV = possibilistic mean | `calculateFuzzyPayoff` uses the possibilistic mean of the positive side; a scan of 176,851 triangles found no negative ROV. ROV equals the mean when every outcome is positive, as Collan et al. (2009) define it | Wrong |
| Table 1 is interpolated | `commercialProbabilityFromTable` is a lookup of the nine cells | Wrong |
| Conditional Go has no conditions field | The gate review form records conditions (G-10) and the schema requires them for a Conditional Go | Wrong |
| The 30-50% kill-rate band is unsupported | Report 17 states it without a source; Edgett 2011 measures 20.3% on average | Right |
| Demo average Ps of 57% is realistic | Matches the 53-61% launched-success range | Right |

### Citation corrections found while verifying

Checked against OpenAlex before any citation went into the app:

- Blau et al. is **2004**, *JPIM* 21(4), 227-245, DOI 10.1111/j.0737-6782.2004.00075.x, with Bunch as fourth author. Lane C gives 2000, 17(4) and a DOI that does not resolve.
- Kleinschmidt & Cooper (1991) resolves to DOI 10.1111/1540-5885.840240.
- Lorie & Savage (1955), which lane C left unverified, is DOI 10.1086/294081.
- Markham & Lee (2013), the PDMA 2012 CPAS write-up, is DOI 10.1111/jpim.12025.
- Henard & Szymanski (2001) and Castellion & Markham (2013) resolve as given.

The CPAS (61%, best firms 82.5%) and PDI/APQC figures were read by the pass from summaries of paywalled reports. They are cited as such and graded A- in lane D.

## 4. What changed in PrismOS

- **Kill rate is split where Development starts** (`calculateKillRates`, `modules/portfolio/model/rd-metrics.ts`). The Portfolio page shows "Killed Before Development" with no status, and "Killed in Development or Later", flagged above 10%. Development starts at the gate that opens it for the project's variant (Gate 3; Gate 2 for RAPID). The 10% mark is a PrismOS reading of report 03; the citation shows the PDI/APQC figures beside it. The 30-50% band is gone.
- **Hit rate and on-time rate cite their benchmarks**: Markham & Lee 2013 and Edgett 2011 for hit rate, Edgett 2011 (44.4% on time) for the on-time rate.
- **Method pages say where their numbers stop holding**: Table 1's corner cells and the U-shape (Success Probabilities), PI's optimality conditions (Productivity Index), summed ECV's independence assumption (Gate-Specific ECV), and the split kill rate (Gates with Teeth).
- `calculateGateHealth` (`modules/portfolio/model/portfolio-analytics.ts`), which held a separate ">20% of gate decisions" kill rate, is used by no screen; only its tests call it. Listed for removal, not removed.

## 5. Candidates for later

Not approved yet. They sit with the UX friction list.

| Candidate | Evidence | Why it matters to PrismOS |
|-|-|-|
| Gate-outcome ledger: score each Ps, Pf and Pv against what happened; base rates from the firm's own history | Boer 2003; Mellers et al. 2014, 2015; Colson & Cooke 2017 (A, E) | The literature's only route to defensible Pf and Pv |
| Reference-class step: show past projects' outcomes before anyone estimates Pc or Pt | Flyvbjerg 2008; Park 2021 (E) | Anchors the estimate on an outside view |
| Delphi helper in IDEA form: private estimate, discussion, private re-estimate, average | Hemming et al. 2018, 2020; Rowe & Wright 1999 (E) | Shapes the deferred Delphi helper |
| Assumptions register bound to gates | McGrath & MacMillan 1995 (B) | Pairs with ECV: ECV prices the risk, the register retires it |
| More gate outcomes: license-in, license-out, partner, spin-out | Grönlund et al. 2010 (B) | Cheap; a stuck project has nowhere to go but Kill |
| Gate rigidity scaled to novelty | Sethi & Iqbal 2008 (B) | The one strong empirical result aimed at the gates themselves |
| Premortem worksheet, claimed honestly (about 30% more reasons, not more accuracy) | Mitchell et al. 1989; Klein 2007 (E) | Feeds the Delphi discussion |
| Dependency-aware optimizer showing a Pareto set | Dickinson et al. 2001; Carazo et al. 2010 (C) | Answers the summed-ECV and PI limits |

## 6. Caveats

- Lane D mixes association studies (graded A) with vendor studies (graded D). Only A- and B-graded figures were used in the app.
- Several lane E results come from laboratory studies; the pass follows field results where the two disagree.
- Four lane C DOIs were unverified by the pass. Two are settled above; Cooper et al. 2004 and Perlitz et al. 1999 remain unchecked and are not cited in the app.

## Corrections (appended 2026-12-15)

- **The late kill rate now reads the stage.** A kill keeps the project's stage, so a kill at the gate into Development counts before Development. Reading the stored gate number instead flagged a false 13% on the materials demo, whose Low-Emission Interior Compound was killed at Gate 3 but keeps a gate number stored before the per-variant map (owner decision SM-08). The demo now reads 9% before Development and 0% in Development or later.
- **`calculateGateHealth` was removed** (section 4): no screen used it, and its ">20% of gate decisions" kill rate competed with the split rate.
- **The on-time gate rate reads the stage the same way.** Long-Glass PP sits in Scoping with a stored Gate 2 and no Gate 2 Go, so its missed Gate 2 was skipped; the demo's rate is 33% (3 of 9), not 38% (3 of 8).

## Corrections from the builder packet (appended 2026-12-15)

The builder checked this pass and its follow-ups, and the owner's research agent verified the corrections its review covered against the primary sources ([report 32](32-builder-packet-v2.md)). The meta-analysis count and the point on the app's citation notes are the builder's own checks.

- **"53-61%" mixes two denominators.** 61% (PDMA CPAS 2012) counts launched products; Edgett's 53.2% counts projects entering Development. The summary and sections 1 and 3 should read "61% of launched products; 53.2% of projects entering Development". The app's hit rate counts launched products with a post-launch review, so 61% is its comparison.
- **Success from the start of Development has conflicting anchors.** Cooper's own "1 in 4 development projects succeeds" (*Ivey Business Journal*, 2000) is under half of Edgett's 53.2%. PrismOS shows neither as an anchor.
- **The summary's "three separate meta-analyses"** are two meta-analyses (Henard & Szymanski 2001; Evanschitzky et al. 2012) and Maidique & Zirger's empirical studies. Section 2's effect sizes (synergy r ≈ .31, product advantage r ≈ .48) were read from secondary presentations.
- **The premortem's "about 30% more reasons"** (section 5) was not found in Mitchell, Russo & Pennington (1989). They found that certainty about an outcome, not temporal perspective, changed explanations. The full text is paywalled, so the candidate carries no number.
- **The Delphi candidate's IDEA form** asks three questions for an event probability: lowest, highest, best estimate. IDEA brings in background information only after the first round, so showing a base rate first would be a PrismOS addition.
- **Section 6's DOIs are settled.** Of the four lane C DOIs the pass left unverified, section 3 settled only Lorie & Savage. The other three resolve:
  - Cooper, Edgett & Kleinschmidt (2004): Part II, *RTM* 47(3), 50-59, DOI 10.1080/08956308.2004.11671630, for portfolio methods. Part I, 47(1), 31-43, DOI 10.1080/08956308.2004.11671606, holds the performance figures.
  - Perlitz, Peske & Schrank (1999), *R&D Management* 29(3), 255-270, DOI 10.1111/1467-9310.00135.
  - Borges et al. (2018), *Fuzzy Sets and Systems* 353, 111-123, DOI 10.1016/j.fss.2018.03.008.

  Dickinson et al. (2001) is DOI 10.1109/17.969428, pp. 518-527.
- **The app's citation notes** print the CPAS and PDI/APQC figures without saying they were read from summaries (section 3). Left for the owner.

## Correction (appended 2026-12-26)

- **Section 5 still prints "about 30% more reasons" for the premortem.** Read that row without the figure: the 1989 abstract, read again, holds no percentage. The app has a premortem now (the Risks card of a project page, and a method page), and no screen gives a number for what it achieves.
- **Three of section 5's candidates are built**: the premortem, the Delphi helper on one shared screen (Group estimate, on the Financials page) and the assumptions register bound to gates.

## Cross-references

- [03 — Stage-Gate Process](03-stage-gate-process.md): per-gate kill rates, the source of the 10% mark
- [17 — R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md): the 30-50% band this report replaces
- [08 — NPD Success Factors](08-npd-success-factors.md), [10 — Academic Literature Survey](10-academic-literature-survey.md): success-factor evidence this pass extends
- [16 — Fuzzy Pay-Off Analysis](16-fuzzy-payoff-analysis.md): the FPOM cases behind section 3
- [21 — Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md): ILP and synergy models behind the optimizer candidates
- [Cooper equation registry](sources/cooper-equation-registry/REGISTRY.md): what Cooper publishes for Pc, Pt, Pv and Pf
- [32 — Builder Packet v2.2](32-builder-packet-v2.md): the corrections above, base rates with their denominators, NewProd
