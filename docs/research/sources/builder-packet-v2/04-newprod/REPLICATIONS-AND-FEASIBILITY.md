# NewProd — Replications, Secondary Data, and Re-Make Feasibility

**Lane 3 deliverable, NewProd reconstruction project — 2026-12-15**

Scope: everything published *about* NewProd's performance and data — by Cooper and by
others — and a judgement of what a re-make can and cannot recover. Every claim is
flagged **[PRIMARY]** (read in the original publication, in full text or page image)
or **[SECONDARY]** (reported by a later author; not independently verified against
the original). Derived quantities computed for this report are flagged **[DERIVED]**.

Headline result, stated up front: **NewProd does not need to be "refit" from group
statistics — its estimating equation was published in full, twice.** Cooper (1981)
prints the complete multiple-regression equation (8 factor coefficients + constant,
R², standard error), the full 48-variable list, and the factor loadings. Cooper (1992)
prints a second, refined model (30 questions → 9 factors) with its own complete
coefficient set, the full questionnaire wording, and a worked case (Ceram) whose five
published score→probability pairs let the score→probability conversion be recovered
and verified. The one component never published for either version is the
**factor-score coefficient matrix** (the weights that turn item ratings into factor
scores). That single gap — not the regression — is what a re-make has to engineer
around. Details and evidence below.

---

## 1. The original model — Cooper (1981) [PRIMARY]

Cooper, R.G. "An empirically derived new product project selection model." *IEEE
Transactions on Engineering Management* EM-28(3), 54–61, August 1981. Full text held
(owner's copy, not in this repository);
all tables below read from the paper itself.

### 1.1 Construction

- Sample: **195 launched industrial new-product projects** (102 successes, 93
  failures) from ~103 Canadian firms. Outcome = degree of success/failure on a
  **−5…+5 scale** of profitability vs. the firm's minimum acceptable level.
- **48 screening variables** (the subset of an 80-variable pool knowable before
  development), each rated 0–10. The paper's Appendix prints the wording of the
  screening variables.
- Factor analysis (principal factors, varimax, SPSS): **13 factors**, eigenvalues > 1,
  explaining **69.3%** of variance. Factor names and % variance: Newness to the Firm
  19.6; Overall Project/Company Resource Compatibility 17.2; Product Superiority and
  Uniqueness 12.3; Market Competitiveness 11.3; Product Technical Complexity and
  Magnitude 8.9; Product Uniqueness and Innovativeness (First to Market) 6.1;
  Competitive Strength 4.9; Market Need, Growth and Size 4.8; Product Determateness
  3.6; Production and Technological Newness 3.4; Technical Resource Compatibility 2.9;
  Product Customness/Specialization 2.7; Economic Advantage of Product (lack of) 2.1.
- **Table II prints the factor loadings** of the variables on all 13 factors (the
  variables loading on each factor, with loadings) — the factor *structure* is fully
  public. Factor scores for each case were computed from the 48 variables "and the
  factor score coefficients" — the coefficients themselves are **not** printed.

### 1.2 The estimating equation (Table III) [PRIMARY]

Multiple regression of the −5…+5 outcome on factor scores; 8 of 13 factors retained.
Product Score **PS = Σ bᵢ·Fᵢ + 0.328**; PS > 0 predicts success, PS < 0 failure.

| Factor | b | std. β | F |
|---|---|---|---|
| Product Superiority & Uniqueness (PSU) | **1.744** | 0.463 | 68.7 |
| Overall Project/Co. Resource Compatibility (RC) | **1.138** | 0.307 | 30.0 |
| Market Need, Growth and Size (MN) | **0.801** | 0.199 | 12.5 |
| Economic Disadvantage of Product (ED) | **−0.772** | −0.179 | 10.2 |
| Newness to the Firm (NF) | **−0.354** | **−0.956 as printed** | 2.9 |
| Technological Resource Compatibility (TC) | **0.342** | 0.088 | 2.5 |
| Market Competitiveness (MC) | **−0.301** | **+0.080 as printed** | 2.0 |
| Product Customness/Specialisation (PC) | **−0.225** | −0.054 | 0.9 |
| Constant | **0.328** | | |

R² = 0.420; adjusted R² = 0.395; F(8,186) = 16.83; **Std. Error = 2.73**.

Two anomalies are **in Cooper's original table** (verified against the Bronnenberg
reprint — they are not transcription errors introduced later): the standardised β
for Newness (−0.956) is implausible next to its F of 2.9 and is almost certainly a
print typo for ≈ −0.096; and the β for Market Competitiveness is printed positive
(+0.080) although its b is negative. Neither affects the usable equation, which
depends only on the b's.

Cooper also ran **linear discriminant analysis** on the same data (footnote):
it yielded "a virtually identical model, but with somewhat inferior predictive
ability" — which is why the published model is the regression. Any LDA reconstruction
is therefore a re-derivation of something Cooper himself found slightly worse.

### 1.3 Validation (Table IV) [PRIMARY]

Validation was **cross-split-half**: the sample was randomly halved, a model fitted
on each half, and each tested on the other half; the two half-models were "virtually
identical," with predictive abilities of **85.6% and 82.7%**. The combined model's
confusion matrix (Table IV): predicted-success row 90 actual successes / 19 actual
failures (109); predicted-failure row 12 / 74 (86); totals 102/93/195 → **84.1%
correct overall**; mean prediction error 2.47 on the −5…+5 scale. The model predicted
failures somewhat better than successes: P(failure | predicted success) = 17.4%;
P(success | predicted failure) = 14.0%.

### 1.4 The probability conversion [PRIMARY + DERIVED]

Cooper (1981, text + footnote 9): "The product score's distance from the zero point
yields the probability of success or failure… the computed t value, using a
prediction interval of 2.73, yields the probabilities." I.e. the published conversion
is a t/probability calculation on PS / 2.73. Section 6 verifies this numerically
against Cooper (1992)'s worked case: **P(success) ≈ Φ(PS / 2.73)** reproduces all
five published Ceram probabilities within one percentage point (the normal CDF is the
large-df limit of the t calculation Cooper describes; Bronnenberg & van Engelen
independently note the predicted score "may be treated as Student-distributed"
because the Canadian n = 195).

---

## 2. The refined system — Cooper (1985; 1992) [PRIMARY]

Cooper, R.G. "The NewProd System: The Industry Experience." *Journal of Product
Innovation Management* 9, 113–127, 1992 (updating the 1985 JPIM system paper,
Cooper 1985, JPIM 2:34–44). Full text held (owner's copy); tables and figures read from
page images.

### 2.1 What changed

Users found 48 questions too many (respondent fatigue). By a "brute force"
leave-one-variable-out procedure — remove a variable, redo factor analysis +
regression, check explanatory power — the model was refined to **30 variables,
9 orthogonal factors, still ~40% variance explained**. In operational use: up to 12
evaluators rate the project on the 30 questions (0–10), each rating paired with a
**confidence rating (0–10)**; a "mean weighted evaluator" (confidence-weighted)
combines them. New data (including European, consumer-goods and financial-services
cases) were used to build industry/region variants; Cooper reports the Table 1
coefficients were "remarkably constant" across those databases.

### 2.2 The 1992 equation (Table 1) [PRIMARY]

Factors via PCA/varimax on the standardised 30 variables; stepwise multiple
regression (equation significant at 0.001, factors at 0.05):

| # | Factor | b |
|---|---|---|
| 1 | Product superiority/quality | **1.48** |
| 2 | Economic advantage to the user | **0.86** |
| 3 | Overall company/project fit | **1.19** |
| 4 | Technological compatibility | **0.23** |
| 5 | Familiarity to the company (reverse of newness) | **0.49** |
| 6 | Market need, growth and size | **0.70** |
| 7 | Competitive situation (ease of penetration) | **0.25** |
| 8 | Defined opportunity | **0.30** |
| 9 | Project definition | **0.23** |
| | Constant | **0.33** |

The table's note states the operational pipeline explicitly: "variables are first
standardized and then reduced to the nine factors via the **30 × 9 factor score
coefficient matrix (not shown here)** to yield factor scores. The regression
coefficients (above) are then multiplied by factor scores and summed to yield a
product score and probability of success." — the factor-score matrix is, again,
withheld. Note the 1992 factors are re-oriented so all coefficients are positive
(familiarity instead of newness; competitive *situation* scored as ease of entry).

### 2.3 The questionnaire is fully published [PRIMARY]

Appendix A of Cooper (1992) prints the complete 30-question instrument with anchor
phrases, in five blocks — Q1–8 *Resources required* (financial, R&D, engineering,
marketing research, management, production, salesforce/distribution,
advertising/promotion adequacy); Q9–11 *Nature of project* (innovativeness;
specification clarity; technical-solution clarity); Q12–15 *Newness to the company*
(customers, product class, customer need, competitors); Q16–22 *The final product*
(unique features, superiority, customer cost reduction, unique job, quality, relative
price, first-to-market); Q23–30 *Our market* (need, size, growth, price competition,
number of competitors, dominant competitor, customer satisfaction with incumbents,
rate of needs change). Each item takes a 0–10 rating + 0–10 confidence. A re-make can
reproduce the instrument verbatim from this appendix.

### 2.4 The five validations (Table 3) [PRIMARY]

| Study | n | % correct | Basis |
|---|---|---|---|
| Original development (Canada) | 195 | 84% | Split-half cross-validation within the 195-case build sample (each half's model tested on the other half; 85.6% / 82.7%, pooled 84.1%) — not an external holdout |
| North American study by author | 179 | 73% | **New cases**, 123 firms, ~60/40 success/failure; confusion matrix (Table 2): 77 TP, 37 FN, 11 FP, 54 TN → 131/179 = 73.2%. Results attenuated: only 28 of the 30 model variables had been measured, mean substitution used |
| Dutch test (Bronnenberg & van Engelen) | 19 | 84% | New cases (Section 3) |
| Danish test | 26 | 77% | New cases; data also used to create DanProd (Section 4) |
| P&G test | 60 | ~80% | Modified NewProd (original 195 + 60 P&G cases); of predicted successes 80% succeeded in test market, 60% were financial successes nationally; of predicted failures only 5% were financial successes nationally. Source is a P&G internal report (Dec 1989), quoted with permission — the underlying document is not public |

Two internal inconsistencies to flag: the Danish result is **77% in the text and
Table 3 (20/26) but 73% in the Figure 2 caption** (19/26) — unresolved in the paper.
And the honest out-of-sample number for the general model is the **73.2%** North
American test, not the headline 84% (which is split-half on development data).
Cooper himself lists the standing criticisms: all validations are retrospective,
not longitudinal/real-time; and a general model lacks firm-specific face validity
(his rebuttal: coefficients proved similar across contexts, and firm-specific
variants — P&G, Exxon, Scandinavia — were only "marginally better").

### 2.5 The Ceram worked example [PRIMARY]

A proposed synthetic-latex ceramic binder from a multinational synthetic-materials
producer, evaluated pre-development by 4 evaluators. Published outputs (Figure 5):
product scores Barker 1.91, Davis 2.80, Hamilton 4.05, Harris −0.83, confidence-
weighted mean **2.53**; success likelihoods 76%, 85%, 93%, 38%, mean **83%**.
Factor profile as percentiles vs. the NewProd database (Figure 3): Product
Superiority/Quality 79; Economic Advantage 46; Overall Fit 69; Technological
Compatibility 43; Familiarity 40; Market Need/Growth/Size 53; Competitive Situation
91; Defined Opportunity 93; Project Definition 26. A sensitivity analysis
(Figure 6) recomputes likelihood under optimistic/pessimistic factor swings
(e.g. Product Superiority 74%–89%). Decision taken: GO to the next phase with
specified market/technical studies. Ceram is a complete published end-to-end test
vector for any re-implementation (Section 6).

Distribution facts (Cooper 1992, footnotes): NewProd² was installed in almost 100
firms; US marketing by the Adept Group (Huntington, CT), Temple Barker & Sloane for
electronics/telecom, Alec Pettit in the UK; **in Scandinavia it was sold as
"DanProd" by the Danish Technological Institute, Copenhagen** (Section 4).
Firm-specific versions were built for Exxon Chemicals and P&G, who also supplied
case histories.

---

## 3. The Dutch replication — Bronnenberg & van Engelen (1988) [PRIMARY]

Bronnenberg, J.J.A.M. & van Engelen, M.L. "A Dutch test with the NewProd-Model."
*R&D Management* 18(4), 321–332. DOI 10.1111/j.1467-9310.1988.tb00607.x. **Full text
obtained** (open access, University of Twente repository) and read in full, tables
verified from page images. This is the only fully independent, fully published
replication of NewProd as a predictive instrument.

### 3.1 Design

- 9 Dutch corporations; 28 projects selected — per firm one success, one failure,
  one not-yet-launched. **19 had known outcomes** (9 successes, 10 failures;
  4 consumer, 15 industrial; chemicals the largest group). The 9 unlaunched projects
  were reserved for a future a priori test (no results in this paper).
- Teams of ≥3 (typically 5: project leader, marketing, production, R&D, sales) rated
  the 48 variables individually in plenary sessions; the "actual" outcome was the
  confidence-weighted mean of members' profitability ratings on the −5…+5 scale.
- Scores were computed with **the first version of the NewProd software, distributed
  by CIIM** (Centre d'Innovation Industrielle de Montréal) — i.e. they applied
  Cooper's Canadian coefficients as published, with no refit. Their Table 1 reprints
  Cooper (1981)'s regression table; I verified it cell-by-cell against Cooper (1981)
  Table III — **identical**, including the two β anomalies noted in §1.2.
- Stated limitations: small n; retrospective (a posteriori) ratings; sample
  composition differs from Canada; conclusions "casuistic."

### 3.2 Classification replicates exactly; the scores do not

Confusion matrices [PRIMARY]: Canada (their Table 2, = Cooper 1981 Table IV):
90/19/12/74 → 84.1%. Netherlands (their Table 3): predicted-success 9 correct /
3 failures; predicted-failure 0 successes missed / 7 failures → **16/19 = 84%**.
All three Dutch errors were failures predicted as successes; no success was missed.

But the *score values* are badly calibrated — the paper's central practical warning:

- Best-fit line: **predicted PS = 0.59 × actual PS + 0.74** (strong shrinkage toward
  the mean instead of the ideal 1.0 slope).
- Mean error **−1.64** for successes (systematically under-predicted) and **+2.19**
  for failures (over-predicted); both significantly different from 0 (t = −1.78 at
  90%; t = 2.53 at 95%, against the model SE of 2.73).
- Of the wrongly classified cases, only one deviated by more than the standard error.
- Their verdict: use NewProd for classification of clear-cut cases; "be very careful
  to base decisions on the predicted degree of success" — the grey area widens
  because the effective prediction line is flatter than the ideal line. (They note
  Cooper 1985 himself concedes the product score's value is "rather limited.")

Cooper's later retellings round this study to "83%" (e.g. his 2021/2023 pieces);
the primary paper says 84%.

### 3.3 Case-level data — Table 4 [PRIMARY]

The paper publishes predicted and actual PS for **all 19 Dutch cases** — the only
case-level NewProd dataset in print. Transcribed from the journal page (p. 326):

| Successes | Pred. | Act. | Err. | Failures | Pred. | Act. | Err. |
|---|---|---|---|---|---|---|---|
| #01 | 1.2 | 2.8 | −1.6 | #03 | −0.8 | −3.2 | 2.4 |
| #04 | 0.1 | 3.7 | −3.6 | #05 | −1.0 | −3.3 | 2.3 |
| #08 | 2.6 | 4.0 | −1.4 | #07 | −0.8 | −3.0 | 2.2 |
| #12 | 2.1 | 2.4 | −0.3 | #11 | −0.7 | −4.5 | 3.8 |
| #15 | 2.5 | 3.0 | −0.5 | #14 | 1.4 | −2.5 | 3.9 |
| #16 | 2.2 | 3.1 | −0.9 | #17 | −0.3 | −1.7 | 1.4 |
| #20 | 0.9 | 3.5 | −2.6 | #21 | 0.3 | −1.7 | 2.0 |
| #23 | 0.8 | 3.6 | −2.8 | #22 | 1.8 | −0.5 | 2.3 |
| #27 | 1.5 | 2.6 | −1.1 | #25 | −2.5 | −3.3 | 0.8 |
| | | | | #26 | −2.0 | −2.8 | 0.8 |

Mean errors: successes −1.64, failures +2.19. (Errors as printed = predicted − actual
in magnitude convention of the paper; signs as in the original table.)

### 3.4 Group-mean factor profiles — Figure 2, and implied factor scores [PRIMARY + DERIVED]

Figure 2 (p. 328) plots, for Dutch successes and failures separately, each factor's
**profile element = bᵢ × (group mean factor score)**. Read from the page image:

| Factor | b | Element, successes | Element, failures |
|---|---|---|---|
| PSU | 1.744 | 0.48 | −0.48 |
| RC | 1.138 | 0.25 | **+0.19** |
| MN | 0.801 | 0.18 | −0.19 |
| ED | −0.772 | 0.16 | −0.15 |
| NF | −0.354 | 0.01 | −0.02 |
| TC | 0.342 | 0.06 | −0.05 |
| MC | −0.301 | 0.05 | −0.12 |
| PC | −0.225 | 0.03 | **+0.05** |

Elements + constant reproduce the group mean predicted scores: successes
1.22 + 0.328 = 1.548 ≈ printed 1.54 ✓; failures −0.77 + 0.328 = −0.44 (the paper
prints "0.46" for the failures' mean PS with the minus sign apparently lost in
print — the arithmetic gives ≈ **−0.46**; flagged, not silently corrected).

Dividing elements by coefficients **[DERIVED]** recovers the **Dutch group-mean
factor scores** (in Cooper's factor-score units) — the only group-level factor
statistics published for any NewProd sample:

| Factor | Successes | Failures |
|---|---|---|
| PSU | 0.275 | −0.275 |
| RC | 0.220 | 0.167 |
| MN | 0.225 | −0.237 |
| ED | −0.207 | 0.194 |
| NF | −0.028 | 0.056 |
| TC | 0.175 | −0.146 |
| MC | −0.166 | 0.399 |
| PC | −0.133 | −0.222 |

Their substantive diagnosis: in the Dutch data, resource compatibility and
customness scored *positive for failures too* — which is exactly why failures were
over-predicted. **No equivalent group means, centroids, or covariance are published
for the Canadian sample anywhere found** (see §7).

### 3.5 The Threshold-Check variant [PRIMARY]

Bronnenberg & van Engelen's own addition: a **non-compensatory veto**. A predicted
success is reclassified as failure if *any* of its 8 profile elements falls below a
per-factor threshold, where each threshold = the lowest element value observed among
actual successes. Applied only to predicted successes (the harmful error direction).
Worked example in the paper: a project with PS = 0.78 rejected for a very poor market
element and poor technical-resource fit. Result (their Table 6): predicted-success
9 correct / 1 failure; predicted-failure 0 / 9 → **18/19 = 95%**.

Mandatory caveat (theirs, and it is decisive): the thresholds were estimated from
the same 19 cases they were then applied to — the 95% is **in-sample on n = 19**,
and they state it is therefore "likely an overestimate"; the check also cannot by
construction improve failure predictions, and with thresholds set at observed
minima it may accept "hypothetical low values" and fail to reclassify. Treat 18/19
as a design idea (per-factor vetoes on top of a compensatory score), not as a
validated accuracy figure.

---

## 4. DanProd — what it actually was [PRIMARY for the core facts]

The brief for this lane assumed DanProd might be an independent Danish model. The
primary source settles it: **DanProd is NewProd under its Scandinavian trade name.**

- Cooper (1992, p. 115, footnote 2) [PRIMARY]: "Often under different names. For
  example, in Scandinavia, NewProd is called 'DanProd' and is available from the
  Danish Technological Institute, Copenhagen."
- Cooper (1992, validation item 4) [PRIMARY]: DTI gathered data on **26 new Danish
  cases** using a 48-variable questionnaire (including the 30 NewProd variables) plus
  the scaled success/failure measure, in moderate-to-high-technology industrial
  firms. Scored with the *general* NewProd model: **20/26 = 77% correctly
  classified** (Figure 2 caption says 73% — internal inconsistency, §2.4). "These
  Danish cases have been used to modify NewProd slightly to create DanProd, the
  Scandinavian version of NewProd." So DanProd = the general model **slightly
  recalibrated on 26 Danish cases**; the modified coefficients were never published.
- The DTI publication trail [SECONDARY — bibliographic records only]: Arleth, J.H.,
  *DanProd: A Model of Assessment of New Product Ideas and Projects* (DTI) — known
  from its citation in a JPIM knowledge-capture paper's reference list; Sørensen,
  E.L., "Managing the Innovation Process by Means of Stage/Gate Systems and Decision
  Support Tools," Danish Technological Institute, Taastrup. A DTU (Technical
  University of Denmark) course handbook from 2000–01 lists final assessment "using
  the software DANPROD," confirming the software circulated in Denmark. No factor
  set, coefficients, or accuracy claim beyond Cooper (1992)'s 77% was retrievable
  from any legally accessible source; the Arleth volume itself is the item that
  would close this (see shopping list, §8).

Bottom line for the re-make: there is no separate DanProd statistics to recover —
only an unpublished slight recalibration of the published model on 26 cases.

---

## 5. Other replications, critiques, and secondary treatments

### 5.1 Song & Parry — China (1994) [SECONDARY]

Parry, M.E. & Song, X.M. "Identifying New Product Success in China." *JPIM* 11(1),
15–30, 1994. A **design replication**, not an instrument replication: 129 Chinese
state-owned enterprises, 258 success/failure projects (per textbook accounts), with
an instrument mirroring Cooper's Canadian study. Findings (per the University at
Buffalo annotated bibliography and textbook summaries): four correlates of success
(relative product advantage foremost; market-derived idea; activity proficiencies;
market size/potential) and two of failure (production-process newness; competitive
intensity) — broadly confirming Cooper's factor pattern in a very different economy.
They did **not** apply Cooper's published coefficients or report a NewProd
classification accuracy. Köksal (1998) [SECONDARY] groups it with the Dutch study as
the two systematic replications of "the Canadian study" — accurate for the research
design, but only the Dutch study tested the *model*.

### 5.2 Methodological critiques [SECONDARY]

Köksal (1998), "The Methodological Review of the Studies Investigating the Success
and Failure Factors in New Product Development" — reviews the NewProd-family studies
methodologically (retrospective designs, informant issues); it does not refit or
re-test the equation. The standing criticisms of NewProd-as-instrument, from Cooper
(1992) himself and the Dutch paper, are the ones that matter for a re-make:
retrospective (not prospective) validation everywhere; score calibration/shrinkage
(Bronnenberg); general-vs-firm-specific tension (Cooper's own §, with the
"marginally better" verdict on customised versions). Meta-analyses in the
Henard & Szymanski / Evanschitzky line treat Cooper's *success factors* (product
advantage etc.) as evidence, not the NewProd equation as an instrument — no
meta-analytic refit of NewProd exists. Maidique & Zirger's model is a separate
model on a separate (Stanford Innovation Project) sample, not a replication.

### 5.3 Bloemendal (2010) — "The NewProd system revisited" [SECONDARY — use with care]

Ewoud Bloemendal, Utrecht University, Course Method Engineering 2010 (student course
paper; owner's copy). A process-level (PDD) redescription of NewProd based on Cooper
1985/1992, useful for the operational workflow: 3–10 evaluators (Cooper 1992 says up
to 12; ideal 6–8), preliminary (non-evaluative) meeting → independent rating +
confidence → computation (factor scores, impact table, per-evaluator project score,
success likelihood, confidence-weighted "mean weighted evaluator") → debriefing on
disagreements → re-rating → GO/KILL. It also reproduces the Ceram example from
Cooper (1992) accurately (scores 1.91/2.80/4.05/−0.83, mean 2.53; 83%).

**Warning — its Table 1 coefficient mapping is corrupted.** Bloemendal assigns
1.744 to "Product superiority/quality" ✓ but then 1.138 to "Economic advantage"
(actually RC's coefficient), 0.801 to "Overall company-project fit" (actually MN's),
a **0.722 that exists in neither published model** to "Technological compatibility,"
0.342 to "Market need" (actually TC's 1981 coefficient), and drops the negative
signs from Market competitiveness (−0.301 → "0.301") and Product scope/customness
(−0.225 → "0.225"). It appears to be a scrambled blend of the 1981 and 1992 tables.
It also gives the rating scale as 1–10 where the primary sources say 0–10. **Do not
source any coefficient from Bloemendal** — cite Cooper (1981) Table III or Cooper
(1992) Table 1. This is a clean example of why the re-make must be built from the
primary tables only.

### 5.4 Textbook treatments [SECONDARY]

Textbook accounts (e.g. the Product and Services Management text sampled for this
lane) consistently describe "NewProd I" as **11 differentiating factors** — that is
the 1979 *Journal of Marketing* dimensions paper's framing (success/failure
dimensions), distinct from the 1981 model's 13 factors → 8-factor regression and
from the 1992 system's 9 factors. The three numbers (11 / 13→8 / 9) refer to three
different publications and are routinely conflated in secondary writing; the
re-make documentation should keep them separate. Cooper (1980, *Research
Management*) is reported [SECONDARY] as describing "fifteen factors" in one
rendering — unverified against the original, which remains a library item.

---

## 6. Verification computations performed for this report [DERIVED]

1. **Bronnenberg Table 1 vs. Cooper (1981) Table III** — cell-by-cell identical
   (coefficients, β's including both anomalies, constant, R², F, SE). The 1988
   reprint is a faithful copy of the 1981 original.
2. **Score→probability conversion.** Φ(PS/2.73) against Cooper (1992)'s five
   published Ceram pairs: PS 1.91 → 75.8% (published 76%); 2.80 → 84.7% (85%);
   4.05 → 93.1% (93%); −0.83 → 38.1% (38%); 2.53 → 82.3% (83%). Max deviation
   0.7 points. The conversion Cooper describes in prose (t value with prediction
   interval 2.73) is thus numerically recovered; the residual on the weighted mean
   (82.3 vs 83) is consistent with t-table/software rounding in the original
   program. Note the 2.73 is the *1981* model's standard error; the 1992 paper
   prints no SE, yet the same divisor reproduces its published probabilities.
3. **Dutch group means.** Figure 2 elements sum (+ constant) to the printed group
   mean predicted scores (successes exactly; failures after restoring a evidently
   dropped minus sign), and element ÷ coefficient yields the group-mean factor
   scores tabulated in §3.4.
4. **179-case matrix.** Cooper (1992) Table 2's cells sum to 179 and give
   131/179 = 73.2%, matching his stated 73%.

---

## 7. The public-data hunt — what exists and what does not

**Published and usable:**
- Both complete regression equations (1981: 8 factors + constant; 1992: 9 factors +
  constant), with R² / SE (1981) — the models themselves, no refit needed.
- Factor *structure*: 1981 loadings for all 48 variables on 13 factors (Table II);
  1992 factor definitions; both questionnaires' full wording (1981 Appendix;
  1992 Appendix A, 30 items with anchors).
- The probability conversion (§1.4, §6.2).
- Case-level data: Dutch 19 cases, predicted + actual PS (Bronnenberg Table 4) —
  enough to test any re-implementation's score pipeline end-to-end *if* factor
  scores were available, and to reproduce the shrinkage analysis.
- Group-level data: Dutch group-mean profile elements → implied group-mean factor
  scores (§3.4) for the 1981 factor space.
- Confusion matrices for Canada (195), North America (179), Netherlands (19);
  summary percentages for Denmark (26) and P&G (60).
- One complete worked case (Ceram) with per-evaluator scores, probabilities, and
  factor percentiles.

**Not published anywhere found:**
- **The factor-score coefficient matrices** (48×13 for 1981; 30×9 for 1992). Cooper
  (1992) says so explicitly: "(not shown here)." These lived in the CIIM/NewProd
  software. Without them, item ratings cannot be converted into Cooper's factor
  scores exactly.
- Canadian group means/centroids, pooled covariance, or case-level data for the
  195 (or the 179, 26, or 60) — so the brief's hypothesised route "group statistics
  → LDA refit" is **not executable**: the group statistics for the estimation sample
  were never published (and Cooper's own LDA was the inferior variant anyway).
- Item means/SDs needed to standardise new ratings into the original metric
  (the 1992 pipeline standardises variables first — against database statistics
  that are not printed; Ceram's percentiles imply the software held the database
  distribution, which is likewise unpublished).
- DanProd's recalibrated coefficients; the P&G and Exxon firm-specific variants;
  the 9 Dutch not-yet-launched cases' eventual outcomes.

---

## 8. Feasibility — what a re-made "NewProd" can legitimately be

### Tier 1 — 1992 instrument: an **unvalidatable reconstruction** (buildable, with the label)
**Tier 1 (1992 instrument) is an unvalidatable reconstruction: the item→factor
assignment and standardization constants were never published and no published
case reports item ratings, so the aggregation step cannot be checked against any
published case. Only the factor-score → PS → probability stage is testable
(Ceram, A.C. motor). Label Tier 1 accordingly wherever it is offered.**
What can be built: the **1992 system as a scoring instrument** — the verbatim
30-question questionnaire (rating + confidence), the published 9-factor regression
(1.48 / 0.86 / 1.19 / 0.23 / 0.49 / 0.70 / 0.25 / 0.30 / 0.23 + 0.33), the
score→probability conversion, evaluator workflow (independent rating →
disagreement debrief → re-rating), factor profile and sensitivity outputs. The
one substitution: factor scores must be computed from a **documented
approximation** of the unpublished 30×9 matrix — e.g. unit-weighted means of the
items Cooper's factor descriptions assign to each factor, or weights proportional
to the 1981 loadings mapped onto the 1992 factors. (Note: raw unit-weighted item
means are not even on the factor-score metric — all-5s item responses give
PS ≈ 29 — so the approximation choice materially moves scores and cannot be
validated.) This must be labelled "NewProd-compatible reconstruction," not
"NewProd": the regression and instrument are Cooper's; the item→factor
aggregation is ours. Ceram tests only the downstream stage (factor scores →
PS ≈ 2.5 / 83%), and the Dutch Table 4 tests calibration behaviour of the 1981
model — neither validates the 1992 aggregation step.

### Tier 2 — Exact 1981 model at the factor level (legitimate)
If users supply (or a front-end elicits) the **8 factor scores directly**, the 1981
equation is exact and complete as published — no approximation anywhere: PS, sign
classification, Φ(PS/2.73), plus Bronnenberg's Threshold-Check as an optional veto
layer (with its in-sample caveat displayed) and the Dutch shrinkage line
(pred = 0.59·actual + 0.74) as the standing calibration warning: report PS as a
classification with a probability, not as a calibrated degree of success.

### Tier 3 — Not legitimately claimable
- An "LDA refit of NewProd" — impossible (no Canadian group statistics) and
  pointless (Cooper's LDA was inferior to the published regression).
- "DanProd" — its only difference from NewProd is an unpublished recalibration;
  nothing to recover beyond the name and the 77% Danish validation.
- Any accuracy claim above the evidence: honest figures are 84.1% split-half
  (development data), **73.2% on truly new North American cases**, 84% Dutch (n=19),
  77% Danish (n=26). A re-make should carry the 73% out-of-sample figure as its
  headline expectation.

### Shopping list — items that would close the remaining gaps
1. **Cooper (1985), "Selecting winning new product projects: Using the NewProd
   system," JPIM 2:34–44** — the original system paper; may print more of the
   scoring machinery (factor-score computation, probability table) than the 1992
   update. *(The owner holds a file named `Cooper-Using-NewProd.pdf` — likely this paper;
   it is image-only and was not text-extracted for this lane.)*
2. **Arleth, J.H., *DanProd: A Model of Assessment of New Product Ideas and
   Projects* (Danish Technological Institute)** — the only document that could
   contain DanProd's recalibrated coefficients. Library/DTI-archive route.
3. **Cooper (1979), "The dimensions of industrial new product success and failure,"
   *Journal of Marketing* 43(3):93–103** — the dimensions paper behind the "11
   factors" textbook figure; would settle the 1979→1981 evolution definitively.
4. **Cooper (1979), "Identifying industrial new product success: Project NewProd,"
   *Industrial Marketing Management* 8:124–135**, and **Cooper (1980), *European
   Journal of Marketing* 14:277–292** — earliest model statements; may print
   discriminant results or group statistics absent from the 1981 paper.
5. **The CIIM/NewProd software documentation or manual** (Centre d'Innovation
   Industrielle de Montréal distributed the v1 software the Dutch team used) — the
   only plausible source of the factor-score coefficient matrix itself.
   Realistically archival/interlibrary-loan territory; probability low.
6. Song & Parry (1994) full text, JPIM 11(1):15–30 — to confirm whether any
   coefficient-level comparison with Cooper's model is reported (secondary accounts
   say no).

### Source inventory for this lane (all legally obtained)
Held by the owner, not in this repository: Bronnenberg & van Engelen
1988 (OA, U. Twente repository; PDF + 300-dpi page images of Tables 1/4 and
Figure 2); Cooper 1981, Cooper 1992, Cooper "Using NewProd"; Bloemendal 2010. Web sources: Köksal
1998 review; Buffalo annotated bibliography entry for Parry & Song 1994; Crossref
reference record for Arleth/DanProd; DTU course handbook (DANPROD software).
No pirate hosts used.
