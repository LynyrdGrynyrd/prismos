# Lane B — Stage-Gate Critiques & Alternatives
## Where the scholarly consensus says Cooper is dated — and where it says keep the gates

Research pass, 2026-12-15. 19 sources (companion file: `lane-B-sources.csv`). Legal/open routes only: publisher pages, university repositories, Crossref records surfaced via search. OpenAlex's API returned HTTP 429 at the start of this lane and was not retried (429 = hard stop for that provider in this pass); every DOI below was instead verified against at least one publisher, university-repository, or journal-index record.

**Grades used:** *peer-reviewed* (journal article) · *practitioner* (HBR, trade book — editorially reviewed at most, not peer-reviewed). Within peer-reviewed, evidence type is stated per source: **empirical** (survey / case / RCT) vs **argument** (theory, history, critical review — labelled opinion-leaning where the paper itself presents no new data).

---

## The short answer

The literature does **not** say "Stage-Gate is dead." It says something more specific and more useful:

1. **Rigid gate discipline measurably harms *novel* projects** — the one strong empirical result aimed directly at Stage-Gate (Sethi & Iqbal). The harm runs through inflexibility → learning failure, and conditional-go does not fix it.
2. **Almost nobody runs textbook Stage-Gate anyway.** Modified regimes are the empirical norm (Ettlie & Elsenbach), and the linear process fits only about half of real innovation projects (Salerno et al.).
3. **Hybrids are the consensus direction, but the performance evidence is thinner and more mixed than Cooper & Sommer claim** — positive case studies in manufacturing (Sommer et al. 2015; Conforto & Amaral), a negative-to-mixed survey result in software (Bianchi et al. 2020).
4. **The deepest critiques are about the *logic*, not the gates**: prediction-and-control (causation) is the wrong decision logic under true uncertainty (Sarasvathy; Lenfle & Loch). The alternatives — discovery-driven planning, effectuation, the scientific approach — mostly *complement* gates rather than replace them.
5. **Lean Startup's popular form has almost no direct evidence; its disciplined core does.** The one RCT in this lane (Camuffo et al.) supports hypothesis-test-and-terminate discipline — which is, ironically, gate discipline done at experiment scale.
6. **Independent best-practice research keeps a formal process — as one of seven dimensions, with strategy ranked above it** (Kahn et al.). That is the empirical rebuttal to "stage-gate is dead": process matters, it just isn't the main event.

---

## 1. Direct critiques of Stage-Gate

### Sethi & Iqbal (2008) — the learning-failure result ⭐ strongest direct evidence
*Journal of Marketing* 72(1), 118–134. DOI 10.1509/jmkg.72.1.118. **Peer-reviewed, empirical** (survey, 120 Stage-Gate projects).
Strictly enforced, objective gate-review criteria → project inflexibility → failure to learn → worse market performance for **novel** products. Turbulent technology environments make it worse. Gate conditionality (the "conditional go" Cooper recommends) did **not** mitigate the effect.
→ **PrismOS:** this is the single most consequential paper for the app. Gate templates must scale with novelty: for high-novelty projects, warn explicitly that must-meet criteria suppress learning; record what was *learned/revised* at a gate, not only pass/fail against criteria fixed at the previous gate.

### Trott, Baxter, Ellwood & van der Duin (2022) — the "is it even fixable?" critique
*Prometheus* 38(2), 207–227. DOI 10.13169/prometheus.38.2.0207. **Peer-reviewed critical review — argument, no new data.**
Chronic stage-gate limitations under VUCA, digitalization, sustainability and open innovation. Under high uncertainty, teams must be able to change the fundamental concept and even the target market mid-project; gate logic resists exactly that. Skeptical that reconfiguring stage-gate building blocks (i.e., Cooper's own Next-Gen/Agile answers) fixes the mismatch.
→ **PrismOS:** allow versioned business cases — concept/market changes mid-project as legitimate revisions, not violations. Carry this critique in the methodology docs next to Cooper's position; it is the best current statement of the anti-Stage-Gate case.

### Lenfle & Loch (2010) — control over flexibility, a historical argument
*California Management Review* 53(1), 32–55. DOI 10.1525/cmr.2010.53.1.32. **Peer-reviewed, historical/conceptual — opinion-leaning.**
The phased, mission-fixed-up-front model is a 1960s DoD "McNamara revolution" import. The foundational breakthrough projects (1940s–50s) succeeded by the opposite method: **parallel trials + selection, and trial-and-error iteration**. Modern PM was relegated to an "order-taker niche" of moderately novel projects with clear missions.
→ **PrismOS:** add a parallel-trials mode: fund 2–3 competing approaches at a gate, select at the next. This is a genuinely different funding object than "one project, one plan," and none of Cooper's templates model it.

## 2. Independent evaluations: what firms actually do, and what best practice actually is

### Ettlie & Elsenbach (2007) — modified regimes are the norm
*Journal of Product Innovation Management* 24(1), 20–33. DOI 10.1111/j.1540-5885.2006.00230.x. **Peer-reviewed, empirical** (automotive NPD survey).
Only about half of firms use a traditional stage-gate; roughly a third use deliberately **modified** regimes (overlapping stages, backtracking, continuous-improvement guidelines), and modified-regime firms show greater innovativeness.
→ **PrismOS:** the canonical 5-stage model should ship as an editable template. Stage overlap, merged/skipped stages, and backtracking are normal configurations, not hacks.

### Salerno et al. (2015) — which process for which project
*Technovation* 35, 59–70. DOI 10.1016/j.technovation.2014.07.012. **Peer-reviewed, empirical** (132 successful innovations, 72 firms; note: successes only — survivorship caveat).
The traditional linear idea-to-launch process describes ~53% of projects. Seven other archetypes (client-consultation-driven, sold-before-developed, bid-driven, wait-for-the-market, parallel prototype-and-refine, …) describe the rest.
→ **PrismOS:** process-archetype selection at project creation. Ask what kind of project this is before assigning the funnel.

### Kahn, Barczak, Nicholas, Ledwith & Perks (2012) — process is 1 of 7
*JPIM* 29(2), 180–192. DOI 10.1111/j.1540-5885.2011.00888.x. **Peer-reviewed, empirical** (Delphi of 20 leading researchers + practitioner survey).
Best practice = seven dimensions: strategy, research, commercialization, **process**, project climate, company culture, metrics. Strategy rated most important.
→ **PrismOS:** the empirical rebuttal to both extremes — gates are validated as *a* dimension, refuted as *the* system. Supports adding strategy / research-quality / commercialization / metrics diagnostics around the gate core.

## 3. Agile–Stage-Gate hybrids: evidence beyond Cooper's own papers

### Karlström & Runeson (2006) — the feasibility proof
*Empirical Software Engineering* 11(2), 203–225. DOI 10.1007/s10664-006-6402-8. **Peer-reviewed, empirical** (qualitative study, 2 large software projects).
XP can run inside a stage-gate shell: gates for governance, iterations inside. Friction concentrates in documentation demands and gate deliverable definitions.
→ **PrismOS:** gate criteria should accept iterative evidence (working increments, demo/test results) instead of only document deliverables.

### Sommer, Hedegaard, Dukovska-Popovska & Steger-Jensen (2015) — the positive case
*Research-Technology Management* 58(1), 34–45. DOI 10.5437/08956308X5801236. **Peer-reviewed, empirical** (multiple case study, manufacturers; performance evidence largely the firms' own internal measures — grade it moderate).
Hybrids ("Industrial Scrum") showed substantial reported NPD performance gains vs. the firms' prior pure Stage-Gate. This is the key *independent* support for the hybrid direction — Sommer is a co-author of Cooper's hybrid papers, but this study's data and venue are separate from Cooper's programme, and it predates their joint model paper.
→ **PrismOS:** hybrid as a default template for physical products has real (case-study grade) support; first-class sprint/iteration objects inside stages. Label the evidence grade in the docs.

### Bianchi, Marzi & Guerini (2020) — the counterweight ⭐
*Journal of Business Research* 110, 538–553. DOI 10.1016/j.jbusres.2018.05.003. **Peer-reviewed, empirical** (survey, 181 software developers).
Stage-Gate *principles* are **negatively** associated with speed and cost performance; sprints positively associated with quality and schedule/budget adherence; hybrid interaction effects are mixed and principle-dependent. The authors state their results "would not seem to support the enthusiastic claims" made for hybrid performance.
→ **PrismOS:** methodology copy must present hybrid benefits as **contested and domain-dependent**. Do not promise time-to-market gains from the hybrid template. This paper is the necessary antidote to Cooper & Sommer (2016/2018) inside the app's own reference library.

### Conforto & Amaral (2016) — a worked hybrid in a small firm
*Journal of Engineering and Technology Management* 40, 1–14. DOI 10.1016/j.jengtecman.2016.02.003. **Peer-reviewed, empirical** (single-case evaluation).
Their IVPM2 hybrid (stage-gate skeleton + iterative, visual agile management inside phases) improved flexibility and performance in one small technology firm; the authors themselves stress context tailoring.
→ **PrismOS:** existence proof, not an effect size. Supports visual/iterative stage-internal workflows (boards, iteration reviews).

### Grönlund, Sjödin & Frishammar (2010) — the open Stage-Gate
*California Management Review* 52(3), 106–131. DOI 10.1525/cmr.2010.52.3.106. **Peer-reviewed, case-based model proposal** (one in-depth case, upstream oil & gas).
Classic Stage-Gate is a closed funnel. Their revised model evaluates **inbound** (license-in, co-develop, acquire) and **outbound** (license-out, spin-out, sell) options explicitly at each gate.
→ **PrismOS:** gate outcomes need License-In / Partner / License-Out / Spin-Out next to Go/Kill/Hold/Recycle. Cheap to add, structurally important — Cooper's gate taxonomy has no home for the two most common real-world outcomes for a stuck project.

## 4. Lean Startup: popular form vs. evidence

### Ries (2011) and Blank (2013) — the popular statements
Ries, *The Lean Startup* (Crown Business, 2011); Blank, "Why the Lean Start-Up Changes Everything," *Harvard Business Review* 91(5), 68–72 (2013). **Practitioner — opinion/practice synthesis, no controlled evidence, no DOIs.**
Build-measure-learn, MVP, validated learning, pivot-or-persevere (Ries); business plans fail startups, search before execute (Blank).
→ **PrismOS:** keep as a front-end methodology, labelled practitioner-origin. The durable import is Blank's **search vs. execute** distinction — lean for the search phase, gate discipline for execution — not "planning is dead."

### Camuffo, Cordova, Gambardella & Spina (2020) — the RCT ⭐ strongest design in this lane
*Management Science* 66(2), 564–586. DOI 10.1287/mnsc.2018.3249. **Peer-reviewed, empirical — randomized control trial** (116 Italian startups, ~1 year).
Startups taught a *scientific* approach — explicit theories, hypotheses, rigorous tests — performed better, pivoted more, and terminated weak ideas more precisely (fewer false positives **and** false negatives), with no higher early dropout.
→ **PrismOS:** this, not Ries, is the citable evidence that experimentation improves decisions. Product implication: hypothesis/experiment records with pre-registered predictions attached to early gates. Note the second-order finding for gate design generally: better testing **kills more bad projects, earlier** — evidence *for* kill discipline, delivered by the lean literature's own best study.

### Bocken & Snihur (2020) — the academic status report
*Long Range Planning* 53(4), 101953. DOI 10.1016/j.lrp.2019.101953. **Peer-reviewed, conceptual** (no new data).
Academic understanding of Lean Startup "is only emerging." Responds to the Felin et al. critique — weak hypothesis generation, over-trust in customer feedback, incremental outcomes — by reframing experimentation as a process that can yield novel business models. Net: lean's boundaries are actively contested.
→ **PrismOS:** don't treat customer-feedback experiments as sufficient validation; pair them with Camuffo-style hypothesis discipline, and state the incrementalism critique on the Lean methodology page.

## 5. The alternative logics

### McGrath & MacMillan (1995) — discovery-driven planning ⭐ highest-value complement
"Discovery-Driven Planning," *Harvard Business Review* 73(4), 44–54 (reprint 95406; no DOI). **Practitioner — method proposal** derived from a case file of growth projects that each lost ≥$50M; the paper proposes the method, it does not outcome-test it.
Plan backwards under uncertainty: reverse income statement → pro-forma operations specs → **rank-ordered assumptions checklist** → milestone planning that tests assumptions cheapest-first and postpones major commitments until assumptions become knowledge.
→ **PrismOS:** an **assumptions register** per project (assumption, owner, test, checkpoint, continue/redirect/stop threshold), bound to gates. This is the natural partner to ECV: ECV prices the risk; DDP sequences the learning that retires it. Of everything in this lane, this is the most directly buildable and the least represented in Cooper's own system.

### Sarasvathy (2001) — effectuation vs. causation
*Academy of Management Review* 26(2), 243–263. DOI 10.5465/amr.2001.4378020. **Peer-reviewed theory** (built on think-aloud protocol studies of expert entrepreneurs).
Causation = predict the future, then optimize means to a fixed goal — precisely the logic Stage-Gate, PRISM scoring and ECV assume. Effectuation = start from available means, cap **affordable loss**, secure partner pre-commitments, control rather than predict. Under Knightian uncertainty, expert entrepreneurs frequently do the latter.
→ **PrismOS:** a logic switch for radical projects — affordable-loss caps and pre-commitment evidence as gate inputs alongside ECV, and honest documentation that Ps/ECV presume a world predictable enough to price. Forcing a 3-decimal probability onto a truly novel project is the failure mode Sarasvathy names; PrismOS should offer effectual criteria instead of false precision.

## 6. Design thinking: the pitch and the evidence

### Brown (2008) — the pitch
"Design Thinking," *Harvard Business Review* 86(6), 84–92. **Practitioner — opinion**, IDEO cases. Empathy-led need-finding, prototyping, tolerance for failure, offered to all managers.
→ **PrismOS:** label the methodology page's primary source as practitioner advocacy.

### Carlgren, Rauth & Elmquist (2016) — the evidence
*Creativity and Innovation Management* 25(1), 38–57. DOI 10.1111/caim.12153. **Peer-reviewed, empirical** (interviews, six large organizations).
Design thinking *as marketed* (a linear multi-step process) diverges sharply from design thinking *as enacted*, which reduces to five themes: user focus, problem framing, visualization, experimentation, diversity. The literature's representations are, in their assessment, vague and ambiguous.
→ **PrismOS:** present DT as practices/mindsets feeding the fuzzy front end — above all **problem reframing before Gate 1 scoring** — not as a rival linear process with pseudo-stages. The firms that use it do not use it that way.

---

## Synthesis for the PrismOS builder

**KEEP (independently corroborated)**
- A formal gate process as portfolio governance (Kahn et al.: one of seven best-practice dimensions; Karlström & Runeson: gates work fine as the governance shell).
- Kill discipline — strengthened, not weakened, by the lean literature's best evidence (Camuffo et al.: better testing terminates more weak projects, earlier and more precisely).
- Hybrid Agile-inside-Stage-Gate as an available, probably-default template (Sommer et al.; Conforto & Amaral) — with benefits labelled case-study grade and contested (Bianchi et al.).

**SOFTEN (where Cooper's canonical form is dated)**
- Gate criteria rigidity, scaled by novelty (Sethi & Iqbal — non-negotiable; this one is empirical and aimed at Stage-Gate specifically).
- Spec freeze at early gates; document-only gate deliverables (Karlström & Runeson; Sommer et al.).
- One canonical process for all projects (Ettlie & Elsenbach; Salerno et al.) — templates and archetypes instead.
- Unversioned business cases; concept/market changes treated as violations (Trott et al.).
- Marketing-grade claims for hybrid speed gains and for design thinking as a staged process (Bianchi et al.; Carlgren et al.).

**ADD (what Cooper's system lacks and the literature supplies)**
1. **Assumptions register + checkpoint planning** bound to gates (McGrath & MacMillan) — pairs with ECV.
2. **Open gate outcomes**: license-in, partner, license-out, spin-out (Grönlund et al.).
3. **Parallel-trials funding** for genuinely novel problems (Lenfle & Loch).
4. **Hypothesis/experiment records with pre-registered predictions** at early gates (Camuffo et al.).
5. **Effectual criteria** (affordable loss, pre-commitments) as an alternative gate logic for radical projects (Sarasvathy).
6. **Process-archetype selection** at intake (Salerno et al.) and **problem reframing** as an explicit pre-Gate-1 activity (Carlgren et al.).

**Honesty ledger (for the methodology docs)**
- Opinion/argument pieces in this lane, however influential: Lenfle & Loch (historical argument), Trott et al. (critical review), Ries, Blank, Brown (practitioner advocacy), McGrath & MacMillan (method proposal, untested in the paper).
- Empirical pieces, strongest first: Camuffo et al. (RCT) > Sethi & Iqbal, Bianchi et al., Kahn et al. (surveys/Delphi) > Sommer et al., Salerno et al. (case/field studies) > Karlström & Runeson, Conforto & Amaral, Carlgren et al. (small-n qualitative).
- No source in this lane provides an alternative *quantitative* valuation or probability model to rival ECV/PRISM — the alternatives are decision logics and process shapes, not formulas. That gap belongs to Lanes A/C, not B.
