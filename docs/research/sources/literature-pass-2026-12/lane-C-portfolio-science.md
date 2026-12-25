# Lane C — Portfolio Management Science

**Scope:** the scholarly literature *beyond Cooper* underneath PrismOS's portfolio features — bubble charts, Productivity Index (PI) rankings, Strategic Buckets, Fuzzy Pay-Off (FPOM), Monte Carlo, and the scenarios optimizer.
**Sources:** 20 (companion file `lane-C-sources.csv`, same numbering). Grades: **A** = top-tier peer-reviewed journal; **B** = peer-reviewed specialist journal / large-sample survey; **C** = canonical scholarly book. Every entry carries a claim (with numbers where the source gives them) and a "So what for PrismOS" verdict — *validates / improves / warns against* a current app feature.

**Verification note (honesty box):** DOIs were checked against OpenAlex/Crossref/publisher pages during this pass until both APIs rate-limited (HTTP 429) mid-pass; after that, remaining DOIs were verified from publisher/journal pages found via web search. Four entries could not be DOI-verified by the end and are flagged inline and in the CSV ("not verified / not located") rather than guessed: Cooper et al. 2004 (RTM benchmarking II), Perlitz et al. 1999, Borges et al. 2018 (COG-FPOM), Lorie & Savage 1955. The Blau et al. 2000 and Dickinson et al. 2001 DOIs follow the journals' contemporaneous DOI patterns and their bibliographic records (vol/issue/pages verified from the papers themselves); treat them as high-confidence but worth one doi.org click before they go in the repo.

---

## 1. Portfolio selection: scoring vs. optimization vs. efficient frontier

**The literature's consensus shape:** scoring ranks projects; optimization selects *portfolios*. They are different operations, and conflating them is the field's oldest documented error.

- **[1] Archer & Ghasemzadeh (1999)**, *Int. J. Project Management* 17(4):207–216. DOI 10.1016/S0263-7863(98)00032-5. Grade B.
  The field's organizing framework: decompose selection into stages (pre-screen → individual analysis → screening → *optimal portfolio selection* → adjustment), technique chosen per stage. Interdependencies are a portfolio-stage problem, not a scoring input.
  → **Improves PrismOS:** keep PRISM/ECV at project level; make the optimizer a visibly separate portfolio step.

- **[2] Dickinson, Thornton & Graves (2001)**, *IEEE Trans. Eng. Mgmt* 48(4):518–527. DOI 10.1109/17.969428. Grade B.
  Boeing: a **dependency matrix** quantifying revenue interactions between projects feeds a nonlinear integer program (budget, project-count, and minimum-support-per-strategic-objective constraints; value + risk + balance over multiple periods).
  → **Improves/warns:** the canonical demonstration that rank-and-fill cannot represent interactions at all. This is the upgrade path for the scenarios optimizer — dependency matrix in, constrained selection out.

- **[3] Blau, Pekny, Varma & Reklaitis (2000)**, *J. Prod. Innov. Mgmt* 17(4):235–245. DOI 10.1111/1540-5885.1740235. Grade B.
  Pharma candidates share resources, platforms, and markets (cannibalization), so **portfolio value ≠ Σ standalone NPVs**; selection, prioritization, and scheduling must be optimized jointly (extended in the BISTAP hierarchical optimizer: genetic algorithm + discrete-event simulation).
  → **Warns:** PrismOS sums project ECVs into a portfolio total assuming independence. For platform-sharing portfolios — the app's home turf — that total is systematically biased.

- **[4] Carazo et al. (2010)**, *Computers & Operations Research* 37(4):630–639. DOI 10.1016/j.cor.2009.06.012. Grade B.
  Multiobjective, constraint-rich portfolio model solved by metaheuristics. The PPSP literature states the two canonical shortcomings of ranking/scoring verbatim: **(i) they assume independence, neglecting synergy and cannibalism; (ii) they cannot enforce constraints beyond a single budget.**
  → **Improves:** a defensible algorithmic target for the scenarios optimizer, and a citable statement of why rank-by-PI is a heuristic.

- **[5] Sommer & Loch (2004)**, *Management Science* 50(10):1334–1347. DOI 10.1287/mnsc.1040.0274. Grade A.
  Under **unforeseeable uncertainty** + high complexity (rugged-landscape simulation), upfront optimization loses value; the right move is selectionism (parallel bets) or trial-and-error learning, depending on trial cost and whether trials can run in a realistic environment.
  → **Warns:** a single "optimal portfolio" output is least trustworthy exactly in the high-uncertainty regime PrismOS markets itself for. Offer parallel-bet portfolios and regime caveats.

- **[6] Cooper, Edgett & Kleinschmidt (1999)**, *JPIM* 16(4):333–351. DOI 10.1111/1540-5885.1640333. Grade A− (n = 205 U.S. firms).
  Financial methods are the most popular and dominate decisions — and yield **poorer** portfolios. Benchmark firms de-emphasize financial methods, use strategic approaches + scoring, and **combine multiple methods**.
  → **Validates** PrismOS's method pluralism; warns against letting ECV/PI visually dominate because they are the only hard numbers on screen.

- **[7] Cooper, Edgett & Kleinschmidt (2001)**, *R&D Management* 31(4):361–380. DOI 10.1111/1467-9310.00225. Grade A−.
  Usage base rates: financial methods **77.3%** of businesses (dominant for 40.4%); scoring models **64.8%** (dominant 26.6%); bubble diagrams **40.6%** — but dominant for only **8.3%**.
  → **Validates** the bubble chart *as a view*. In practice nobody runs a portfolio off the map; PrismOS shouldn't imply otherwise.

**Efficient-frontier note:** the NPD literature largely abandoned literal Markowitz frontiers for R&D (project returns have no estimable covariance structure — see Perlitz [15] on non-traded underlyings). What survives is Pareto-frontier *thinking* in multiobjective models like Carazo [4]: show trade-off sets, not one optimum. PrismOS's optimizer should present a small Pareto set of portfolios (value vs. risk vs. bucket balance), not a single winner.

---

## 2. Strategic buckets: evidence for and against

**Headline: there is no causal test of strategic buckets. The evidence stack is (a) correlational benchmarking, (b) two Management Science theory papers that justify buckets on mechanism grounds Cooper never used, and (c) one experiments paper showing buckets distort the very decisions they're meant to guide.**

- **[12] Cooper, Edgett & Kleinschmidt (2004)**, *Research-Technology Management* 47(3):50–59 (Part II; APQC, n = 105). Grade B+. DOI 10.1080/08956308.2004.11671630. *(Corrected 2026-12-15, report 32: the bucket figures are Part II content; the pass gave Part I's issue.)*
  Buckets are a weak practice overall — only **26.9%** of businesses do them well — but discriminate performance: **41.4% of Best Performers vs. 15.4% of Worst Performers** use them. Self-reported, correlational.
  → **Validates, with the caveat printed on the tin:** "associated with best performers," not "proven to cause performance." PrismOS copy should say exactly that.

- **[8] Chao & Kavadias (2008)**, *Management Science* 54(5):907–921. DOI 10.1287/mnsc.1070.0828. Grade A.
  Normative model: **environmental complexity pushes the optimal split toward radical; environmental instability pushes it toward incremental** — opposite signs. Time commitment bounds the feasible balance.
  → **Improves:** bucket targets in PrismOS are bare user percentages today. Two assessable inputs (complexity, instability) could drive a *recommended* split with a published model behind it.

- **[9] Hutchison-Krupat & Kavadias (2015)**, *Management Science* 61(2):391–412. DOI 10.1287/mnsc.2013.1861. Grade A.
  Buckets as an **information mechanism**: with a penalty for failure, project managers sort initiatives truthfully into senior management's categories, and buckets can achieve **first-best** allocation. No process is universally best — bottom-up wins for challenging initiatives, top-down for standard ones.
  → **Validates + reframes:** buckets aren't just earmarking; they're a categorization protocol. PrismOS should treat bucket *assignment* (by project teams) and bucket *budgets* (by leadership) as separate owned steps.

- **[10] Fügener, Schiffels & Thonemann (2025)**, *M&SOM* 27(4):1242–1257. DOI 10.1287/msom.2020.0373. Grade A (lab experiments).
  Even when rational allocation means concentrating everything on one type, decision makers **spread roughly evenly across buckets and across types within buckets** (naïve 1/N diversification), robust across processes, project definitions, and subject pools. Bucket *specification* (count, thresholds) changes real choices.
  → **Warns:** the bucket UI is not neutral. If PrismOS displays bucket targets, it should detect and flag even-split defaults masquerading as strategy.

- **[11] Klingebiel & Rammer (2014)**, *Strategic Management Journal* 35(2):246–268. DOI 10.1002/smj.2107. Grade A (Mannheim Innovation Panel).
  **Breadth beats intensity:** funding a broader range of projects raises new-product sales more than funding fewer projects more deeply — *provided* the firm is selective later; the breadth premium is largest for novel-product portfolios.
  → **Improves:** the empirical counterweight to PI concentration (see §5). The evidence-backed portfolio shape is *broad early, ruthless late* — which is precisely Stage-Gate + buckets, and precisely what a naive top-PI optimizer would undo.

---

## 3. Real options valuation for R&D — canonical treatments and the misuse critiques

- **[13] Dixit & Pindyck (1994)**, *Investment Under Uncertainty*, Princeton UP (ISBN 978-0-691-03410-4; no DOI). Grade C (canonical).
  Irreversibility + uncertainty + timing discretion ⇒ the investment opportunity is an option; NPV > 0 is the wrong trigger because it prices the option to wait at zero.
  → **Validates the concept, defines its preconditions.** PrismOS's FPOM shows an "option value" with no irreversibility/timing structure; cite Dixit–Pindyck on the methodology page and gate the number on its conditions.

- **[14] Huchzermeier & Loch (2001)**, *Management Science* 47(1):85–101. DOI 10.1287/mnsc.47.1.85.10661. Grade A.
  Adds the **corrective-action option** to abandonment — and then breaks the textbook intuition: across five R&D uncertainty types (market payoff, budget, performance, market requirements, schedule), **more variability can *reduce* the value of flexibility** when uncertainty resolves only after decisions are locked, because contingencies smear and the flexibility is less likely ever to be exercised.
  → **Warns, hard:** any PrismOS heuristic of the form "uncertainty ↑ ⇒ option value ↑ ⇒ favour the radical project" is contradicted by the field's own canonical R&D paper. What matters is *when uncertainty resolves relative to the next gate*.

- **[15] Perlitz, Peske & Schrank (1999)**, *R&D Management* 29(3):255–270. Grade B. DOI not verified this pass.
  The early systematic critique: option pricing assumes traded underlyings in near-perfect markets; R&D has neither — no replicating portfolio, no observable volatility, discontinuities everywhere. Their Geske compound-option demonstration comes with the warning that applicability problems *grow* in R&D.
  → **Warns:** "volatility" of an NPD project is an invented input. Any ROV in PrismOS is a structured estimate, not a market-consistent valuation — label it so.

- **[16] Adner & Levinthal (2004)**, *Academy of Management Review* 29(1):74–85. DOI 10.5465/amr.2004.12079315. Grade A.
  **"A sequential stream of investment in and of itself does not constitute a real option."** Options logic needs an ex-ante-specifiable choice set and structured abandonment; when exploration itself creates the future choice set, abandonment discipline dissolves and "real options" becomes generic path dependence.
  → **Warns:** gate continuation ≠ option exercise. Reserve option language in PrismOS for projects with pre-specified follow-on choices and real kill discipline.

---

## 4. Fuzzy pay-off method — original sources and critiques

- **[17] Collan, Fullér & Mezei (2009)**, *J. Applied Mathematics and Decision Sciences*, Article 238196. DOI 10.1155/2009/238196. Grade B.
  The original: 3–4 expert cash-flow scenarios → triangular/trapezoidal fuzzy NPV; **ROV = possibilistic mean of the positive side × [A(Pos) / (A(Pos)+A(Neg))]** — the "success factor." Probability-free by design (possibility theory); the fuzzy analogue of Datar–Mathews.
  → **Validates the implementation target** — this is the formula to implement and cite verbatim. Corollary: FPOM output is *possibilistic*; displaying it next to Monte Carlo percentiles as if commensurable is a category error the UI should prevent.

- **[18] Borges et al. (2018)**, COG-FPOM (working paper 2017). Grade B−. DOI not located this pass.
  **Documented defect:** the original FPOM can return a **negative real option value** — impossible for an option — because the possibilistic mean weights the distribution's extremes asymmetrically. Centre-of-gravity defuzzification (CoG-FPOM) removes the pathology. Metzger & Schinas (2019) find the two variants rank similarly *provided they are never mixed in one comparison*.
  → **Warns/fixes a live bug class:** the Cooper-registry pass already flagged an app anomaly (ROV identical to possibilistic mean). Test PrismOS's FPOM with left-heavy fuzzy NPVs; either adopt CoG-FPOM or clamp-and-flag negatives — and never mix variants within one portfolio view. *(Corrected 2026-12-15, report 32: as implemented, PrismOS's FPOM cannot return a negative ROV for ordered inputs; ROV equals the possibilistic mean when every outcome is positive. The 2009 defect stands as literature only.)*

---

## 5. PI / bang-for-buck ranking — evidence and failure modes

- **[19] Lorie & Savage (1955)**, "Three problems in rationing capital," *Journal of Business* 28(4):229–239. Grade A− (canonical). DOI not verified this pass.
  The founding result: capital rationing is a **knapsack problem**. PI ranking (NPV per dollar) is optimal *only* for divisible projects under a single constraint. With indivisible projects, the top-PI pick can strand budget that two lower-PI projects would have converted into more total NPV. (Weingartner 1963 supplied the integer-programming solution.)
  → **Warns, precisely:** PrismOS's PI = ECV / resources-remaining is the Lorie–Savage ratio applied to **indivisible** projects under **multiple** resource constraints — both optimality conditions fail. PI is a screening heuristic; the optimizer is the selection mechanism. The app should say so wherever PI is sorted on.

- **[20] Loch, Solt & Bailey (2008)**, *JPIM* 25(2):294–304. DOI 10.1111/j.1540-5885.2007.00281.x. Grade B+.
  Uncertainty taxonomy (variation / foreseen / **unforeseeable** / chaos) with a diagnostic: probabilistic machinery — Monte Carlo, option pricing, ECV/PI ranking — is valid only in the first two regimes. Under unforeseeable uncertainty the distribution doesn't exist yet, so simulated percentiles are false precision.
  → **Improves:** a principled feature gate. PrismOS could route diagnosed unforeseeable-uncertainty projects to learning/selectionism displays (parallel trials, learning milestones) instead of P10/P50/P90 outputs — and this is the citation that justifies the gate.

**PI failure-mode summary for the builder:** (1) indivisibility stranding (Lorie–Savage); (2) independence assumption — PI is computed per project, synergies/cannibalization invisible (Blau [3], Carazo [4]); (3) single-resource fiction — PI denominates in money while the binding constraint is often people/time (Archer & Ghasemzadeh's portfolio stage [1]); (4) ratio blindness to scale — a tiny project with PI 5.24 outranks a portfolio-anchoring project with PI 3 (the live app's own Top-5-by-PI list shows this pattern); (5) regime error — PI ranks confidently in uncertainty regimes where ranking itself is invalid (Loch et al. [20], Sommer & Loch [5]).

---

## Synthesis — what Lane C changes for PrismOS

| App feature | Verdict from the literature |
|---|---|
| Bubble chart | **Validated as a view, not a method** — 40.6% usage, 8.3% dominance [7]; benchmark firms pair maps with scoring + strategic methods [6] |
| PI rankings | **Heuristic, provably non-optimal in the app's own conditions** [19]; blind to interdependence [3][4] and scale; keep as screening, demote as selection |
| Strategic Buckets | **Practice validated, causality unproven** [12]; mechanism justified on information grounds [9]; splits could be model-recommended [8]; UI itself biases users to even splits [10] |
| FPOM | **Formula confirmed** [17]; **known negative-value defect + fix exists** [18]; output is possibilistic, not probabilistic |
| Monte Carlo | Valid only in variation/foreseen-uncertainty regimes [20]; under unforeseeable uncertainty it manufactures precision [5][20] |
| Scenarios optimizer | Right instinct, wrong current form: target is constrained multiobjective selection with a dependency matrix and a Pareto set of answers [2][4], not rank-and-fill |
| Real Options page | Cite Dixit–Pindyck [13] + Perlitz [15]; **remove any "more uncertainty = more option value" implication** — refuted for most R&D uncertainty types by Huchzermeier & Loch [14]; gate option language per Adner & Levinthal [16] |
| Portfolio totals (Σ ECV) | **Systematically wrong under platform sharing/cannibalization** [3] — needs an interdependency adjustment or an explicit independence disclaimer |

**The one-sentence version:** Cooper gave PrismOS its methods; the wider literature says the methods are a *portfolio of heuristics with known failure modes*, and the app's job is to surface each failure mode at the moment the user is about to hit it.
