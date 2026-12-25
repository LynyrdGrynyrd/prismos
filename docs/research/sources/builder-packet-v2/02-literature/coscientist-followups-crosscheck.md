# Cross-Check 2 — Co-Scientist Follow-Up Reports vs. Our Primary-Source Holdings

**Date:** 2026-12-15
**Reports checked:**
- `coscientist-followup-score-to-probability.md` (74 KB) — "Published Score-to-Probability Conversion Functions for Expert Scorecards" (hereafter **S2P**)
- `coscientist-followup-chemical-base-rates.md` (79 KB) — "Stage-by-Stage Success and Transition Rates … Chemical and Specialty Materials Industry" (hereafter **CHEM**)

**Ground truth used:** the primary sources we hold and have read directly — Cooper (1981) IEEE Trans. Eng. Mgmt EM-28(3):54–61, Cooper (1985) JPIM "Using the NewProd System," Cooper (1992) JPIM 9:113–127, Bronnenberg & van Engelen (1988) — as extracted in this packet's `04-newprod/ARTEFACTS.md`, `CENSUS.md` and `REPLICATIONS-AND-FEASIBILITY.md`; the PRISM harvest in its `03-ps-reconstruction/`; Lanes D & E and `MASTER-source-table.csv`; and Cross-Check 1 (`coscientist-crosscheck.md`), whose standards this file follows.

**Headline:** The two reports split cleanly. CHEM is largely sound — its central negative verdict matches Lane E, and its one load-bearing new number (the PDMA CPAS chemicals cut) **verified exactly** against the secondary source it rests on. S2P's methods architecture is the strongest design material Co-Scientist has produced for us — but its NPD history is wrong at the exact point our primary sources are strongest: it reports the NewProd equations and the score→probability conversion as inaccessible/nonexistent because it never obtained the 1981/1985/1992 texts, working instead from a 1994 dissertation (Halman) and metadata. Its "NO function exists" headline survives only under a definition of "calibrated" that the report never states plainly (§4).

---

## 1. Score-to-probability report (S2P)

### 1(a) The 1981 t-conversion: not mentioned — and the conversion's existence is affirmatively denied

S2P never mentions Cooper (1981) p.59 footnote 9, the t value, a prediction interval as a *conversion device*, or any score→probability map for NewProd. The number 2.73 appears three times, each time as something else:

1. As the regression's standard error, sourced to Halman (1994): "selected extreme, clearly successful versus clearly failed projects on a `[-5, +5]` scale (standard error 2.73)".
2. In the Cooper (1981) inventory row: "secondary full text notes SE = 2.73".
3. Garbled, in the same row's accuracy cell: "scores > +2.73 or < −2.73 always classified correctly."

Item 3 is a distortion of the primary text. What Cooper (1981, p.59, fn 9) actually prints is: *"Positive is success; negative is failure; the computed t value, using a prediction interval of 2.73, yields the probabilities."* I.e. **t = Product Score / 2.73** (2.73 = the regression standard error), and P(success) = Student-t CDF at t, df = 186. There is no "always classified correctly beyond ±2.73" claim in the paper; ±2.73 is the denominator of a probability conversion, not a classification guarantee. S2P (via Halman) turned the conversion constant into a separation claim and thereby made the conversion itself invisible.

S2P's calibration-evidence cell for Cooper (1981) reads, in full: "**None** (discriminant class separation only; no probability calibration curve or Brier score)." Judged against the primary text this is a **misstatement by omission**: a published, fully specified score→probability conversion exists in the paper it cites (DOI 10.1109/TEM.1981.6448587 — verified §1(d) to resolve to exactly this paper). What is true is that the conversion was never *validated as calibration* — no reliability curve, no Brier score, no prospective calibration audit was ever published for it. S2P's underlying point (nobody ever showed the t-converted probabilities were empirically calibrated) is fair; its stated point (no conversion was published) is false. The report's own transparency note explains how this happened — the primary text was "publisher-restricted" for Co-Scientist and it relied on secondary full-text accounts — but a retrieval failure was promoted into a literature verdict. Our lanes hold the paper; the builder must go with the paper.

**Verified performance of the conversion (ours, from ARTEFACTS.md §2.6, §3.4):** t-CDF(PS/2.73, df 186) reproduces the 1985 worked example's four published probabilities to ≤0.1 pt (3.71→91.2 vs 91.3 printed; 4.12→93.4 vs 93.5; 1.55→71.5 vs 71.5; 3.32→88.7 vs 88.8) and the 1992 Ceram computer-output probabilities to ≤1 pt (75.7/84.7/93.0/38.1/82.2 computed vs 76/85/93/38/83 printed). This is the only score→probability conversion in the entire Cooper corpus that can be checked end-to-end against published outputs — and it checks.

### 1(b) NewProd / DanProd coefficient claims vs. our census

S2P prints **no NewProd coefficients at all**. Every Cooper row is marked "No / Inaccessible" or "No (Proprietary)":

| S2P claim | Primary record (ours) | Verdict |
|---|---|---|
| Cooper (1981): "Linear discriminant screening model"; coefficients "No / Inaccessible" | The shipped 1981 model is a **multiple regression**, Table III p.58: PS = 1.744·PSU + 1.138·RC + 0.801·MN − 0.772·ED − 0.354·NF + 0.342·TC − 0.301·MC − 0.225·PC + 0.328 (R²=0.420, SE=2.73). Cooper ran LDA on the same data and reported it "somewhat inferior" — the discriminant framing belongs to the 1979 JM paper, not the 1981 build | **Wrong on model form; wrong on accessibility** |
| Cooper (1985) & (1992): "No (Proprietary) — coefficients not accessible" | 1985 Table 1 (p.39) reprints the full equation (two factors re-oriented; economic factor +0.722 vs 1981's −0.772 orientation — see ARTEFACTS §2.4). 1992 Table 1 (p.117) prints the refined 9-factor equation in full: 1.48 / 0.86 / 1.19 / 0.23 / 0.49 / 0.70 / 0.25 / 0.30 / 0.23, constant 0.33 | **Wrong.** Both equations are in print. The genuinely unpublished component in both versions is the **factor-score coefficient matrix** (48×13; 30×9 — 1992: "(not shown here)"), which S2P never identifies |
| Bronnenberg & van Engelen (1988): coefficients inaccessible, "primary full text paywalled" | BvE Table 1 reprints the 1981 equation **cell-for-cell identical** (including the two β typos); we hold the OA Twente PDF | **Wrong** |
| DanProd: "Not retrieved — no verifiable primary peer-reviewed DOI or bibliographic record found" | Settled from primary text (REPLICATIONS-AND-FEASIBILITY §4): DanProd is NewProd's Scandinavian trade name, distributed by the Danish Technological Institute, Copenhagen (Cooper 1992, fn 2); DTI's 26 Danish cases scored 77% under the general model and were used to modify it slightly; the recalibrated coefficients were never published | **Missed.** S2P is right that no DanProd coefficients are published, wrong that no record exists |

So the answer to "which coefficient set does S2P print — 1981, 1992, Bloemendal's corrupted set, or none?" is: **none** — and its inventory's "Coefficients Published?" column is incorrect for every Cooper row. (One thing it avoided by printing nothing: Bloemendal's scrambled table. No Bloemendal numbers appear in S2P.) Its NewProd *context* numbers that do appear are accurate where checkable: the 195-case sample (102 successes / 93 failures), the 84% classification figure, the split-half context, and — via Lasalewo (2020) — the Cooper (1980) outcome split per 100 developed products (21.9 killed before launch / 18.7 market failures / 59.4 successes), which matches our census exactly. Its Halman-sourced critique (extreme-group selection, a-posteriori ratings, the omitted development-stage variables) is a real published critique and consistent with BvE's own methodological warnings, but it is **secondary** — S2P presents dissertation-sourced characterisations of the 1981 design in the same register as primary findings.

### 1(c) Adjacent-field methods spec vs. Lane E

Lane E and S2P mostly address different halves of the problem, and where they overlap they agree:

**Agreements**
- A score→probability map is a *calibration claim* and must be fitted on resolved projects and reported with its measured accuracy (Lane E §7: "fit the mapping on resolved projects, publish its Brier score in the app"; S2P's whole §3–4). Same conclusion, independently reached.
- Base rate first: Lane E's stack starts from a reference-class base rate shown before elicitation; S2P anchors its Tier 0 intercept prior at logit(0.59) from the launched/developed-product success base rate. Same anchor value (~59–60%), same reasoning.
- Permanent outcome logging is the precondition for everything (Lane E's per-rater/per-project ledger; S2P §4.1's prospective score-locking, rubric versioning, no silent imputation). S2P's version is more operational (frozen rubric version, pre-launch timestamps, explicit censoring exclusion).
- Small samples forbid parameter-rich refits: Lane E/REVERSE-ENGINEERING-PLAN §3 (criterion-level fits underdetermined; total-score-only) and S2P (Riley et al. gates; 20 sub-factors would need m ≥ 400+) land in the same place with different machinery.

**Additions (S2P goes beyond Lane E — all builder-usable)**
- A concrete engine where Lane E specified only a direction: **Bayesian univariate logistic recalibration on the standardised composite score** (weakly-informative / mixture priors), cross-checked by **Firth logistic with intercept correction (FLIC)**, organised as a four-tier state machine gated on resolved-n and minority-class counts (Tier 0 prior-only n<10; Tier 1 intercept-only 10≤n<30; Tier 2 two-parameter n≥30, m≥8; Tier 3 penalised criterion offsets only past Riley gates).
- **Beta calibration / linear-in-log-odds** as the bounded-score extension, with explicit n-thresholds (2-param at n≈30–80; 3-param only n≥100).
- A **calibration reporting suite** Lane E did not specify: CITL, calibration slope, ICI/E50/E90, Murphy Brier decomposition, net benefit — and an explicit ban on Hosmer-Lemeshow pass/fail badges.
- A **UI uncertainty spec**: posterior predictive intervals rendered with every Ps, a calibration-maturity badge naming tier + n, prudent lower-bound ECV stress test (Pluto–Tasche transfer), extrapolation/separation guardrails.
- Sample-size discipline Lane E lacked: Riley et al. (2020) three criteria, van Smeden, PROBAST ≥20 EPP — the numbers that turn "don't refit 20 weights" from judgement into a gate.

**Conflicts / tensions (two, both minor and resolvable)**
1. **Isotonic regression.** REVERSE-ENGINEERING-PLAN lists isotonic among the total-score families to *try* on the harvested PRISM points, and Lane E does not forbid it. S2P contraindicates isotonic outright below n≈500–1,000. Resolution: the uses differ. Interpolating Cooper's *published* (score, Ps) anchors is bookkeeping, not calibration fitting; fitting an isotonic map to a firm's sparse outcome data is what S2P's evidence (Song et al.; Berta et al.; Huang et al.) condemns. Adopt S2P's rule for outcome-fitting; the plan's anchor-interpolation use is unaffected.
2. **Denominator slippage in S2P's own prior.** S2P anchors its Tier 0 prior to "~59%–60% launched-product success," citing Lasalewo's rendering of Cooper (1980) — but the 59.4% figure is per **developed** product (it already nets out the 21.9% killed before launch). The launched-product rate in our holdings is CPAS 61% (Lane D). A 59 vs 61 anchor is immaterial inside a 0.75-SD prior, but the label is wrong and, in a report whose whole thesis is denominator/classification discipline, worth correcting before the builder copies it.

Nothing in S2P's methods sections contradicts Lane E's elicitation stack (IDEA protocol, Cooke weighting, premortem-as-feeder, RCF) — S2P simply doesn't cover elicitation. The two compose: Lane E governs how the *inputs* (Pf/Pv/Pc judgements) are elicited; S2P governs how a *score* becomes a probability once outcomes exist.

### 1(d) Citation spot-check — 8 DOIs resolved (Crossref / doi.org)

| DOI as cited | Resolves to | Verdict |
|---|---|---|
| 10.1109/TEM.1981.6448587 | Cooper, "An empirically derived new product project selection model," *IEEE Trans. Eng. Mgmt.*, Aug 1981 | ✅ Exact — the very paper whose fn 9 S2P missed |
| 10.1111/j.1467-9310.1981.tb00449.x | Cooper, "The components of risk in new product development: Project New Prod," *R&D Management*, Apr 1981 | ✅ Exact (S2P lists it as a second 1981 DOI without identifying it as the companion R&D Mgmt paper) |
| 10.1016/0737-6782(92)90003-U | Redirects to Wiley 10.1111/1540-5885.920113 — Cooper (1992), JPIM 9:113–127 | ✅ Resolves to the cited work (legacy PII DOI) |
| 10.1016/0737-6782(85)90014-1 | Redirects to Wiley 10.1111/1540-5885.210034 — Cooper (1985), JPIM 2 | ✅ Resolves to the cited work. (S2P's aside that OpenAlex misattributes it to "Rachel Cooper" is an OpenAlex artefact, not a citation error.) |
| 10.6100/IR416633 | TU/e research portal — Halman (1994), *Risicodiagnose in produktinnovatie* (dissertation) | ✅ Exact |
| 10.1136/bmj.m441 | Riley et al. (2020), "Calculating the sample size required for developing a clinical prediction model," *BMJ* | ✅ Exact |
| 10.1002/sim.7273 | Puhr et al. (2017), "Firth's logistic regression with rare events…," *Statistics in Medicine* | ✅ Exact |
| 10.1214/14-BA868 | Hanson, Branscum & Johnson (2014), "Informative g-Priors for Logistic Regression," *Bayesian Analysis* | ✅ Exact |
| 10.1093/jrsssc/qlad061 | Blümke (2023), "Estimating default probabilities for no- and low-default portfolios…," *JRSS-C* | ✅ Exact |

**8/8 sampled DOIs resolve to the cited works** (9 rows shown; the two 1981 DOIs count as one sampled citation cluster). S2P's citation *pointers* are clean; its failures are failures of access and reading, not of referencing.

---

## 2. Chemical base-rates report (CHEM)

### 2(a) The PDMA 2012 CPAS chemicals cut — checked against Rutkowski's secondary table (sourced to Lee & Markham 2016; the primary was not read). Label: secondary-quoted.

CHEM's headline new number: from PDMA's 2012 CPAS as tabulated by Lee & Markham (2016, JPIM 33(S1), DOI 10.1111/jpim.12358) and secondary-quoted via Rutkowski (2022): **Chemicals 56% success / 44% failure; Other Materials 61% / 39%**, denominator = **launched new products** (share of a firm's launched products succeeding in the market over the survey's 5-year window). *(A "Chemicals & Materials ≈16% of N=453 firms (~72–74 firms)" figure appeared in an earlier version of this section: it is **unverified — not in the cited source** — and is deleted.)*

We checked this against the secondary carrier directly: Rutkowski's sector table (his MINIB 2022 paper, Table 2, "Author's elaboration based on Lee and Markham (2016)") prints **Chemicals 56/44, Other materials 61/39** — and the full sector row set (Industrial services 57/43, Consumer goods 55/45, Consumer services 55/45, Investment goods 65/35, Healthcare 64/36, IT software & services 61/39, Technology 58/42, average 59.1/40.9). **CHEM's numbers match its secondary source exactly** (the primary CPAS table was not read by anyone here).

Qualifications the builder must keep attached:
- It is **secondary-quoted** (CHEM labels this honestly: "Secondary-Quoted (Primary DOI Verified)"). The primary CPAS sector table sits inside Lee & Markham (2016), which neither we nor Co-Scientist read in full text. Lane D read CPAS only in overall form (61% launched success; best 82.5% vs rest 53.8%). *(Corrected 2026-12-15: the 2012 CPAS sector failure range is **35–45%**; the 35–49% range belongs to the 2004 BP3 study — an earlier version of this section, following Lane D §1, swapped them.)* Note also: **59.1% is the unweighted mean of the nine CPAS sector success rates, not the CPAS overall rate (61.0%); do not mix them.**
- CHEM's §2A row gives CPAS "Best 82.2%" where Lane D recorded **82.5%** — a 0.3-pt secondary-source variance. Immaterial; Lane D's figure came from the same secondary layer. Flag, don't fret.
- The rate is a **post-launch commercial success rate only**. It says nothing about any pre-launch stage. CHEM never claims otherwise — its denominator discipline here is exemplary.

### 2(b) Stage/attrition claims vs. Lane D/E holdings

- **Central verdict — agreement.** CHEM: zero chemicals/materials stage-transition datasets exist. Lane E: "outside pharma, there is no modern, registry-based, stage-by-stage success table for corporate NPD in the open literature." Lane D likewise holds no stage-resolved chemicals data. Independent convergence on the negative, from different search paths — this raises confidence in the negative, which is the report's main deliverable.
- **Stevens & Burley — the Cross-Check 1 quarantine can now be narrowed.** Cross-Check 1 (§3.2) left launched-success at "50% (Co-Scientist, via Rutkowski) vs ~60% (Lane E) — unverified either way." CHEM prints the full funnel (via Raišp & Malc 2024): 3,000 → 300 → 125 → 9 → 1.7 launches → 1 success, i.e. **58.8% of launches**, matching Lane E's ~60% and Cooper's Table 1 average cross-check. But the *same table row* also notes "Rutkowski cites ~50% launch failure" — i.e. the 50% figure is Rutkowski's gloss, inconsistent with the funnel arithmetic he elsewhere reproduces. **Settled in Lane E's favour on the arithmetic; the 50% should be retired** unless someone produces a Stevens & Burley page that states it.
- **Wong et al. pharma — now resolved (corrected 2026-12-15).** Wong, Siah & Lo: headline 13.8% (path-by-path likelihood of approval from Phase I — the paper's own method); 6.9% is the phase-by-phase estimate from the same data. The two figures are different estimators, not a discrepancy. CHEM's explanation of the 6.9% figure as an oncology/imputation sensitivity is wrong and is deleted. Lane E's holding stands: **LOA 13.8%**, transitions 66.4/58.3/59.0, with the corrigendum caveat and the do-not-multiply warning. CHEM adds Schuhmacher et al. (2025) at 14.3% (range 8–23% across 18 firms) — an independent modern estimate bracketing 13.8% from the other side, which strengthens the pharma contrast class without changing it.
- **Cooper & Kleinschmidt (1993) chemicals study** — CHEM handles the denominator correctly (retrospective case-control, 103 projects / 68 successes / 35 failures across 21 chemical firms; **not** a base rate) and adds one substantive finding our lanes did not have: **Cooper & Kleinschmidt (1993): synergies/fit had only moderate influence on project outcomes in the chemical industry — a moderate-effect result, not a null** (corrected 2026-12-15 per the paper's Crossref abstract; an earlier version of this section, via a secondary source (Verma), called it a null on fit/familiarity). Worth one line in the builder packet with this wording.
- No CHEM stage number conflicts with anything Lane D holds; Lane D's challenged app defaults (Kill Rate band, hit-rate bands) are untouched by CHEM either way.

### 2(c) Recommended proxy + adjustments vs. our position — what a builder could actually seed

CHEM's two-tier hybrid is compatible with our SYNTHESIS position and adds the first **sector-specific** anchor we have:

| PrismOS need | CHEM's seed | Our prior position | Assessment |
|---|---|---|---|
| Launch → commercial success, chemicals portfolio | **56%** point anchor (Other Materials **61%**), displayed band **45–75%** | Stevens & Burley ~60% general; CPAS 61% overall (Lane D) | ✅ Adopt. First chemicals-specific number, checked §2(a) (secondary-quoted). The 45–75% launch band is a constructed range anchored on the Rest-to-Best governance spread, not a confidence interval; attach no tail probabilities to it |
| Development start → commercial success | **~25%** (Cooper 2007 via Lasalewo), band **10–45%** by archetype | Not previously quantified for chemicals | ⚠️ **Qualified 2026-12-15:** the ~25% development-start→success prior conflicts with direct measurements of the same quantity — Edgett 2011: 53.2% of projects entering development succeed; Cooper, Edgett & Kleinschmidt 2004 Part I: 60%. The 10–45% band excludes both and must be widened or re-derived before use as a builder default. Attach no tail probabilities to the band |
| Pre-launch stage gates (feasibility→dev→validation→launch) | No data; weakly-informative Beta priors, ESS ≤5–10, badged "Unvalidated Cross-Industry Prior" | Stevens & Burley funnel as disclosed seed (Lane E) | ✅ Compatible — CHEM's badging/ESS discipline is stricter and better than a bare funnel transplant |
| Pharma tables | Rejected as proxy; retained as censoring-math template + FOAK stress test | Lane E: "the template, not the content" | ✅ Identical conclusion, independently reached |
| Archetype stratification (A incremental drop-in / B novel regulated / C FOAK platform) | CHEM's own construction from the structural-differences literature | Not in our files | ✅ Adopt as display/stratification design; it is a *design proposal*, not published data — label it so |

CHEM's §3 structural material (REACH/TSCA dossier gates as late pre-launch cliffs; pilot-plant proof-of-process + proof-of-product; multi-tier customer qualification; Maine et al.'s 10–15-yr advanced-materials timelines, 82% of ≥20-yr ventures under $15M revenue) is new to our packet and gives the builder the *reasons* the chemicals funnel differs — useful methodology-page content, all cited, none of it numeric defaults.

### 2(d) Citation spot-check — 8 DOIs resolved (Crossref / doi.org)

| DOI as cited | Resolves to | Verdict |
|---|---|---|
| 10.1111/jpim.12358 | Lee & Markham (2016), "PDMA Comparative Performance Assessment Study (CPAS): Methods and Future Research Directions," *JPIM* 33(S1) | ✅ Exact |
| 10.7172/2449-6634.jmcbem.2022.1.4 | Rutkowski (2022), "Success and failure rates of new food and non-food products introduced on the market," *JMCBEM* | ✅ Exact (note: the sector table also appears in Rutkowski's MINIB 2022 paper, which is where we verified the numbers — same author, same year, same Lee & Markham source table) |
| 10.1111/jpim.12663 | Knudsen, von Zedtwitz, Griffin & Barczak (2023), PDMA BP5, *JPIM* | ✅ Exact |
| 10.1093/biostatistics/kxx069 | Wong, Siah & Lo, "Estimation of clinical trial success rates and related parameters," *Biostatistics* 20(2) | ✅ Exact |
| 10.1016/j.drudis.2025.104291 | Schuhmacher et al. (2025), "Benchmarking R&D success rates of leading pharmaceutical companies…," *Drug Discovery Today* | ✅ Exact |
| 10.17863/cam.44071 | Cambridge repository item — Maine, Lubik & Garnsey, advanced materials ventures | ✅ Resolves to the cited work (repository DOI; not in Crossref) |
| 10.1016/j.rineng.2024.102333 | Zani, Adey & Carroll (2024), "An approach to support reference class forecasting when adequate project data are unavailable," *Results in Engineering* | ✅ Exact |
| 10.1111/1540-5885.1020090 | Cooper & Kleinschmidt (1993), "Major New Products: What Distinguishes the Winners in the Chemical Industry?", *JPIM* 10(2):90–111 | ✅ Exact |

**8/8 resolve to the cited works.** As with S2P, CHEM's referencing is clean.

---

## 3. Builder delta — what these two reports ADD to the v2 packet

**Add (new, citable, usable):**
1. **CPAS chemicals anchor (CHEM):** Launch→success **56%** for Chemicals, **61%** for Other Materials (PDMA 2012 CPAS via Lee & Markham 2016, secondary-quoted via Rutkowski 2022 — checked against Rutkowski's secondary table; the primary was not read), display band 45–75% (a constructed range anchored on the Rest-to-Best governance spread, not a confidence interval; attach no tail probabilities). The first sector-specific default the packet has. Keep the "secondary-quoted" label attached.
2. **Development-start prior (CHEM) — qualified 2026-12-15:** ~25% development-start→commercial-success with a 10–45% archetype band — **but** this prior conflicts with direct measurements of the same quantity (Edgett 2011: 53.2%; Cooper, Edgett & Kleinschmidt 2004 Part I: 60%); the band excludes both and must be widened or re-derived before use as a builder default. Ideas-per-success series (11.0 / 6.6 / 7.0 across BP1–BP3) for the Ideas module.
3. **Archetype stratification + prior badging design (CHEM §4.2):** three project archetypes, weakly-informative Beta priors (ESS ≤5–10) for unmeasured gates, P50 vs P80–P90 display rule for capital commitments, path-by-path censoring for internal rate computation.
4. **The calibration engine spec (S2P §§3–4) — the single largest addition:** four-tier Bayesian/FLIC recalibration state machine with numeric tier gates, prior specifications, the calibration reporting suite (CITL / slope / ICI / Murphy decomposition / net benefit), bootstrap + PSIS-LOO validation protocol, and the UI uncertainty spec (CrI rendering, maturity badge, prudent lower-bound ECV). This operationalises Lane E §7 and the REVERSE-ENGINEERING-PLAN's forward-calibration scaffold; the packet previously had the direction, not the spec.
5. **Isotonic prohibition for outcome-fitting** at firm scale (n < ~500), with the anchor-interpolation carve-out noted in §1(c).
6. **Cooper & Kleinschmidt (1993) chemicals result** — synergies/fit had only moderate influence on project outcomes in the chemical industry (a moderate-effect result, not a null; corrected 2026-12-15) — one corroborating line for the Table 1 caveat already in the packet.
7. **Schuhmacher et al. (2025)** pharma benchmark (14.3%, 8–23% range) as a second modern contrast-class point beside Wong.

**Must NOT reach the builder uncorrected:**
1. **S2P's NewProd inventory rows (Cooper 1979/1981/1985/1992, Bronnenberg)** — model form, coefficient-availability, and calibration-evidence cells are wrong (§1(a)–(b)). If any part of S2P is forwarded, strike or annotate Part A of its inventory table with: equations published (1981 Table III; 1985 Table 1; 1992 Table 1); 1981 model is a regression, not a discriminant; t-conversion published (1981 p.59 fn 9) and verified against 9 published score/probability pairs; only the factor-score matrices are unpublished.
2. **S2P's executive verdict wording** ("no peer-reviewed publication discloses an open … function … that converts a composite expert scorecard score into a calibrated probability") — forward only with §4's reconciliation attached; unqualified, it contradicts the packet's own NewProd files.
3. **S2P's "scores > +2.73 or < −2.73 always classified correctly"** — a garbling of fn 9; delete on sight.
4. **S2P's Tier 0 prior label** ("59–60% launched-product success" anchored on the Cooper 1980 figure) — the 59.4% is per developed product; the launched-product anchor is CPAS 61% (or CHEM's chemicals 56% for a chemicals portfolio).
5. **CHEM's Wong relay** — now resolved: 13.8% is the path-by-path likelihood of approval from Phase I (Wong et al.'s own method); 6.9% is the phase-by-phase estimate from the same data (different estimators, not a discrepancy). CHEM's oncology/imputation explanation of the 6.9% figure is wrong — do not forward it. The packet's Lane E version (13.8% LOA, corrigendum caveat) governs.
6. **CHEM's CPAS "Best 82.2%"** — Lane D's 82.5% stands in the packet; the 0.3-pt difference is secondary-source noise, but the packet should carry one number.

---

## 4. Reconciliation — "NO function exists" vs. our verified 1981/1992 conversion

Both sides are using the word "calibrated," and the conflict dissolves once the two definitions are stated precisely — but it does not dissolve symmetrically: one side also made factual errors that no definition rescues.

**Co-Scientist's operative definition** (reconstructed from S2P's rubric and its calibration-evidence column): a score→probability function counts as "published and reusable" only if (i) the function is printed in full, **and** (ii) it is accompanied by *calibration evidence* in the modern prediction-modelling sense — a validation cohort with observed-vs-predicted agreement, a calibration slope/intercept, a reliability curve, or a proper scoring rule. Under that definition its verdict is **correct**: no NPD model, NewProd included, has ever published (ii). The t-conversion's probabilities were never audited against outcomes; NewProd's validations measured classification accuracy (84% split-half; 73.2% on 179 new cases for the 1992 system), which is discrimination, not calibration. S2P is also right that PRISM (2025) fails even condition (i).

**Our lanes' operative definition** (ARTEFACTS/CENSUS): a conversion "exists and is published" if the primary text prints a complete, checkable rule mapping score to a number presented as a probability of success. Under that definition the verdict is also **correct**: Cooper (1981) fn 9 prints the rule (t = PS/2.73, Student-t CDF, df 186); the 1985 paper prints four score→probability pairs that the rule reproduces to ≤0.1 pt; the 1992 system's computer output prints five more that it reproduces to ≤1 pt. A published conversion exists; it was simply never calibration-validated.

**The precise reconciliation, for the packet:** *Cooper published a complete score→probability conversion for NewProd (1981, reused in the 1992 system) — an analytic, model-based probability derived from the regression's own standard error, verified by us against all nine published score/probability pairs. What has never existed, for NewProd or any other NPD model, is published evidence that such converted probabilities are empirically calibrated. Co-Scientist's "NO" is true of calibrated-and-validated functions; it is false of published functions, and its report reaches the headline partly through retrieval failures (the 1981/1985/1992 texts were inaccessible to it) that caused it to deny (i) as well as (ii), mislabel the 1981 model as a discriminant, and mark published equations "inaccessible/proprietary."*

Practical consequence for the builder, unchanged from Cross-Check 1's logic: the NewProd module in the v2 packet may implement the t-conversion as **Cooper-published** (it is), and must label its outputs **not calibration-validated** (they aren't) — both labels, simultaneously, which is exactly the provenance discipline the packet already uses. And S2P's engine (§3, item 4) is how PrismOS eventually earns the second label for its own Ps.

---

## 5. Verdict

- **CHEM:** forward to the builder with the §3 annotations. Its negative verdict converges with Lane E; its one new anchor was checked against Rutkowski's secondary table (primary not read; label secondary-quoted); its proxy design is adoptable as written with the §2(c) qualifications. Corrections needed are cosmetic (Wong relay, 82.2 vs 82.5).
- **S2P:** forward **only** §§3–4 (methods + design spec) and the Part B (adjacent-field) inventory. Part A (NPD inventory) and the executive verdict must carry the §1/§4 corrections or be withheld — as written they would teach the builder that the packet's own verified NewProd reconstruction rests on sources that don't exist, the opposite of the truth.
- **Citation integrity across both reports:** 16/16 sampled DOIs resolve to the cited works. Co-Scientist's referencing remains reliable; its failure mode, again, is access — it grades what it could retrieve and generalises the retrieval boundary into a literature boundary. Where our lanes hold the primary text, the primary text wins; everywhere else in these two reports, Co-Scientist's work is at or above the standard of its first review.
