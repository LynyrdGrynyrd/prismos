# Academic Literature Survey: NPD, Innovation Portfolio Management, and Project Scoring

**Prepared for:** PrismOS Development
**Date:** March 2026
**Purpose:** Survey seminal and recent academic literature to ground PrismOS scoring, portfolio, and process models in established theory

---

## Summary: State of the Field

New Product Development (NPD) research has matured into a multi-disciplinary field spanning operations management, strategic management, marketing science, and decision science. Five decades of empirical work have converged on several durable findings:

**What predicts NPD success** is well-established through three large meta-analyses (Cooper 1979–2019, Montoya-Weiss & Calantone 1994, Evanschitzky et al. 2012): market orientation, product advantage, pre-development homework (VoC), and cross-functional teams are the highest-impact levers. Organizational structure and culture show weak direct effects but strong moderating effects.

**Three dominant schools of thought** have shaped modern NPD practice:

1. **Stage-Gate / Portfolio School** (Cooper, Edgett, Kleinschmidt): Process discipline, gate criteria, and portfolio balance maximize commercial return on R&D investment. Dominant in B2B, industrial, and pharmaceutical sectors.

2. **Lean/Agile School** (Ries, Blank, Gothelf): Validated learning, MVPs, and rapid pivots minimize waste when uncertainty is high. Dominant in software and consumer digital products.

3. **Strategic Design School** (Christensen JTBD, Kim/Mauborgne, Brown/IDEO): Customer job structure and value innovation define where to compete before process governs how to execute. Most influential at the ideation and portfolio-strategy level.

**Key unresolved tensions** in the literature that PrismOS should navigate:
- Scoring models score projects well but consistently underweight market uncertainty and organizational absorptive capacity
- Real options theory provides theoretically superior valuations but requires parameter estimates most organizations cannot reliably produce
- AI/ML approaches (2020–2026) show promise for pattern recognition across large project histories but are data-hungry and not yet standard practice

---

## Seminal Works

| Author(s) | Year | Title | Key Contribution | Approx. Citations | Relevance to PrismOS |
|-|-|-|-|-|-|
| Cooper, R.G. | 1990 | "Stage-Gate Systems: A New Tool for Managing New Products" (BH Review) | Defined the gated review process; scorecard at each gate | >3,000 | Direct — PrismOS gates and scoring inherit this structure |
| Cooper, R.G. | 2017 | *Winning at New Products*, 5th ed. | Added Agile-Stage-Gate hybrid, spiral development, lean/open innovation | Core textbook | Direct — scoring criteria, gate criteria, portfolio maps |
| Cooper, Edgett & Kleinschmidt | 1997/2001 | *Portfolio Management for New Products* | Three portfolio methods: financial value, strategic alignment, balance; industry practices study of 205 firms | ~2,500 | Direct — portfolio bubble chart, strategic bucket model |
| Montoya-Weiss & Calantone | 1994 | "Determinants of NPD Performance: A Review and Meta-Analysis" (*JPIM* 11:5) | 18 key success factors from 47 empirical studies; first comprehensive meta-analysis | >1,800 | Validates PrismOS scoring dimensions |
| Evanschitzky et al. | 2012 | "Success Factors of Product Innovation: An Updated Meta-Analysis" (*JPIM*) | Extended meta-analysis; national culture as strongest moderator; market orientation large effect | ~600 | Suggests culture/team dimensions in scoring |
| Wheelwright & Clark | 1992 | *Revolutionizing Product Development* | Aggregate project plan; development funnel; five project types (breakthrough/platform/derivative/R&D/partnerships) | ~3,000 | Portfolio typology directly applicable to project type classification |
| Ulrich & Eppinger | 1995/2015 | *Product Design and Development*, 6th ed. | Product development process decomposed into phases; scoring matrices for concept selection (Pugh matrix) | ~5,000 | Pugh screening matrix informs gate 2 scoring |
| Christensen, C. | 1997 | *The Innovator's Dilemma* | Disruptive vs. sustaining innovation; entrant vs. incumbent asymmetry | >20,000 | Shapes strategic classification of disruptive projects |
| Christensen & Raynor | 2003 | *The Innovator's Solution* | Jobs-to-be-Done theory applied to growth strategy | ~5,000 | JTBD as a VoC lens feeding front-end scoring |
| McGrath & MacMillan | 1995/2009 | "Discovery-Driven Planning" (*HBR*); *Discovery-Driven Growth* | Assumption-based milestones; explicit capture of what you don't know; checkpoint logic | ~1,200 | Milestone/assumption tracking in gate criteria |
| Ries, E. | 2011 | *The Lean Startup* | Build-Measure-Learn loop; MVP; validated learning; pivot vs. persevere | >10,000 | Informs early-stage scoring emphasis on learning rate |
| Kim & Mauborgne | 2005 | *Blue Ocean Strategy* | Value innovation; ERRC grid; make competition irrelevant | >12,000 | Strategic differentiation dimension in portfolio scoring |
| Osterwalder & Pigneur | 2010 | *Business Model Generation* | Business Model Canvas; value proposition design | ~15,000 | Business model risk as a scoring dimension |
| Dixit & Pindyck | 1994 | *Investment Under Uncertainty* (Princeton UP) | Real options valuation; option to wait; staged irreversible investment | ~12,000 | Real options ECV extension for highly uncertain projects |
| Brown, T. (IDEO) | 2008 | "Design Thinking" (*HBR*) | Human-centered empathize-define-ideate-prototype-test model | ~4,000 | Informs front-end homework quality scoring |
| Kahn, K.B. (ed.) | 2012/2019 | *PDMA Handbook of New Product Development*, 3rd ed. | Comprehensive practitioner+academic synthesis; NPDP BoK foundation | N/A (textbook) | Reference architecture for all PrismOS domains |
| Cooper, R.G. | 2023 | "The AI Revolution in New-Product Development" (Stage-Gate Int'l) | Maps AI use cases across NPD phases; portfolio AI prioritization | Recent practitioner | Direct — AI feature roadmap for PrismOS |

---

## Recent Advances (2020–2026)

### AI and Machine Learning in NPD

**Cooper (October 2023) — "The Artificial Intelligence Revolution in New-Product Development"**
(Stage-Gate International white paper)
Cooper catalogues 12 AI application zones across the NPD process: ideation (AI-assisted trend scanning), market research (NLP sentiment analysis), technical feasibility (generative design), gate scoring (ML-assisted scoring), and portfolio optimization (AI ranking and balancing). The paper explicitly describes AI tools like Sopheon Accolade using ML to optimize portfolio value. This is the single most relevant recent practitioner paper for PrismOS.

*Implementation relevance*: AI-assisted gate scoring, automated ECV ranking, and portfolio rebalancing are all near-term PrismOS features.

**Artificial Intelligence-Driven Project Portfolio Optimization Under Deep Uncertainty (MDPI Applied Sciences, 2025)**
Proposes adaptive reinforcement learning (RL) framework for portfolio optimization that incorporates both explicit data and tacit organizational knowledge. Addresses "deep uncertainty" where probability distributions are unknown.

*Implementation relevance*: RL-based portfolio optimizer is a future PrismOS capability; tacit knowledge encoding is a data model challenge.

**AI-Driven Optimization of Project Portfolios with Synergies and Strategic Factors (ScienceDirect, 2025)**
Combines XGBoost ML for synergy prediction with exact optimization for consistent portfolio selection under resource and strategic constraints. Demonstrates 15–23% portfolio value improvement vs. manual selection.

*Implementation relevance*: Synergy scoring between projects is a gap in current PrismOS scoring.

**The Effect of AI on NPD: A Future Scenario (ResearchGate, 2021)**
Scenario analysis of AI displacing human judgment in NPD decisions. Identifies: front-end idea screening, customer insight mining, concept testing simulation, and portfolio scoring as highest-displacement zones within 5–10 years.

### Fuzzy and Multi-Criteria Decision Making

**Combining AHP, Fuzzy Expert Systems, and ERPN for Innovation Project Evaluation (Taylor & Francis, 2024)**
Holistic evaluation framework combining AHP for weight assignment, fuzzy expert systems for qualitative criteria, and Exponential Risk Priority Number for risk. Validated in manufacturing context.

*Implementation relevance*: Linguistic scale inputs ("High/Medium/Low") in PrismOS scoring could be backed by fuzzy membership functions to reduce anchoring bias.

**Strategic Decision-Making in Project Management: Applying FAHP to Select Research Agendas (Systems journal, 2025)**
Shows Fuzzy AHP is both theoretically rigorous and practically implementable for R&D portfolio decisions. Provides weight sensitivity analysis method.

*Implementation relevance*: PrismOS weight calibration module could expose sensitivity analysis to users.

### Lean Startup in Academic Context

**"The Lean Startup Framework: Closing the Academic–Practitioner Divide" (Shepherd & Gruber, Academy of Management Perspectives, 2021)**
First rigorous academic treatment of Lean Startup as a theory. Identifies five research domains: opportunity identification, business model design, validated learning, MVP development, and pivot/persevere logic. Proposes integration with effectuation theory.

*Implementation relevance*: Lean stage-type projects need different scoring templates in PrismOS (learning velocity vs. financial return).

---

## Frameworks Complementary to Cooper's Stage-Gate

### Jobs-to-Be-Done (JTBD)

**Origin**: Christensen (*The Innovator's Solution*, 2003) + Tony Ulwick's Outcome-Driven Innovation (ODI, 1999) + Bob Moesta's Demand-Side Sales.

**Core claim**: Customers don't buy products; they hire them to get a job done. Understanding the functional, social, and emotional dimensions of the job predicts what will succeed.

**Complement to Stage-Gate**: JTBD operates upstream of Stage-Gate. It answers "which jobs are worth solving" before Gate 1. Cooper's VoC methods tell you what customers want from a proposed product; JTBD tells you whether the product is solving the right job.

**PrismOS integration point**: A JTBD clarity score (1–5: job defined, underserved, addressable, measurable, customer hired) could be a Gate 1 criterion. Projects without a well-defined JTBD score low on market attractiveness regardless of financial projections.

### Lean Startup / Build-Measure-Learn

**Complement**: Lean Startup is especially strong for platform and digital products where marginal cost of experiment is low. Stage-Gate assumes high cost per prototype; Lean assumes near-zero cost MVPs.

**Hybrid path**: Cooper's 5th edition (2017) integrates Agile-Stage-Gate for manufactured products, retaining gates for go/kill but using sprints within stages. This "Agile SG" model is increasingly adopted in software-embedded products.

**PrismOS integration point**: A project "development mode" flag (Stage-Gate Classic / Agile-SG / Lean Startup / Discovery-Driven) should drive different scoring templates. A Lean Startup project should be scored on pivot speed and learning rate, not ECV.

### Design Thinking (IDEO / Stanford d.school)

**Five stages**: Empathize, Define, Ideate, Prototype, Test.

**Complement**: Design Thinking is strongest at the front-end (pre-Stage 1) for generating user-insight-grounded concepts. It has no portfolio management or financial discipline; it stops where Stage-Gate begins.

**Academic grounding**: Auernhammer (JPIM, 2021) traces Design Thinking's evolution at Stanford and its integration into innovation management — now mainstream, not fringe.

**PrismOS integration point**: Design Thinking quality score at Gate 1 (depth of empathy work, number of user interviews, prototype iterations before submission) predicts downstream technical success rate.

### Blue Ocean Strategy (Kim & Mauborgne)

**Core tools**: Strategy Canvas, Four Actions Framework (ERRC: Eliminate-Reduce-Raise-Create), Value Curve.

**Complement**: Blue Ocean analysis at the portfolio level identifies whether the project portfolio is over-concentrated in "red ocean" (incremental improvements in existing markets) vs. "blue ocean" (value innovation). It does not score individual projects but provides portfolio-level strategic insight.

**PrismOS integration point**: A portfolio-level Blue Ocean heat map — plotting project distribution on innovation type vs. market newness — would reveal strategic gaps. Individual projects could carry a "Value Innovation Index" (VII) score based on number of ERRC moves away from industry standard.

### Discovery-Driven Planning (McGrath & MacMillan)

**Key mechanism**: Convert assumptions to tested facts milestone by milestone. Replace revenue forecasts with a required revenue assumption, forcing teams to explicitly state what must be true for the project to succeed.

**PrismOS integration point**: Gate criteria should include an "Assumptions Tested" count — the number of key business assumptions explicitly identified and validated vs. total assumptions. Projects that cannot name their assumptions should fail Gate 2 regardless of scoring.

---

## Real Options / Mathematical Optimization Approaches

### Real Options Valuation

**Foundation**: Dixit & Pindyck (1994) *Investment Under Uncertainty*. The fundamental insight is that irreversible investments have an option value to wait; exercising the investment kills that option. Classic NPV ignores this.

**Application to R&D**: Real options value a staged R&D project as a series of call options: each stage completion grants the right (not obligation) to fund the next stage. The Black-Scholes model and binomial tree models are both used.

**Key formula**: Project value = NPV of cash flows + Option value of flexibility (to expand, defer, abandon, or switch)

**Practical challenge**: Real options require estimates of volatility (σ) for the underlying asset value — difficult to observe for pre-commercial R&D. Most practitioners use scenario-based binomial trees instead.

**Academic paper**: "Real Options Valuation: The New Frontier in R&D Project Evaluation?" (ResearchGate) — argues that ROV is theoretically superior to ECV/NPV but adoption is limited by parameter estimation difficulty.

**PrismOS integration point**: An optional "Real Options ECV" calculation mode could supplement standard ECV for projects with explicit staged investment decisions and high volatility. The PrismOS financial model (doc 02) already uses ECV; adding an optional ROV flag for high-uncertainty projects would extend coverage without replacing the accessible ECV model.

### Multi-Objective Optimization

**Markowitz frontier applied to NPD**: Treat projects as assets with expected return (ECV) and variance (risk). The efficient portfolio maximizes ECV for a given risk level. Cooper & Edgett's bubble charts are a visual approximation of this.

**Modern extensions**: Integer programming models that maximize total portfolio ECV subject to resource constraints, strategic mandates, and balance requirements. NP-hard in general; solved by branch-and-bound or genetic algorithms for realistic portfolio sizes (<200 projects).

**Academic paper**: Solving an Integrated Project Portfolio Selection and Contractor Selection Problem (Fuzzy Goal Programming, SciOpen, 2025) — demonstrates multi-objective GP formulation for realistic constrained portfolio selection.

**PrismOS integration point**: A portfolio optimizer module (future) that takes current project scores + resource constraints + strategic bucket allocations and returns a Pareto-optimal project selection recommendation.

---

## PDMA Body of Knowledge: Key Concepts

The PDMA's New Product Development Professional (NPDP) Body of Knowledge (3rd ed., 2022) organizes NPD knowledge into seven domains — all of which map to PrismOS feature areas:

| PDMA BoK Domain | Key Concepts | PrismOS Mapping |
|-|-|-|
| Strategy | Innovation strategy, technology roadmaps, competitive analysis | Portfolio strategic alignment scoring |
| Portfolio | Financial models (ECV, NPV, IRR), bubble charts, strategic buckets, balance | Core PrismOS scoring + portfolio views |
| Process | Stage-Gate, Agile-SG, NPD best practices, gate criteria | Gate templates, scoring templates |
| Market Research | VoC, ethnography, concept testing, market segmentation | Front-end homework scoring dimension |
| Design & Development | Design thinking, technical risk, IP management | Technical feasibility + IP scoring |
| Management | Leadership, resource management, cross-functional teams | Team capability scoring dimension |
| Culture & Teams | Organizational climate, psychological safety, team dynamics | Organizational readiness scoring |

**PDMA NPDP Certification**: Industry benchmark for NPD practitioners. PrismOS could reference NPDP BoK alignment in its documentation to accelerate enterprise adoption.

---

## Papers Already in Zotero Library

The Zotero MCP server was unavailable during this search session (connection refused — Zotero desktop app may not have been running). The following queries were attempted but returned errors:
- "new product development"
- "innovation portfolio"
- "NPD scoring"
- "stage gate"

**Recommended action**: Re-run these searches via `mcp__zotero__zotero_search_items` in a future session with Zotero desktop open to identify any relevant papers already in the library.

---

## Recommended Additions to Research Library

High-priority papers to acquire (in order of relevance to PrismOS):

1. **Cooper, R.G. (2023)** — "The AI Revolution in New-Product Development" — Stage-Gate International white paper. Available free at stage-gate.com. *Directly maps AI capabilities to NPD phases.*

2. **Evanschitzky et al. (2012)** — "Success Factors of Product Innovation: An Updated Meta-Analysis" — *JPIM* 29(S1): 21–37. *Provides empirical weights for scoring dimensions.*

3. **Montoya-Weiss & Calantone (1994)** — "Determinants of NPD Performance" — *JPIM* 11(5): 397–417. *Foundation meta-analysis; 18 success factors.*

4. **Cooper, Edgett & Kleinschmidt (1999)** — "New Product Portfolio Management: Practices and Performance" — *JPIM* 16(4): 333–351. *Industry benchmark study; 205 companies.*

5. **Shepherd & Gruber (2021)** — "The Lean Startup Framework: Closing the Academic–Practitioner Divide" — *Academy of Management Perspectives* 35(2). *Formally integrates Lean Startup with innovation theory.*

6. **Auernhammer (2021)** — "The Origin and Evolution of Stanford University's Design Thinking" — *JPIM* 38(6). *Academically grounds Design Thinking for JPIM audience.*

7. **Dixit & Pindyck (1994)** — *Investment Under Uncertainty* — Princeton University Press. *Foundational real options text.*

8. **McGrath & MacMillan (1995)** — "Discovery-Driven Planning" — *Harvard Business Review* (July–August). *Available free at HBR.org.*

9. **Wheelwright & Clark (1992)** — "Creating Project Plans to Focus Product Development" — *HBR* (March). *Free at HBR.org. Project type taxonomy.*

10. **PDMA (2022)** — *Product Development and Management Body of Knowledge*, 3rd ed. — Anderson et al. *Reference architecture for all PrismOS domains.*

---

## Implementation Notes: Features These Suggest for PrismOS

### Near-Term (Phase 1–2)

**Scoring template differentiation by project type**
Wheelwright & Clark's five project types (breakthrough, platform, derivative, R&D, partnership) should drive different scoring templates with different criterion weights. A derivative project should weight time-to-market and margin impact heavily; a breakthrough project should weight strategic differentiation and technical uncertainty.

**Assumptions Tested counter at each gate**
McGrath & MacMillan's Discovery-Driven Planning: add a required field at each gate — "Key assumptions identified" (count) and "Assumptions validated this stage" (count). Projects that advance without testing critical assumptions should be flagged automatically.

**JTBD Clarity score at Gate 1**
A 1–5 rubric: (1) job undefined, (2) job named but not sized, (3) job sized but not validated as underserved, (4) job validated underserved, (5) customer tested solution against job. This prevents projects moving past Gate 1 with only a technology push and no demand-side grounding.

**Synergy scoring between projects**
Cooper & Edgett's portfolio balance includes cannibalization and synergy; the 2025 AI-synergy paper quantifies this. Add a synergy matrix field to the portfolio view: for each project pair, tag as synergistic/neutral/cannibalizing and factor into portfolio-level expected value.

### Medium-Term (Phase 3–4)

**Development mode flag with adaptive scoring**
Flag each project as Stage-Gate Classic / Agile-SG / Lean Startup / Discovery-Driven. Each mode loads a different scoring template. A Lean Startup project is scored on learning velocity, assumption invalidation rate, and pivot quality — not ECV.

**Fuzzy linguistic inputs for qualitative criteria**
Replace 1–5 integer scales for qualitative criteria (market attractiveness, strategic fit, competitive advantage) with linguistic labels ("Very High / High / Medium / Low / Very Low") backed by fuzzy membership functions. Output is a defuzzified score with uncertainty range displayed.

**Portfolio weight sensitivity analysis**
Expose a "weight sensitivity" panel showing how overall project rankings change as criterion weights vary ±20%. Prevents gaming of the scoring model and helps committees calibrate weights empirically.

### Long-Term (Phase 5+)

**ML-assisted gate scoring**
Train a model on historical project scores and outcomes (success/failure, commercial performance) to predict outcome probability and flag scoring inconsistencies. Requires accumulation of 50+ completed project histories.

**Real Options ECV mode**
Optional ROV calculation for projects with explicit staged investment decisions and high market uncertainty. Uses binomial tree model with user-entered volatility estimate or a default from industry benchmarks (pharma: 60–80%, materials innovation: 30–50%, incremental: 15–25%).

**Portfolio Pareto optimizer**
Given current project scores, resource constraints, and strategic bucket targets, recommend the Pareto-optimal project selection set. Expose efficient frontier chart (portfolio ECV vs. portfolio risk).

**Blue Ocean portfolio heat map**
Plot project distribution on a 2x2 of Innovation Type (incremental to disruptive) vs. Market Newness (existing to new) to reveal strategic gaps. Auto-compute from project scoring data.

---

## Sources Consulted

- [Success Factors of Product Innovation: An Updated Meta-Analysis — Evanschitzky et al., JPIM 2012](https://onlinelibrary.wiley.com/doi/abs/10.1111/j.1540-5885.2012.00964.x)
- [The Drivers of Success in New-Product Development — ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0019850118300476)
- [New Product Portfolio Management: Practices and Performance — Cooper et al., JPIM 1999](https://onlinelibrary.wiley.com/doi/10.1111/1540-5885.1640333)
- [Portfolio Management for New Products — ResearchGate](https://www.researchgate.net/publication/201168861_Portfolio_Management_for_New_Products)
- [The Artificial Intelligence Revolution in New-Product Development — Cooper, Stage-Gate International, 2023](https://www.stage-gate.com/wp-content/uploads/2023/10/AI_Revolution_in_NPD_-_article_from_Cooper_Oct_2023.pdf)
- [AI-Driven Project Portfolio Optimization Under Deep Uncertainty — MDPI Applied Sciences, 2025](https://www.mdpi.com/2076-3417/15/23/12713)
- [AI-Driven Optimization of Project Portfolios with Synergies — ScienceDirect, 2025](https://www.sciencedirect.com/science/article/pii/S0957417425032087)
- [Combining AHP, Fuzzy Expert Systems, ERPN for Innovation Projects — Taylor & Francis, 2024](https://www.tandfonline.com/doi/full/10.1080/21693277.2024.2378200)
- [NPDP Body of Knowledge, 2nd Edition — PDMA](https://www.pdma.org/page/npdp-bok-second-edition)
- [Product Development and Management Body of Knowledge, 3rd Edition — O'Reilly](https://www.oreilly.com/library/view/product-development-and/9781119829942/)
- [PDMA Handbook of New Product Development — Wiley Online Library](https://onlinelibrary.wiley.com/doi/book/10.1002/9781118466421)
- [Jobs-to-be-Done: A Framework for Customer Needs — Tony Ulwick](https://jobs-to-be-done.com/jobs-to-be-done-a-framework-for-customer-needs-c883cbf61c90)
- [Jobs to Be Done Theory — Christensen Institute](https://www.christenseninstitute.org/theory/jobs-to-be-done/)
- [The Lean Startup Framework: Closing the Academic-Practitioner Divide — Shepherd & Gruber, AMP 2021](https://journals.sagepub.com/doi/10.1177/1042258719899415)
- [Discovery-Driven Planning — McGrath & MacMillan, HBR 1995](https://hbr.org/1995/07/discovery-driven-planning)
- [Blue Ocean Strategy — Wikipedia](https://en.wikipedia.org/wiki/Blue_Ocean_Strategy)
- [ERRC Grid — Blue Ocean Strategy](https://www.blueoceanstrategy.com/tools/errc-grid/)
- [Investment Under Uncertainty — Dixit & Pindyck, Princeton UP, 1994](https://press.princeton.edu/books/hardcover/9780691034102/investment-under-uncertainty)
- [Real Options Valuation: The New Frontier in R&D Project Evaluation? — ResearchGate](https://www.researchgate.net/publication/229745571_Real_options_valuation_The_new_frontier_in_RD_project_evaluation)
- [Design Thinking — Tim Brown, HBR 2008](https://hbr.org/2008/06/design-thinking)
- [Origin and Evolution of Stanford University's Design Thinking — Auernhammer, JPIM 2021](https://onlinelibrary.wiley.com/doi/10.1111/jpim.12594)
- [Creating Project Plans to Focus Product Development — Wheelwright & Clark, HBR 1992](https://hbr.org/1992/03/creating-project-plans-to-focus-product-development)
- [Journal of Product Innovation Management — PDMA](https://www.pdma.org/page/JPIM)
- [Fuzzy Goal Programming for Integrated Project Portfolio Selection — SciOpen, 2025](https://www.sciopen.com/article/10.26599/FIE.2025.9270054)

---

*Note: Zotero library search was unavailable during this session (connection refused). Re-run Zotero queries with desktop app open for library cross-reference.*

---

## Related Reports

- [NPD Success Factors](08-npd-success-factors.md) — detailed synthesis of Cooper's empirical success driver research referenced in the seminal works table
- [Framework Gap Analysis](12-framework-gap-analysis.md) — operationalizes the complementary frameworks (JTBD, Lean Startup, Design Thinking, TRL) surveyed here
- [Consulting Reports Survey](11-consulting-reports-survey.md) — practitioner-side counterpart covering consulting firm frameworks and benchmarks
- [Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md) — implements the real options, multi-objective optimization, and ML approaches surveyed here
- [Fuzzy Pay-Off Analysis](16-fuzzy-payoff-analysis.md) — detailed treatment of the Collan et al. FPOM referenced in the real options section
- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM inherits from the NewProd lineage traced in the seminal works
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — latest Cooper work including AI-PRISM, Eco-Stage-Gate, and Stage-Gate Agentic
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — PDMA Handbook as the practitioner-academic bridge referenced in the PDMA BoK section
