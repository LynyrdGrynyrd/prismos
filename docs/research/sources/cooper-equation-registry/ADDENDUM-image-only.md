# ADDENDUM — image-only / partial-extraction pass (vision read)

Pass date: 2026-12-14. Closes RESIDUE.md §C's coverage gap. Method: every page of the
5 documents below was rendered with `pdftoppm` at 150 dpi into
`equation-registry/page-images/{5thgen,airev,winning,strategy,agile}/` and read by
vision, page by page (no OCR as primary). Pages with small type that carried numbers
were re-rendered at 250 dpi and re-read (5th-Gen PDF p.7; AI chapter PDF pp.13, 18,
26, 27; Winning PDF p.7). The parent agent personally re-verified the load-bearing
finds on the page images: AI chapter pp.26–27 (SPARK weights, Window regression),
5th-Gen pp.6–7 (Cost/Benefit, Figure 4), Winning pp.7–8 (Gate 3 box, bubble diagram).
No GitHub repo was edited; nothing was re-downloaded. Equations/facts/table values
only — no long verbatim prose.

## Completeness statement

| # | Document (file) | Pages read / total |
|---|---|---|
| 1 | 5th Generation Stage-Gate, IEEE EMR (`agile-stage-gate/5th_Gen_Stage-Gate_in_Engineering_Mgmt_Review_-_Cooper.pdf`; identical md5 copy in `artificial-intelligence-in-npd/` read once) | **14 / 14** |
| 2 | AI Revolution book chapter (`artificial-intelligence-in-npd/AIRevolutionNPDBookChapterLeveragingAIBuisnessInnovation_2026.pdf`) | **34 / 34** |
| 3 | Winning With New Products: Doing It Right (`best-practices-in-npd/7-Winning-With-New-Products-Doing-It-Right.pdf`) | **8 / 8** |
| 4 | Innovation & Technology Strategy — Three Elements (`product-innovation-strategy/2-Innovation-&-Technology-Strategy-Three-Elements-in-Place.pdf`) | **5 / 5** |
| 5 | How Agile Works (`agile-stage-gate/15-How_Agile_Works.pdf`) | **13 / 13** |
| | **Total** | **74 / 74** |

**Registry outcome: 5 genuinely new concepts appended as REGISTRY rows 52–56**
(CSV + REGISTRY.md §52–56): adoption-window regression; sample Gate 3 scorecard
(2000); forced ranking / Strategic Buckets / resource cut-line; Cost/Benefit ratio
(small projects); risk-reward bubble diagram. Everything else found is either
already-registered, a scale/threshold variant of a registered concept (flagged
below), a process structure with no calculation (recorded here, not registered), or
descriptive statistics (recorded here, not registered). **No new probability-of-
success formula, no PRISM algorithm/weights, and no Pf/Pv calculation appears in any
of the five documents** — RESIDUE §A1–A4 stand unchanged.

---

## 1. The 5-th Generation Stage-Gate Idea-to-Launch Process (IEEE EMR 50(4), Dec 2022, journal pp.43–55; DOI 10.1109/EMR.2022.3222937)

PDF p.1 = journal cover; PDF pp.2–14 = journal pp.43–55. **No displayed equations.**
Only symbols defined: PI, NPV, PD(s), FTE.

### Calculation methods found

1. **Productivity Index — ALREADY-REGISTERED (row 26, PI NPV form).** PDF p.6 /
   jnl p.47: profit per additional day (or dollar) spent. Figure 4 (PDF p.7 /
   jnl p.48) header: `Productivity Index = NPV/PDs`; footnote: PI = NPV/PD, PD =
   person-days of technical work needed to finish ("cost going forward"). NPV is
   never defined/computed here. The day-or-dollar wording matches row 26; no conflict.
2. **Expected-value reasoning for parallel processing — ALREADY-REGISTERED (row 1,
   EV general), mention only.** PDF p.5 / jnl p.46: weigh opportunity cost of delay
   against cost × probability of being wrong when overlapping tasks/stages. No
   formula, no ECV/R/P/C symbols anywhere in the paper.
3. **Cost/Benefit ratio — NEW → registry row 55.** PDF p.6 / jnl p.47: named as the
   simpler ranking metric for smaller projects (modifications, extensions, cost
   reductions). No formula, values, or direction convention beyond the printed
   orientation Cost/Benefit (inverse of a return/cost ratio). Not in the registry
   before (distinct from Risk-Return Ratio, rows 24–25).
4. **Forced ranking within Strategic Buckets + resource cut-line — NEW → registry
   row 54** (row 26's notes already mentioned ranking by PI until resources run out;
   the bucket/cut-line procedure itself was not registered). PDF pp.5–7 / jnl
   pp.46–48: at a quarterly portfolio review, rank-order projects best→worst
   **within buckets of similar projects** (Strategic Buckets), allocate required
   resources (person-days or funds) down the list until they run out, draw the
   line; below-line projects are killed/held and their resources reallocated above
   the line. Ranking criterion: PI primarily, **Scorecard Score** (from most recent
   gate meeting) in combination — combination weights/rule **not stated**, and
   Figure 4's order is not strictly PI-descending (Toddler-BR, PI 199, ranks 7th
   below Cup-Hold, PI 186, rank 6th), so judgement enters.
5. **Scorecard Score scale — VARIANT of registered scorecards (flagged, folded into
   row 54).** Figure 4 reports Scorecard Score **/100 as %** (70.0%–88.1%). The
   registry's Stage-Gate-TD scorecard (row 33) is 0–10 per criterion; PRISM/SPARK
   totals are also /100. This paper gives no criteria, weights, computation, or
   conversion. Do not assume a documented ×10 equivalence; record both scales.
6. **Gate resource-commitment rule ("gates with teeth" / no "hollow Go") — NEW
   decision rule, recorded here, not registered** (no calculation). PDF p.5 /
   jnl p.46: a Go is valid only if people/funds are actually committed; Go without
   resources is prohibited; if resources are unavailable now or in the immediate
   future, no Go.

### Figure 4 worked example (PDF p.7 / jnl p.48, verified at 250 dpi)

Seven major projects; available resources 9 FTEs; required ≈21 FTEs (table total
21.2). FTE = full-time-equivalent person.

| Project | Current (FTEs) | Scorecard /100 | PI = NPV/PDs | Req'd (FTEs) | Forced rank | After ranking | Cumulative |
|---|---|---|---|---|---|---|---|
| Ambo | 0.5 | 88.1% | 340 | 3 | 1 | 3 | 3 |
| Mama | 0.5 | 85.2% | 318 | 3 | 2 | 3 | 6 |
| Thermo | 1 | 86.0% | 300 | 3 | 3 | 3 | **8** |
| Primo | 0.2 | 72.2% | 211 | 3 | 4 | 0 | **26** "Limit hit" |
| Dental-A | 5.2 | 70.0% | 190 | 5.2 | 5 | 0 | 26 |
| Cup-Hold | 1.4 | 72.4% | 186 | 2 | 6 | 0 | 26 |
| Toddler-BR | 0.2 | 74.5% | 199 | 2 | 7 | 0 | 26 |
| Average | — | 78.3% | 249 | — | — | — | — |
| Total | 9.0 | — | — | 21.2 | — | 9.0 | — |

**Printed inconsistencies (digits certain; arithmetic is the paper's):** Cumulative
reads 3, 6, **8** for the top three (3+3+3 = 9, matching the 9-FTE limit), then
**26** for every below-line row (required total is 21.2, not 26). Averages check
(78.3%, 249). Footnote says required "totals 21 FTEs" vs table 21.2. Store 8 and 26
as printed with an anomaly flag; do not silently correct. Below-line: 4 of 7 on hold.

### Process structures (no calculation; recorded, not registered)

- **Scaled variants, routing decided at Gate 1** (cover; Figure 5, PDF p.7 / jnl
  p.48): **Full** (major): Idea/Gate 1 → Stage 1 Scoping/Gate 2 → Stage 2 Business
  Case/Gate 3 → Stage 3 Development/Gate 4 → Stage 4 Testing/Gate 5 → Stage 5
  Launch → PLR. **Lite** (moderate risk): 3 stages/3 gates (Stage 1&2 Scope &
  Business Case/Gate 3; Stage 3&4 Development & Testing/Gate 5; Stage 5 Launch).
  **XPress** (minor/near-zero-risk): 2 stages (Stage 1&2/Gate 3 Decision to
  Execute; Stage 3,4&5 Execute).
- **Stage-Gate-TD structure** (PDF p.8 / jnl p.49; Figure 6, p.9 / jnl p.50): for
  fundamental science / technology-platform projects, 3 stages / 4 gates (Gate 1 →
  Stage 1 Project Scoping → Gate 2 → Stage 2 Technical Assessment → Gate 3 →
  Stage 3 Detailed Investigation → Gate 4 Applications Path Gate), feeding the
  standard process at Gate 2 (sometimes Gate 1 or 3). The registered TD 0–10
  scorecard (row 33) does **not** appear in this paper.

### Descriptive statistics (not calculation methods; not registered)

- Danfoss VSM: major-project cycle time 3.5 yr → 1.5 yr over a 3-year exercise,
  "more than 50%" acceleration (PDF p.3 / jnl p.44).
- Figure 2 parallel processing: series 18.8 months; overlapping tasks 15.7 months
  (text: −3 months / 16.5%); overlapping stages too 13.8 months (text: −5 months /
  27.6%; figure label 27%; note 5/18.8 = 26.6% — 27.6% is the paper's figure)
  (PDF p.4 / jnl p.45).
- Covid vaccine (US GAO 2020, Figure 3): traditional 10–15 yr → <1 yr; restated
  p.12 as "factor of 10", with a suggested 50% time-to-market reduction goal.
- Product definition: may be <50% defined when Development begins (PDF p.8 / jnl
  p.49); Figure 8 puts "Product Definition 40–70%" as a Stage 2 deliverable
  (PDF p.10 / jnl p.51). Descriptive norms, not cut-offs.
- Agile hybrid parameters: sprints in Stages 0–4 (not Stage 5); software sprints
  typically 2 weeks, manufacturers usually 3–4 weeks or longer; Honeywell 8-week
  hardware vs 2-week software; stand-ups daily (software) vs 2–3×/week
  (manufacturers); team 100% dedicated/co-located (software) vs focused team, core
  members 60–75% of time (physical products) (PDF pp.9–12 / jnl pp.50–53).
- Median interval between customer demos 17–24 weeks (Sandmeier et al. 2010);
  Armstrong ACOUSTIBuilt 6 iterations (PDF p.8 / jnl p.49).
- LEGO Education: Story Teller launched 12 months after Agile adoption (2015–16)
  (PDF p.11 / jnl p.52).
- Figure 9, Value of Agile (1–5 scale as printed, 0 = Hardly Any Value, 5 = Very
  Large Value; three large-sample studies): flexibility to react 4.24; morale 3.80;
  customer satisfaction 3.79; commitment 3.79; productivity 3.60; schedule
  adherence 3.50; reduced project risk 3.40; product quality 3.17; shorter time to
  market 3.11 (PDF p.11 / jnl p.52). Survey means, no formula.
- 62% of manufacturers doing <25% of projects with Agile-Stage-Gate (Invention
  Center 2018) (PDF p.12 / jnl p.53).

**Explicit negatives:** no ECV in any form; no Ps/Pc/Pv/Pd/Pt/Pf; no probability
tables or Delphi; no PRISM/SPARK/VBS/NewProd/CORE; no NPVI; no Risk-Return Ratio;
no RM-Factor; no Monte Carlo; no NPV = R − C; no scoring rubric with
criteria/weights. **No conflicting equation** (the /100 scorecard scale is a variant,
item 5 above).

---

## 2. The AI Revolution in New Product Development (book chapter 5, *Leveraging AI for Business Innovation*, World Scientific, © 2025 proof, printed pp.1–34 = PDF pp.1–34; DOI printed as placeholder `10.1142/xxxxxxxxxxxxx_0005`)

**Headline: no PRISM, ECV, probability-of-success, Ps/Pc/Pt/Pv/Pd, or
score→probability mapping anywhere in the chapter.** It does not disclose PRISM
weights, total, Impact formula, or AI/managerial Ps weighting — RESIDUE §A3–A4 stand.

### Calculation methods found

1. **SPARK — ALREADY-REGISTERED (row 30), weights identical, threshold variant.**
   PDF/printed pp.25–26, Figure 11: seven criteria, each gatekeeper rates 0–10
   (10 = strongly agree, 0 = strongly disagree), ratings added in weighted fashion
   to a Project Score out of 100, gatekeepers' scores averaged ("average" evaluator
   close to optimal). Weights: Strategic Alignment 2.0; Business Impact 2.0;
   Technological Feasibility 1.5; Data Availability and Quality 1.5; Resource
   Requirements and Costs 1.0; Ease of Implementation 1.0; Ethical Issues, Risks,
   Regulatory Compliance 1.0 (sum 10.0 — exactly row 30's weights; two criterion
   names differ trivially from row 30's source paper). **Threshold variant:** this
   chapter says **60–65 typically adequate to proceed; 80+ exceptional** (p.25),
   where row 30's source says 65+ = positive project. Compatible but not identical;
   record both. No automatic kill threshold below 60; low Strategic Alignment
   flagged as potential termination, no numeric cut-off. No probability is
   calculated from SPARK. NPV mentioned by name only (no formula) —
   ALREADY-REGISTERED concept family.
2. **Adoption-window exponential regression — NEW → registry row 52.** Figure 12,
   p.27, as printed: `Window = 530313 e^(−0.005 × Year)`, `R² = 99.49%` ("highly
   predictive"). Window = adoption-window duration in years; Year = start year of
   the industrial revolution. No SE, n, CI, fitting method, or data table printed.
   Printed values: 1st (steam/mechanization, 1765) 85 yr; 2nd (electrification,
   1870) 44 yr; 3rd (Information Age) 28 yr; 4th (AI/biotech/robotics) 22 yr
   predicted. This is the chapter's only explicit mathematical equation. It is a
   technology-adoption forecast, not a project-valuation formula.
3. **AI adoption-curve construction — NEW descriptive forecast, not registered**
   (no equation printed). Pp.27–28, Figure 13: Rogers diffusion curve + predicted
   22-year window + observed data; years 2017–2039; inflection ~early/spring 2022;
   adoption 13% early 2023, 23% early 2024; peak ~2028. Rogers segments: Innovators
   2.5%, Early Adopters 13.5%, Early Majority 34%, Late Majority 34%, Laggards
   **16% in Figure 12 but 15% in Figure 13** (Figure 13 shares sum to 99.0%) —
   internal inconsistency, not a registry conflict. Figure 13's caption cites
   "Figure 16" where Figure 12 is meant.
4. **Seven AI-failure reasons, frequency/impact ratings — NEW descriptive rating,
   not registered.** Figure 6, p.18: Perplexity AI scored seven reasons 0–10 on
   Frequency of Occurrence and Impact (literature-search based). Ranked: 1 poor
   data quality; 2 failure to understand users' needs (tied 3 lack of
   change-management); 4 unrealistic expectations; 5 talent shortages; 6 AI
   solution did not work; 7 technical-only AI Ops team. Exact coordinates are not
   printed (axis-read estimates only, ~5–8 frequency / ~7–10 impact) — do not
   register as exact data. No aggregation/weighting/threshold/probability conversion.
5. **RAPID process — NEW process structure, not registered** (no calculation beyond
   SPARK). Pp.22–25: Roadmap for AI Procurement, Implementation, and Deployment;
   4 stages (Front-End Homework/Business Case; Acquisition & Alpha Testing;
   Pilots; Scale to Production), 4 numbered gates (Gate 1 Executive Commitment;
   Gate 2 Acquire/Develop — SPARK used here; Gate 3 Pilots; Gate 4 Implement at
   Scale) + Post Project Review. Example roadmap axis 0–30 months.

### Descriptive statistics (not calculation methods; not registered)

- Figure 2 (p.13), AI adoption by application (% businesses, currently using /
  intend to adopt): Idea Generation 2/39; Market Analysis 16/52; Competitive
  Analysis 9/48; Business Case 5/32; Go/No-go Decisions 0/9; Product Design 5/36;
  Prototyping 5/18; Lab Automation 2/20; Simulation/digital twins 7/32; Product
  Testing 2/25; Project Management 0/18; Portfolio Management 0/25; NLP (printed
  "NPL") 11/50; average across 13 applications 5/31. Text: front-end current
  <10%, intend average 36% (5.6-fold); Development/Testing current 4.2%, intend
  25% (6.2-fold).
- Figure 3 (p.14), performance improvement from AI: better decision-making 42%;
  speed/time-to-market 36%; fewer mistakes 35%; more agile 29%; productivity 29%.
  **Internal inconsistency:** figure average 35% vs text 34% (components average
  34.2%).
- Figure 4 (p.15), readiness: "importance" defined as 0–1 correlation with extensive
  AI use; correlations / % "Ready": seen performance improvements 0.72 / 5%;
  agreed to adopt 0.63 / 35%; managers hand over decision reins 0.55 / 0%;
  executive sponsor capability 0.42 / 32%; leaders wait up to a year 0.28 / 52%.
  No readiness-score formula.
- Figure 5 (p.17), perceived risks (% businesses): inaccuracy/trust 56.0 (non-
  adopters 43); cybersecurity 53.0; IP infringement 46.0; regulatory 45.0;
  explainability 39.0; privacy 39.00 (non-adopters 57); workforce displacement 34.00.
- Table 1 (pp.20–21): qualitative AI-failure mitigation table, no numbers.
- Prose claims: early adopters ≥50% development-time reduction; AI-for-NPD adoption
  23% globally by early 2024 (Germany 31%, US 18%); drug success rate 15% → 50%
  with AI (descriptive claim, **not** a Ps/Pc/Pt formula); AI-project failure rate
  up to 80%; 47% of firms developing/heavily customizing AI software; etc.
- References pp.28–34: no quantitative models.

**No CONFLICTING item vs the registry.** Internal inconsistencies listed above
(Figure 3 average, Laggards 16/15, Figure 16 citation, SPARK criterion-3 "Figure 2"
cross-reference, Table 1 "Section 5.0" cross-reference).

---

## 3. Winning With New Products: Doing It Right (Ivey Business Journal, July–Aug 2000, printed pp.54–60; PDF p.1 = cover, PDF pp.2–8 = pp.54–60)

**No formal equation** — no EV/ECV/Ps/Pc/Pv/Pd/Pt, probability lookup, Delphi, PI,
NPVI, SPARK, VBS, CORE, NewProd, Agile ECV, or RM-Factor.

### Calculation / scoring methods found

1. **Sample Gate 3 Go/Kill & prioritization scoring model — NEW → registry row 53.**
   PDF p.7 / printed p.59, boxed table (verified at 250 dpi). Six factors, 19
   scored items: (1) Strategic — aligns with strategy; strategic importance.
   (2) Product & competitive advantage — unique benefits; meets needs better than
   competitors; value for money. (3) Market attractiveness — market size; growth
   rate; competitive situation. (4) Leverages core competencies — marketing/
   distribution/selling; technological expertise/resources; operations
   capabilities/facilities. (5) Technical feasibility — technical gap (small);
   complexity (low); uncertainty of outcome (low). (6) Risk vs. return — expected
   profitability (NPV); percent return (IRR % or ROI %); payback period (years);
   certainty of estimates; low cost/fast (low risk). **Aggregation as printed:**
   each question scored at the gate meeting on e.g. **1–5 or 0–10** point scales;
   item scores **added** to yield six Factor Scores; Factor Scores **added,
   weighted or unweighted**, to yield the Project Score; Project Score **must pass
   a minimum hurdle** for a Pass and is used to **rank projects**. Not specified:
   item/factor weights, normalization, hurdle value, or NPV/IRR/ROI/payback
   formulas. Distinct from the registered Stage-Gate-TD scorecard (row 33,
   technology-development projects, combination rule unstated — RESIDUE §A9): this
   is the generic Gate 3 scorecard and it *does* state an aggregation rule.
2. **Leverage / core-competency checklist — part of row 53, no separate formula.**
   PDF p.5 / printed p.57: five leverage ingredients (marketing, distribution,
   selling, technology, operations) as checklist items in a scoring/rating model;
   low leverage score needs other compelling reasons; no scale/weights/cut-off. In
   the Gate 3 box the five collapse to three bullets.
3. **Probabilistic financial models named and criticised — ALREADY-REGISTERED in
   substance (row 49, Monte Carlo no spec).** PDF p.8 / printed p.60: @Risk
   (printed "At Risk") and Crystal Ball named; financial models said to typically
   yield erroneous results and inferior portfolios when dominant; scoring models
   recommended. Monte Carlo not named; no distribution/simulation/ECV specification.
4. **Risk-reward portfolio bubble diagram — NEW → registry row 56.** PDF p.8 /
   printed p.60: horizontal axis = project value (e.g. NPV); vertical axis = risk
   of probability [sic — risk/probability]; bubble size = resources committed
   (legend: annual project resources); shading = product line; circles = projects.
   Quadrants as positioned: upper-left **Pearls**, upper-right **Bread and
   Butter**, lower-left **Oysters**, lower-right **White Elephants**. No axis
   scales, quadrant boundary values, coordinates, or probability calculation —
   illustrative placements only. Not a Risk-Return Ratio (rows 24–25).
5. **Other portfolio practices — NEW descriptive, not registered.** P.60: four
   portfolio goals (maximize value; balance; strategic alignment; resource
   balancing); pie charts of spending by project type/market/category; desired
   spending splits mirroring strategy (no percentages); monitor people-resource
   demand vs supply (MS Project/Primavera named). No capacity equation or balance
   target. Related to, but does not specify, `resourcesRemaining` (row 41).
6. **Product-definition checkpoint; generic 5-stage/5-gate model — qualitative,
   not registered.** P.56: no project into Development without a sharp, fact-based,
   signed-off product definition. Pp.58–59: Gates 1–5 (Idea Screen, Second Screen,
   Decision to Develop, Decision to Test, Decision to Launch) → Stages 1–5
   (Scoping, Business Case, Development, Testing & Validation, Launch) →
   Post-Launch Review; outputs Go/Kill/Hold/Recycle. Already-registered process
   family; the ECV gate formulas are not presented here.

### Descriptive statistics (not calculation methods; not registered)

Product life cycles "shrunk by 400 percent" over 50 years (as printed, German
study); new products ~50% of US company sales, 40% of profits (p.54). 46% of
resources to ventures that fail/never reach market; 1 in 4 development projects
succeeds commercially; one-third of launches fail; differentiated products 5×
success rate, >4× market share, 4× profitability (p.55). Up-front homework 7% of
funding, 16% of person-days; high-quality marketing >2× success rate, 70% higher
share; winners >2× person-days/dollars on launch (p.56). 68% of US developers use
some stage-gate process (PDMA/Griffin 1997); cycle times ~30% shorter (p.58).

**No CONFLICTING equation or numerical model.**

---

## 4. Product Innovation and Technology Strategy (RTM 43(1), Jan–Feb 2000, printed pp.38–41; PDF p.1 = cover, PDF pp.2–5 = pp.38–41)

**Plainly: the Cooper article contains no equations, formulas, probability models,
scoring tables, variable definitions, calculation methods, weights, thresholds, or
quantitative portfolio models, and no numeric tables.** The only figure is a
qualitative three-box process diagram (printed p.39). Nothing here is
already-registered, and nothing conflicts; all items below are new descriptive/
qualitative material, none registrable.

- Benchmarking study of 160 businesses; three cornerstones (process, resources,
  strategy); ~10–12 major project-level success factors (not enumerated as a scored
  model); PDMA study: nearly 60% of firms use some Stage-Gate process (p.38).
- Three portfolio goals (maximize value, right balance, spending mirrors strategic
  priorities) — none defined mathematically; five PITS elements; **deployment** =
  spending allocations/"splits" across arenas (R&D funds/people, possibly marketing/
  capital) with **no ratio, percentage, denominator, or formula**; strategic
  buckets = spending splits by project type, no percentages (pp.39–40).
- Figure (p.39): gates check **Must Meet Criteria**, score **Should Meet criteria**,
  Go/Kill, prioritize/allocate — no criteria list, scale, weights, aggregation, or
  threshold. Underspecified; not identifiable with row 33 and not conflicting.
- Illustrative goal only: by 2005, 30% of **profits** from new products (p.40) —
  not % of sales, no accounting definition. No R&D-intensity or spending ratio
  anywhere; no NPVI, PI, EV/ECV, or probability material.
- Content: three cornerstones, doing projects right vs right projects, PITS,
  arenas/attack plan/strategic buckets, references (pp.38–41 top-left).
- **Non-Cooper material:** PDF p.5 / printed p.41 below Cooper's references begins
  D. Bruce Merrifield's separate article. Its BCG learning-curve claim (each volume
  doubling → ≥20% production-cost reduction) and other figures are **not Cooper**
  and must not be registered as such.
- Bibliographic oddity: cover citation gives pp.28–44; the reproduced article is
  printed pp.38–41.

---

## 5. How Agile Development Works for Manufacturers, Parts I & II (CIMS Innovation Management Report, Mar/Apr + May/Jun 2019; PDF p.1 = cover, PDF pp.2–7 = Part I printed pp.10–15, PDF pp.8–13 = Part II printed pp.5–10)

**Plainly: no equations or calculation formulas.** No ECV/RM-Factor/P^(1/N)
restatement, no probability model/table, no scoring rubric or weighted score, no
velocity/story-point/burndown/capacity arithmetic, no mathematical variable
definitions. NPV named once (PDF p.6 / printed p.14, early-gate NPV calculations
criticised as unreliable) with no formula — ALREADY-REGISTERED concept (row 50),
not restated. **No conflicts** (cover-sheet page ranges pp.11–16 / 6–11 are each
one higher than the printed folios; Part II reference 2 agrees with the folios).

Descriptive/operational quantities (not calculation methods; not registered):

- Figure 1 (PDF p.3 / printed p.11): value ratings, German study n=228, 0–4 scale
  (0 = Hardly Any Value, 4 = Very Large Value): shorter time to market 2.5;
  schedule adherence 2.5; reduced development cost 1.6; reduced project risk 2.4;
  increased productivity 2.6; increased market-success chances 2.3.
- Evidence base: 17 workshops / 3 years (US 5, Germany 5, UK 2, Denmark 3, Sweden
  2); 6 case studies; 138 manufacturers using Agile-Scrum, 62% doing <25% of
  projects with it (PDF p.4 / printed p.12).
- Iteration parameters: software sprints ~2 weeks, team 100% dedicated, daily
  stand-ups; manufacturers 2–4 weeks in text (Figure 2: 3–4 weeks or longer),
  Honeywell 8-week hardware vs 2-week software, Corning 60–90-day cycles,
  testing iterations 8–12 weeks; stand-ups 2–3×/week; Kanban 4 columns (To Do /
  In Progress / Done / Checked), no WIP limit; Definition of Done qualitative
  (PDF pp.5–6).
- Product definition on entering Development 40–70% complete vs normal 90%; median
  prototype-demo interval 17–24 weeks (PDF p.6 / printed p.14).
- Focused teams: core members 60–75% of time on project; Tetra Pak limit 1–2 other
  projects; no FTE/capacity formula (PDF p.9 / printed p.6). 10 Agile-Stage-Gate
  Principles, qualitative (PDF pp.10–12).
- Adoption chart (PDF p.11 / printed p.8), % of Best Practice firms: self-organizing
  teams 81; iterative cycles 74; technical-decision authority 74; transparent
  process 71; disclose progress to customer 67; proceed without fully defined
  requirements 61; regular feedback 61; direct customer contact 55; regular
  prototypes 45. **"Best Practice" defined as new-product success rate ≥65%**;
  such firms 28% of those studied — a study-population classification, not a gate
  cut-off. Chart denominator not stated (sources: RWTH n=138; Schmidt/Weiss/
  Paetzold n=228).

Content: Part I methodology (Scrum basics, hybrid model, iterations, demos, leaner
gate deliverables); Part II organization/mindset (focused teams, roles, principles).

---

## What this pass changes, and what it does not

- **Added to registry (rows 52–56):** adoption-window regression (explicit
  equation); sample Gate 3 scorecard with stated aggregation + hurdle; forced
  ranking / Strategic Buckets / cut-line procedure; Cost/Benefit ratio for small
  projects (named, undefined); risk-reward bubble diagram encoding/quadrants.
- **Variants recorded, no row change:** SPARK proceed threshold 60–65 / 80+
  exceptional (chapter) vs 65+ positive (row 30 source); generic Scorecard Score
  reported /100 as % (5th-Gen Figure 4) vs TD 0–10 per criterion (row 33).
- **Unchanged:** Pf/Pv still have no published calculation; PRISM score→Ps algorithm
  and combined-Ps weights still undisclosed (the AI chapter, the most likely place,
  contains no PRISM at all); FPOM/Monte Carlo posture unchanged (Winning names
  @Risk/Crystal Ball only to criticise dominant financial models).
- **Anomalies as printed, not corrected:** 5th-Gen Figure 4 cumulative column
  (8, then 26); AI chapter Figure 3 average 35 vs text 34, Laggards 16 vs 15;
  Winning "shrunk by 400 percent"; How Agile Works cover page ranges off by one.
