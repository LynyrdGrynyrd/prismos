# Lane E — Forecasting & Calibration Science
## The evidence base for a defensible Pf / Pv / Ps estimator in PrismOS

**Scope.** Cooper's ECV arithmetic is only as good as its probabilities. Cooper publishes an equation for Pt (his Table 2 regression), a lookup table for Pc (Table 1), no estimator at all for Pf (feasibility) or Pv (validation), an undisclosed algorithm for PRISM Ps, and one prescribed estimation method: Modified Delphi. This lane surveyed the forecasting-science literature on how such probabilities *should* be estimated — Delphi accuracy evidence, structured expert judgment (Cooke's Classical Model), the IDEA protocol, prediction markets as a comparator, reference class forecasting, calibration/overconfidence research, the Good Judgment Project, premortems, and published stage-by-stage success base rates.

**Method.** Open-access and legal routes only (publisher pages, author manuscripts, Crossref-verified DOIs). 19 sources, quality over volume. Grades: **A** = peer-reviewed, field/tournament/registry data; **B** = peer-reviewed, laboratory or review evidence; **C** = practitioner source (no DOI), useful for method specification or executive framing, not as primary evidence. Every source is flagged **field** vs **lab**, because the single biggest pattern in this literature is that methods validated in labs transfer imperfectly to real panels.

**Headline finding.** No single method wins. The best-evidenced estimator is a *stack*: (1) show a reference-class base rate first, (2) elicit with an IDEA-format protocol (private estimate → discussion → private re-estimate → mathematical aggregation), (3) include seed/calibration questions and performance-weight the panel once enough resolved history exists, (4) score every rater permanently (Brier) and feed track records back into weights, and (5) use a premortem only to surface failure modes for the discussion round — never as probability evidence. Each layer of that stack has at least one A- or B-grade source below; no layer rests on vendor claims.

---

## 1. Delphi: what the accuracy evidence actually says

### Rowe & Wright (1999) — the Delphi review
*Citation:* Rowe, G. & Wright, G. (1999). The Delphi technique as a forecasting tool: Issues and analysis. *International Journal of Forecasting*, 15(4), 353–375. DOI: 10.1016/S0169-2070(99)00018-7. **Grade B** (peer-reviewed systematic review; underlying studies mostly **lab**).

*Numbers:* Delphi groups outperformed statistical (simple-average) groups in **12 studies vs 2 losses** (2 ties) and unstructured interacting groups **5 vs 1** (2 ties) — but there was **no consistent evidence** Delphi beats *other structured group procedures*. Most laboratory Delphis deviated from the ideal protocol (panellist expertise and feedback type uncontrolled), so "Delphi works" is really "structure works."

*So what for PrismOS:* Keep Cooper's Modified Delphi, but implement it to ideal spec (genuine domain experts, statistical feedback of the group distribution, private votes) and don't claim Delphi branding itself adds accuracy. The active ingredients are independence of first estimates and structured feedback — both cheap to build correctly.

### Graefe & Armstrong (2011) — Delphi vs prediction markets, head-to-head
*Citation:* Graefe, A. & Armstrong, J.S. (2011). Comparing face-to-face meetings, nominal groups, Delphi and prediction markets on an estimation task. *International Journal of Forecasting*, 27(1), 183–195. DOI: 10.1016/j.ijforecast.2010.05.004. **Grade B** (**lab**: 227 participants, 11 groups per method, 10 estimation questions).

*Numbers:* **No statistically significant overall accuracy differences** among meetings, nominal groups, Delphi, and prediction markets. Delphi was the only method never *worse* than face-to-face (better on 2 of 10 questions); prediction markets were worse on 3 of 10 and better on none. All structured methods beat participants' own prior individual estimates.

*So what for PrismOS:* A prediction-market module is **not** an evidence-backed upgrade for a small internal panel — and markets were the least liked, most "difficult" method for participants. Spend build effort on elicitation mechanics, not market plumbing.

### Atanasov et al. (2017) — markets vs polls on field tournament data
*Citation:* Atanasov, P. et al. (2017). Distilling the wisdom of crowds: Prediction markets vs. prediction polls. *Management Science*, 63(3), 691–706. DOI: 10.1287/mnsc.2015.2374. **Grade A** (peer-reviewed; **field** data from the IARPA/Good Judgment Project tournaments).

*Finding:* Prediction *polls* — individual probability judgments statistically aggregated, especially from teams — performed **about as well as prediction markets**. Markets held no unique advantage once poll aggregation was done properly.

*So what for PrismOS:* PrismOS already has the poll instrument (its rater panels). Market-level accuracy is reachable with good aggregation of the people already in the room; no trading UI, no liquidity problem, no governance headache.

---

## 2. Structured expert judgment: performance weighting (Cooke's Classical Model)

### Colson & Cooke (2017) — cross-validation across 33 professional studies
*Citation:* Colson, A.R. & Cooke, R.M. (2017). Cross validation for the classical model of structured expert judgment. *Reliability Engineering & System Safety*, 163, 109–120. DOI: 10.1016/j.ress.2017.02.003. **Grade A** (peer-reviewed; **field** — 33 professionally contracted studies, 2006–2015).

*Numbers:* Performance-weighted (PW) combinations beat equal weighting (EW) in-sample in **all but 1 of 33 studies**. Honest out-of-sample cross-validation shrinks the advantage (there is an "out-of-sample penalty"), but PW still beat EW on the Out-of-Sample Validity Index in **26 of 33 studies (p = 0.001** under the no-difference null). PW combinations carried roughly **double the information** of EW once the training set reached **≥50% of the calibration variables**. Companion review (Colson & Cooke, 2018, *Review of Environmental Economics and Policy*, DOI 10.1093/reep/rex022) adds the sobering base fact: **fewer than one-third of individual experts were statistically accurate** on their seed questions — which is precisely why weighting exists.

*So what for PrismOS:* This is the single most buildable finding in the lane. Add **seed questions** to estimation sessions: 8–15 items drawn from the firm's own completed projects whose outcomes are known to the system but not the panel ("What fraction of our 2019–2023 Gate-3 projects passed validation?"). Score each rater's calibration + informativeness on the seeds, and use those as aggregation weights for the live Pf/Pv/Pc question. Below ~8 seeds, stay with equal weights — the paper's own penalty result says small seed sets don't support weighting.

### Hanea, McBride, Burgman & Wintle (2018) — discussion *and* weights, tested together
*Citation:* Hanea, A.M., McBride, M.F., Burgman, M.A. & Wintle, B.C. (2018). The value of performance weights and discussion in aggregated expert judgments. *Risk Analysis*, 38(9), 1781–1794. DOI: 10.1111/risa.12992. **Grade B** (peer-reviewed controlled elicitation experiments, known-answer questions).

*Finding:* Both structured discussion and performance-based weighting improved aggregate accuracy relative to equal-weight/no-discussion benchmarks — supporting the **combination**, not an either/or choice.

*So what for PrismOS:* Don't offer "Delphi mode" vs "weighted mode" as alternatives. The evidence-backed configuration is one pipeline: IDEA discussion (below) feeding performance-weighted aggregation.

---

## 3. The IDEA protocol: Delphi, repaired

### Hemming et al. (2018) — the IDEA practical guide
*Citation:* Hemming, V., Burgman, M.A., Hanea, A.M., McBride, M.F. & Wintle, B.C. (2018). A practical guide to structured expert elicitation using the IDEA protocol. *Methods in Ecology and Evolution*, 9(2), 169–184. DOI: 10.1111/2041-210X.12857. **Grade B** (peer-reviewed methods guide synthesising prior tests).

*Specification:* **I**nvestigate (experts privately study the question and give a first estimate with credible intervals) → **D**iscuss (facilitated; feedback against the group; purpose is resolving linguistic ambiguity and sharing evidence, *explicitly not* consensus) → **E**stimate (second, private estimate) → **A**ggregate (mathematically). The discussion round is in the protocol because testing (Hanea et al.) showed a single discussion stage inside a Delphi process improves accuracy.

*So what for PrismOS:* Re-specify the Modified Delphi workflow as IDEA, concretely: (a) Round-1 votes are private and locked before anyone sees the group; (b) elicitation format: for event probabilities (Pf, Pv, Pc), IDEA uses the three-step format (lowest, highest, best estimate); the four-step format applies to quantities and frequencies — this is what makes intervals scoreable later; (c) the discussion screen shows the anonymised distribution and rationales, not names; (d) there is **no consensus step** — the stored number is the aggregate, and the spread is stored with it as data, not treated as a problem to be argued away.

### Hemming, Armstrong, Burgman & Hanea (2020) — IDEA + Classical Model in the field
*Citation:* Hemming, V., Armstrong, N., Burgman, M.A. & Hanea, A.M. (2020). Improving expert forecasts in reliability: Application and evidence for structured elicitation protocols. *Quality and Reliability Engineering International*, 36(2), 623–641. DOI: 10.1002/qre.2596. **Grade A−** (peer-reviewed **field** case study — Australian Department of Defence reliability/procurement assessment).

*Numbers:* The average expert was severely overconfident: **90% credible intervals contained the true realisation only 36% of the time**. Equal-weight aggregation plus the discussion phase and a revised estimate improved calibration, statistical accuracy and Classical Model scores; performance-weighted aggregation then added further precision and information.

*So what for PrismOS:* This is the closest published analogue to estimating Pt/Pv for an engineering programme, and it is field evidence, not lab. Two direct design consequences: expect users' raw intervals to be drastically too narrow (build the UI accordingly — see §5), and the discussion-plus-revision round is not facilitation garnish; it is where a measurable share of the accuracy comes from.

---

## 4. Calibration, training, and tracking: the Good Judgment Project

### Mellers et al. (2014) — training, teaming, tracking (randomised, in a live tournament)
*Citation:* Mellers, B. et al. (2014). Psychological strategies for winning a geopolitical forecasting tournament. *Psychological Science*, 25(5), 1106–1115. DOI: 10.1177/0956797614524255. **Grade A** (peer-reviewed; randomised experiments embedded in the IARPA **field** tournament; 2,246 forecasters in Year 1).

*Numbers:* All three interventions improved both calibration and resolution. **Probability training** — a roughly one-hour module teaching reference classes, averaging multiple estimates, and bias traps — produced **about a 10% accuracy improvement** and beat scenario training, which beat no training. **Teaming** beat both crowd-belief and independent conditions (tournament summaries put teams at roughly **23% more accurate than individuals**). **Tracking** — promoting the top 2% into elite teams — produced the best forecasts of all.

*So what for PrismOS:* Two cheap, high-evidence features: (1) a 10–15 minute in-app training micro-module (base rates, outside view, overconfidence, averaging) gated before a user's first estimation session; (2) default estimation to a small team workflow rather than a single project-manager entry field. A Pf typed in by one person with no training and no panel is, on this evidence, the worst-supported configuration the app could offer — and it is close to what a bare numeric field does today.

### Mellers et al. (2015) — superforecasters: skill is real, persistent, and findable
*Citation:* Mellers, B. et al. (2015). Identifying and cultivating superforecasters as a method of improving probabilistic predictions. *Perspectives on Psychological Science*, 10(3), 267–281. DOI: 10.1177/1745691615577794. **Grade A** (peer-reviewed; **field** tournament data).

*Finding:* The top 2% identified on Year-1 accuracy **remained substantially more accurate in Year 2** — forecasting skill is a stable, measurable property of individuals, not luck, and it is predicted by scored track record rather than by seniority or credentials. Grouped into elite teams, superforecasters produced the tournament's most accurate forecasts (in Tetlock's reporting, outperforming even intelligence analysts with classified access by roughly 30%).

*So what for PrismOS:* Keep a **permanent, per-rater forecasting ledger**: every Pf/Pv/Pc/Ps estimate stored, scored against the gate outcome when it resolves (Brier score), and displayed in the panel view. This ledger is simultaneously (a) the firm's superforecaster-identification system, (b) the empirical input to Classical-Model weights once outcome history exists, and (c) the only honest way the app can ever claim its probabilities are improving.

### Satopää et al. (2014) — aggregation math: extremize the average
*Citation:* Satopää, V.A., Baron, J., Foster, D.P., Mellers, B.A., Tetlock, P.E. & Ungar, L.H. (2014). Combining multiple probability predictions using a simple logit model. *International Journal of Forecasting*, 30(2), 344–356. DOI: 10.1016/j.ijforecast.2013.09.009. **Grade A** (peer-reviewed; **field** tournament data plus theory).

*Finding:* A plain average of probability forecasts is **systematically underconfident**, because each forecaster holds only part of the information; the pool collectively "knows" more than the mean expresses. A simple logit **extremizing** transformation of the aggregate — pushing it away from 50% by a fitted amount — improved accuracy over the raw average on Good Judgment Project data.

*So what for PrismOS:* Add extremizing as an **optional, transparent** aggregation step: the parameter must be fitted from the firm's own resolved estimates (the theory says the right amount depends on information overlap, so a hard-coded constant would be cargo-culting), and the UI must show both the panel mean and the adjusted value. This is a principled, citable alternative to quietly nudging numbers — and it is exactly the kind of adjustment that must never be invisible in an app whose selling point is honest probabilities.

### McKenzie, Liersch & Yaniv (2008) — how overconfident intervals really are
*Citation:* McKenzie, C.R.M., Liersch, M.J. & Yaniv, I. (2008). Overconfidence in interval estimates: What does expertise buy you? *Organizational Behavior and Human Decision Processes*, 107(2), 179–191. DOI: 10.1016/j.obhdp.2008.02.007. **Grade B** (peer-reviewed **lab** experiments with professionals and students).

*Numbers:* People's **90% confidence intervals typically contain the true value only ~50% of the time** (literature range roughly 30–60%). Domain experts were **as overconfident as novices**: their interval midpoints were closer to the truth, but their intervals were narrower, netting the same hit rate. (Field corroboration: Hemming et al. 2020 above, 36% hit rate on 90% intervals, §3.)

*So what for PrismOS:* Never treat a user's self-rated confidence as data. Elicit intervals, store them, and once outcomes resolve, show each rater their personal hit rate ("your 90% ranges have contained the outcome 45% of the time") and auto-flag or widen intervals from chronically overprecise raters. Expertise improves the *point* estimate; it does not fix the *spread* — the UI should behave as if that is true, because it is.

---

## 5. Reference class forecasting: the outside view, with field results

### Flyvbjerg (2008) — the method and the problem it answers
*Citation:* Flyvbjerg, B. (2008). Curbing optimism bias and strategic misrepresentation in planning: Reference class forecasting in practice. *European Planning Studies*, 16(1), 3–21. DOI: 10.1080/09654310701747936. **Grade B+** (peer-reviewed; large **field** datasets).

*Numbers:* Forecast inaccuracy is large and *does not improve over time*: mean cost overruns in constant prices of **44.7% (rail), 33.8% (bridges and tunnels), 20.4% (roads)** across decades of data. Reference class forecasting (RCF) is specified in three steps: (1) identify a reference class of comparable past projects; (2) establish its outcome probability distribution; (3) position the specific project within that distribution. First applied in UK transport planning; endorsed by the American Planning Association in 2005.

*So what for PrismOS:* Implement the outside view as a **workflow step, not a tooltip**: before any panel vote on Pf/Pv/Pc, the estimation screen shows the reference-class distribution (the firm's own history, or a shipped benchmark table from §6) and requires the panel to position this project in it and record a reason for any placement above the class median. The base rate is shown *before* the Delphi vote so it anchors the vote — order matters, and this ordering is the entire mechanism.

### Park (2021) — did mandating RCF actually work? (UK natural experiment)
*Citation:* Park, J.E. (2021). Curbing cost overruns in infrastructure investment: Has reference class forecasting delivered its promised success? *European Journal of Transport and Infrastructure Research*, 21(2), 120–136. DOI: 10.18757/ejtir.2021.21.2.5504. **Grade B+** (peer-reviewed quasi-experimental **field** evaluation, 107 major projects).

*Numbers:* After the UK mandated RCF (2003), **average cost overrun fell from 38% to 5%** (before-and-after); in the with-and-without comparison the UK **exceeded its targeted probability of completing within budget by 12 percentage points**, while the US **underperformed by 17 points**. Caveat: quasi-experimental — concurrent reforms can't be fully excluded.

*So what for PrismOS:* The strongest field evidence available that compulsory base-rate anchoring changes real project numbers, not just lab scores. It justifies making the reference-class step a **required field** in the gate-estimation workflow rather than an optional analytics sidebar.

### Lovallo & Kahneman (2003) — the executive framing
*Citation:* Lovallo, D. & Kahneman, D. (2003). Delusions of success: How optimism undermines executives' decisions. *Harvard Business Review*, 81(7), 56–63. **No DOI** (magazine). **Grade C** (practitioner synthesis of peer-reviewed work).

*Content:* The inside view vs outside view distinction for corporate forecasts, including Kahneman's curriculum case — inside-view estimate 18–30 months; outside view: ~40% of comparable teams never finished, the rest took 7–10 years.

*So what for PrismOS:* Use as the citation in the "why am I being shown past projects?" explainer attached to the base-rate step. It is the reference executives already accept; just don't mistake it for primary evidence — Flyvbjerg and Park carry that load.

---

## 6. Base rates by stage: the gold, and where it exists

This is the category PrismOS most needs and the literature least supplies — with one spectacular exception.

### Wong, Siah & Lo (2019) — pharma's stage-transition table
*Citation:* Wong, C.H., Siah, K.W. & Lo, A.W. (2019). Estimation of clinical trial success rates and related parameters. *Biostatistics*, 20(2), 273–286. DOI: 10.1093/biostatistics/kxx069. **Grade A** (peer-reviewed; **field** registry data: 406,038 trial entries, 21,143 compounds, 2000–2015).

*Numbers:* Overall likelihood of approval from Phase I: **13.8%** (path-by-path likelihood of approval from Phase I — the paper's own method; the 6.9% figure sometimes cited from the same data is the phase-by-phase estimate — the two figures are different estimators, not a discrepancy). Phase success rates: **Phase I 66.4%, Phase II 58.3%, Phase III 59.0%**. Spread by area is enormous: oncology overall **3.4%** vs vaccines for infectious disease **33.4%** — a 10× difference, which is why a single generic base rate is nearly meaningless. **Caveats, stated plainly:** a published corrigendum corrected some of this paper's transition values, and its "probability of success" definition is looser than Hay et al.'s advancement measure — the transitions must not be multiplied together, nor mixed with Hay's table.

*So what for PrismOS:* This paper is the *template*, not the content: it proves a stage-by-stage base-rate table by segment can be built from an outcome registry and is decision-useful. PrismOS's equivalent — feasibility/development/validation/launch success rates by project type — should ship seeded from published tables (below) and be progressively replaced by each firm's own resolved history, which the per-rater/per-project ledger (§4) makes possible.

### Hay et al. (2014) — the independent corroboration, and a definitional warning
*Citation:* Hay, M., Thomas, D.W., Craighead, J.L., Economides, C. & Rosenthal, J. (2014). Clinical development success rates for investigational drugs. *Nature Biotechnology*, 32(1), 40–51. DOI: 10.1038/nbt.2786. **Grade A** (peer-reviewed analysis of BioMedTracker **field** data; 4,451 drugs, 5,820 phase transitions, 2003–2011).

*Numbers (stricter "advanced to next phase" definition):* Phase I→II **64.5%**, Phase II→III **32.4%**, Phase III→filing **60.1%**, filing→approval **83.2%**; overall likelihood of approval **10.4%**. The Phase II efficacy transition is the dominant attrition point — roughly two-thirds of programmes completing Phase II do not advance.

*So what for PrismOS:* Two independent datasets agree on the overall magnitude (10–14%) while differing sharply on one transition (Phase II: 58.3% vs 32.4%) purely because of definition. Design rule: **every base rate PrismOS displays must carry its operational definition, cohort, and date range next to the number.** An unlabelled base-rate table is a future bug report.

### Stevens & Burley (1997) — the universal success curve (general NPD)
*Citation:* Stevens, G.A. & Burley, J. (1997). 3,000 raw ideas = 1 commercial success! *Research-Technology Management*, 40(3), 16–27. DOI: 10.1080/08956308.1997.11671126. **Grade B−** (industry-journal synthesis; **field** data but methods thin and pre-2000).

*Numbers:* ~**3,000 raw ideas** per commercial success; **1 in 300** at patent-disclosure stage; **1 in 125** at small-project stage; **~11%** of projects that survive detailed analysis ultimately succeed; **~25%** at major development; **~60% of launches succeed**. Triangulated from patent-commercialisation tracking, venture-capital experience, and project literature, which agreed closely.

*So what for PrismOS:* The only published stage-by-stage success curve for general (non-pharma) NPD, and the natural seed for PrismOS's default early-gate base rates. Note the cross-validation: its ~60% launch success and its low early-stage rates sit comfortably alongside Cooper's Table 1 average (54.8%) — two independent traditions landing in the same place, which raises confidence in both. Disclose its age and provenance in the UI; a 1997 curve presented as current fact would repeat exactly the sin this research pass exists to prevent.

**Honest gap:** outside pharma, there is **no modern, registry-based, stage-by-stage success table for corporate NPD** in the open literature. Pf and Pv specifically have no published base-rate table anywhere this lane could find. That absence is itself a finding: PrismOS cannot buy its way to Pf/Pv base rates from the literature — it has to *generate* them from user outcome data over time, which makes the outcome-ledger features (§4) strategically central, not nice-to-have.

---

## 7. Premortems: useful, and routinely oversold

### Mitchell, Russo & Pennington (1989) — prospective hindsight, the actual evidence
*Citation:* Mitchell, D.J., Russo, J.E. & Pennington, N. (1989). Back to the future: Temporal perspective in the explanation of events. *Journal of Behavioral Decision Making*, 2(1), 25–38. DOI: 10.1002/bdm.3960020103. **Grade B** (peer-reviewed **lab** experiments).

*Numbers (corrected 2026-12-15):* Mitchell, Russo & Pennington (1989) found that outcome certainty (not temporal perspective) affected explanations — explanations for sure events were longer and contained a higher proportion of episodic reasons. No percentage figure appears in the abstract, and no correctness measure was taken; the popular '30%' figure is unattributed in the abstract and Klein's '30% more correct' form is a misquote. Treat any 30% figure as unverified pending the full text.

### Klein (2007) — the premortem procedure
*Citation:* Klein, G. (2007). Performing a project premortem. *Harvard Business Review*, 85(9), 18–19. **No DOI** (magazine). **Grade C** (practitioner method paper).

*Flag:* Klein's column states prospective hindsight "increases the ability to **correctly identify** reasons for future outcomes by 30%." The word "correctly" is Klein's addition, and the 30% figure itself is unattributed in the 1989 abstract (see corrected Numbers above) — treat any 30% figure as unverified pending the full text. This misquote is now endemic in consulting material — PrismOS must not reproduce it.

*So what for PrismOS (both sources):* Build the premortem as a structured worksheet at Gate 2/Gate 3 — independent written failure reasons first, then sharing and prioritisation — whose output (the named failure modes) is **required reading in the IDEA discussion round**. Its evidenced function is surfacing risks the panel already knows but won't say out loud. It is a feeder into probability estimation, never a probability input, and its marketing copy must not carry any 30% figure (unverified — see above), let alone "30% more accurate."

---

## 8. Synthesis: the estimator stack PrismOS should build

Ordered as a user would meet it at a gate:

1. **Base rate first (outside view).** Show the reference-class distribution — shipped segment table (Stevens & Burley for general NPD; pharma tables as the worked example of format) replaced progressively by the firm's own history — and require the panel to position the project in it. *(Flyvbjerg 2008; Park 2021; Wong 2019; Hay 2014.)* **Labelling note:** presenting the base rate before Round 1 is a PrismOS/RCF addition (Flyvbjerg) that deviates from the IDEA protocol, which introduces background information only after Round 1; it must be labelled PrismOS-derived, not IDEA.
2. **Train once.** A short probability-training module before a user's first session. *(Mellers 2014 — ~10% accuracy gain for ~1 hour; the cheapest effect size in this entire report.)*
3. **Elicit in IDEA format.** Private estimates in the three-step format for event probabilities (lowest, highest, best estimate; four-step for quantities/frequencies) → anonymised feedback → facilitated discussion (ambiguity and evidence, not consensus) → private re-estimate → mathematical aggregation. No consensus number, no single-manager entry. *(Hemming 2018; Rowe & Wright 1999.)*
4. **Premortem before discussion.** Independent failure-mode generation feeding the discussion round; labelled honestly. *(Mitchell et al. 1989; Klein 2007.)*
5. **Seed questions + performance weights.** Once ~8–15 known-outcome seeds (or resolved past estimates) exist per panel, weight raters by calibration × informativeness (Classical Model); equal weights until then. *(Colson & Cooke 2017; Hanea et al. 2018; Hemming et al. 2020.)*
6. **Extremize transparently, if at all.** Optional logit adjustment of the panel aggregate, parameter fitted to the firm's own resolved history, both numbers displayed. *(Satopää et al. 2014.)*
7. **Score everything, forever.** Every estimate Brier-scored at resolution; per-rater hit rates and calibration displayed back; chronically overprecise raters' intervals flagged. *(Mellers 2015; McKenzie et al. 2008.)*

**What this means for the three problem probabilities specifically:**
- **Pf (feasibility):** no Cooper method, no literature base-rate table. Best available: reference class = the firm's own feasibility-stage history (or Stevens & Burley's early-stage curve as a disclosed seed), estimated via the stack above. Any Pf in PrismOS today that comes from a bare numeric field is the least defensible number in the app.
- **Pv (validation):** same stack; pharma's Phase II→III transition is the cautionary tale — the validation-type transition is where attrition concentrates and where definitions move the number by 25+ points, so PrismOS's Pv definition must be printed wherever Pv appears.
- **Ps (PRISM):** the forecasting literature cannot recover Cooper's undisclosed algorithm, but it does say what a *defensible substitute* looks like: a score-to-probability mapping is a calibration claim, and calibration claims are testable — fit the mapping on resolved projects, publish its Brier score in the app, and update it. That converts PrismOS's current "approximation, trust us" posture into "approximation, here is its measured accuracy," which is the strongest position the evidence allows.

**Lab-vs-field honesty note.** The Delphi and overconfidence-interval results rest substantially on laboratory studies; the Classical Model, IDEA-reliability, Good Judgment Project, RCF-UK, and pharma base-rate results are field evidence and were weighted accordingly in the stack above. Where lab and field disagree in this literature, the field result was followed (e.g., discussion helps in field IDEA applications despite mixed lab Delphi results).

---

*Companion file: `lane-E-sources.csv` (19 rows, same sources, registry format). Prepared for the PrismOS innovation research pass, Lane E, 2026-12-15.*
