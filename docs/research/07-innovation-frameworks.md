# Innovation Frameworks: ISO 56000, McKinsey Eight Essentials & Related Standards

## Summary

Innovation frameworks provide the strategic and organizational context within which Stage-Gate, portfolio management, and tools like AI-PRISM operate. Three frameworks are relevant to AI-PRISM: ISO 56000/56002 (the international standard for innovation management systems), McKinsey's Eight Essentials of Innovation (empirical research on what top-performing innovators do differently), and ITONICS (a commercial innovation management platform that represents current SOTA for digital innovation tooling). Together these frameworks answer the question: what organizational conditions must exist for AI-PRISM's project-level tools to produce system-level innovation performance improvement?

The McKinsey Eight Essentials study (de Jong, Marston & Roth, 2015) surveyed 2,500 executives across 300+ companies and identified eight practices that statistically differentiate top-quartile innovators from the rest. The practices split into two groups: strategy/ideas (Aspire, Choose, Discover, Evolve) and execution/organization (Accelerate, Scale, Extend, Mobilize). Critically, top quartile firms do not just implement one or two essentials — they score above median on all eight. Partial implementation does not produce top-quartile results.

ISO 56002 (2019, superseded by ISO 56001 in 2023) provides a process-based management system framework for innovation — analogous to ISO 9001 for quality. It addresses leadership commitment, strategic context, planning, support, operation, performance evaluation, and improvement. Compliance with ISO 56002 does not guarantee innovation outcomes, but it ensures the organizational infrastructure (processes, governance, resources) is in place to execute innovation systematically.

---

## McKinsey Eight Essentials of Innovation

### Source and Methodology

**Authors:** Marc de Jong, Nathan Marston, Erik Roth (McKinsey & Company)
**Published:** McKinsey Quarterly, April 2015
**Sample:** 2,500 executives; 300+ companies
**Method:** Survey-based, benchmarked against innovation performance metrics (revenue growth from innovation, top-quartile placement)

The Eight Essentials divide into two clusters:

**Strategic/Creative cluster (the "what and why"):** Aspire, Choose, Discover, Evolve
**Delivery/Organizational cluster (the "how"):** Accelerate, Scale, Extend, Mobilize

### The Eight Essentials

#### 1. Aspire
*Set innovation-led growth targets and commit to them.*

- Innovation strategy is explicitly linked to business growth targets
- Leadership sets specific revenue or value targets from innovation (e.g., "30% of revenue from products launched in the last 3 years")
- These targets cascade into portfolio requirements (how many projects, at what investment level, targeting what markets)

**AI-PRISM connection:** The NPVI target is the direct operationalization of "Aspire." A company that aspires to 30% NPVI must fill its Stage-Gate pipeline accordingly. AI-PRISM's portfolio dashboard should display the NPVI target vs. actual, creating accountability.

#### 2. Choose
*Make clear, coherent investment choices across a time- and risk-balanced portfolio.*

- Choose which innovation battles to fight — and which to cede
- Balance portfolio across time horizons (H1/H2/H3) and risk levels
- Allocate resources explicitly; do not allow incremental drift

**AI-PRISM connection:** The strategic buckets system (04-portfolio-management.md) is the operational implementation of "Choose." The deviation chart (actual vs. target bucket allocation) surfaces whether the company's choices are coherent or drifting.

**McKinsey finding:** "Companies that excel at Choose have clear decision rights at each stage of their innovation process and use explicit criteria to make Go/Kill decisions." This directly validates Stage-Gate as the mechanism for "Choose."

#### 3. Discover
*Find differentiated insights that competitors miss.*

- Go beyond stated customer needs to latent needs (Jobs-to-Be-Done thinking)
- Combine multiple discovery methods: ethnographic research, market scanning, technology monitoring, analogous markets
- Build discovery capability as a repeatable process, not an ad-hoc activity

**AI-PRISM connection:** PRISM Factor 1 (Product Advantage) and Factor 5 (Customer Need Level) are outcome measures of discovery quality. A project that scores high on Factor 1 reflects good upstream discovery work. AI-PRISM can surface "discover" gaps by identifying projects with low Factor 1 scores and suggesting where the VoC research may be thin.

#### 4. Evolve
*Create new business models and challenge your own.*

- Don't just innovate products — innovate the business model around them
- Question assumptions about pricing, channels, service models, and value capture
- Building new business models requires different risk tolerance and organizational separation from core business

**AI-PRISM connection:** PRISM Environmental Factors (Factor 7) can capture business model risk/opportunity. A project proposing a new-to-market business model gets credit for favorable environmental factors if the market is receptive, but faces a technical feasibility risk around business model execution.

#### 5. Accelerate
*Mobilize cross-functional teams, reduce cycle times, build in parallel.*

- The best-performing innovators get products to market faster through cross-functional co-location and parallel work
- Parallel processing in Stage-Gate saves ~27.6% of cycle time (Cooper 2024)
- Agile-Stage-Gate hybrid further accelerates iteration within stages

**AI-PRISM connection:** Slip rate (actual TTM vs. scheduled TTM) is the key performance metric for "Accelerate." The benchmark is 32% slip rate (IRI 2020). AI-PRISM should track slip rate at the portfolio level and flag projects where slip rate deviates from historical baseline.

#### 6. Scale
*Pick the right scale and speed for each innovation.*

- Not all innovations need to be deployed globally at launch — scale to the relevant market
- Over-scaling wastes resources; under-scaling leaves value uncaptured
- Platform architectures enable efficient scaling of subsequent products

**AI-PRISM connection:** PRISM Factor 3 (Market Attractiveness) implicitly addresses scale — market size and growth potential. Projects targeting large, rapidly growing markets should receive higher Factor 3 scores, which in turn justifies higher resource allocation.

#### 7. Extend
*Leverage external networks, partners, and ecosystems.*

- Open innovation: bring in external technology, talent, and ideas
- Partners can provide capabilities that would take years to build internally
- Platform ecosystems can extend reach without proportional cost

**AI-PRISM connection:** PRISM Factor 4 (Leverages Technological Strengths) and Factor 3 (Leverages Marketing Strengths) partially capture the leverage potential from external partnerships. A project that gains market leverage from a distribution partner should score higher on Factor 3.

#### 8. Mobilize
*Create the culture, talent, incentives, and leadership to sustain innovation.*

- People, culture, and incentives are the foundation that makes the other seven essentials possible
- Top performers actively manage innovation talent (hiring for innovation mindset, retaining explorers)
- Incentive systems reward risk-taking and learning from failure, not just commercial success

**AI-PRISM connection:** This is an organizational-level essential that AI-PRISM cannot directly measure. However, the consistency of PRISM scoring across project leaders (low std dev in human scores) may reflect cultural calibration on what "good" looks like. High variation in human PRISM scores may signal cultural disagreement about innovation priorities.

### Differentiation: What Top-Quartile Firms Do Differently

McKinsey finding: top-quartile innovators score above median on all eight essentials — not just the ones they're "good at." There is no evidence that excellence in two or three essentials compensates for weakness in others. The framework is multiplicative, not additive.

Statistical finding: the survey found strong correlations between each essential and innovation financial performance. The highest correlations were with:
1. Aspire (target-setting and commitment)
2. Choose (portfolio decision quality)
3. Mobilize (culture and incentives)

---

## ISO 56002: Innovation Management System Standard

ISO 56002:2019 is the international standard for innovation management systems (IMS). It was superseded by ISO 56001:2024 (the requirements standard), but 56002's guidance remains the most widely cited. The standard uses ISO's Plan-Do-Check-Act framework applied to innovation management.

### Structure (ISO 56002 Clause Map)

| Clause | Topic | Key Requirements |
|-|-|-|
| 4 | Context | Understand internal/external context; identify interested parties; define IMS scope |
| 5 | Leadership | Top management commitment; innovation vision/strategy/policy; roles and responsibilities |
| 6 | Planning | Innovation objectives; risk/opportunity assessment; resource planning |
| 7 | Support | Resources, competencies, awareness, communication, documented information |
| 8 | Operation | Innovation portfolio management; idea management; concept development; validation; IP management |
| 9 | Performance Evaluation | Monitoring and measurement; KPIs; internal audit; management review |
| 10 | Improvement | Nonconformity; corrective action; continual improvement |

### Key ISO 56002 Concepts Relevant to AI-PRISM

**Innovation Portfolio Management (Clause 8.3):** ISO 56002 explicitly requires that organizations establish a portfolio management process that balances short- and long-term investments, manages risk, and aligns with strategic objectives. This is the same requirement that Cooper's strategic buckets and Stage-Gate portfolio reviews fulfill. AI-PRISM's portfolio dashboard is evidence of compliance with Clause 8.3.

**Value Realization (Clause 8.6):** The standard requires measurement of whether innovations deliver the intended value — equivalent to Cooper's NPVI and success rate metrics. AI-PRISM's PLR (post-launch review) tracking would satisfy this requirement.

**Innovation Culture and Leadership (Clause 5):** ISO 56002 emphasizes that innovation management is a leadership responsibility, not just a process. This aligns with McKinsey's Mobilize essential — culture and leadership are prerequisites, not afterthoughts.

**Knowledge Management (Clause 7.6):** Organizations must capture and retain innovation-relevant knowledge, including tacit knowledge from project teams. AI-PRISM's PRISM score history and project database are a form of innovation knowledge management.

### ISO 56000: Vocabulary and Fundamental Concepts

ISO 56000:2020 establishes the vocabulary for innovation management. Key definitions:

| Term | ISO 56000 Definition |
|-|-|
| Innovation | New or changed entity realizing or redistributing value |
| Innovation Management | Coordinated activities to direct and control an organization with regard to innovation |
| Innovation Strategy | Plan for realizing value from innovation within the organizational context |
| Innovation Portfolio | Set of innovation activities managed as a group to realize a common strategic objective |
| Fuzzy Front End | Early stages of the innovation process where uncertainty is highest |

The ISO definition of innovation is notably broad: "realizing or redistributing value." This includes process improvements and business model innovations, not just product innovations. AI-PRISM operates in the narrower sub-domain of new-product development (NPD), which is covered by ISO 56002's Clause 8 operations.

---

## Fuzzy Pay-Off Method: Innovation Framework Context

The Fuzzy Pay-Off Method (Collan, Fullér & Mezei 2009) belongs to the real-options valuation tradition in innovation finance. Its primary relevance in the framework context is as a tool for valuing early-stage technology development investments where standard DCF models produce artificially negative NPVs due to high uncertainty.

### Why Standard NPV Undervalues Innovation

Standard NPV analysis:
- Requires single-point estimates for future cash flows
- Applies a risk-adjusted discount rate that penalizes uncertainty
- Ignores management flexibility (the option to abandon, expand, or defer)
- Result: many genuinely valuable innovation investments appear negative NPV at early stages

Real options theory captures the value of managerial flexibility:
- **Option to abandon:** if Stage 3 results are poor, the company stops (not obligated to launch)
- **Option to expand:** if Stage 4 results exceed expectations, launch can be accelerated/expanded
- **Option to defer:** if market timing is wrong, the launch can be delayed

ECV (Expected Commercial Value) is a simplified real-options model that captures the abandon option through probability-of-success multipliers. FPOM extends this to handle imprecise probability estimates using fuzzy numbers.

### FPOM in the Innovation Portfolio Context

For technology development (TD) projects — investments in platform technologies without specific commercial applications yet defined — FPOM provides a more honest valuation than ECV:
- ECV requires specific stage costs (D, V, C) and commercial value (S) — often unknown for TD projects
- FPOM requires only a range of NPV outcomes (optimistic/most-likely/pessimistic) — obtainable even for uncertain TD investments
- ROV from FPOM can be compared across TD projects to prioritize the technology development portfolio

**Granular fuzzy extensions (Cabrerizo et al. 2020):** More recent work extends FPOM to handle "granular" uncertainty — where expert judgments come from multiple evaluators with different confidence levels. This directly parallels the AI-PRISM 10-run reliability approach and cross-model validation, where different models produce different estimates of value. The granular fuzzy framework provides a mathematically rigorous way to aggregate these estimates.

---

## ITONICS Innovation Management Platform

ITONICS is a commercial innovation management platform representing current SOTA for digital innovation tooling. It is relevant to AI-PRISM as a competitive benchmark and as a source of UX patterns for innovation management software.

### ITONICS Capabilities

| Module | Function | AI-PRISM Equivalent |
|-|-|-|
| Trend Radar | Monitor external trends, technologies, and market signals | No direct equivalent (future feature: trend feed) |
| Innovation Portfolio | Manage and prioritize innovation projects | Portfolio dashboard (04-portfolio-management.md) |
| Roadmapping | Visualize project timelines and strategic roadmap | Not in MVP scope |
| Idea Management | Capture and filter ideas before they enter Stage-Gate | Pre-Gate-1 funnel (future feature) |
| Strategy Alignment | Connect portfolio projects to strategic objectives | Strategic bucket alignment chart |
| Collaboration | Cross-functional team workspace for project development | Not in MVP scope |

### Design Patterns from ITONICS

ITONICS uses a radar/matrix display as its primary visualization — plotting technologies/trends on a 2D space with distance from center representing time-to-impact and segment representing category. For AI-PRISM, this pattern is most applicable to the portfolio bubble chart (x = probability of success, y = ECV, analogous to the ITONICS x = uncertainty, y = relevance space).

**Key UX pattern:** ITONICS uses a "card-based" project view with a status indicator (color dot), key metrics visible on the card (score, stage, resources), and a click-through to full detail. This is the recommended pattern for AI-PRISM's project list view.

---

## Innovation KPIs: Organizational Performance Metrics

Portfolio-level and program-level KPIs that AI-PRISM should track or be able to feed into:

### Input Metrics (resources going in)

| KPI | Formula | Benchmark |
|-|-|-|
| R&D Intensity | R&D spend / Revenue | 3–5% for B2B manufacturers |
| Innovation Portfolio Investment | NPD budget / Total R&D budget | 49% (IRI 2020) |
| Resource Allocation by Bucket | FTEs per bucket / Total FTEs | Match strategic bucket targets |
| Pipeline Load Ratio | Total requested FTEs / Available FTEs | Target ≤1.0; >1.3 = gridlock |

### Process Metrics (how well the funnel works)

| KPI | Formula | Benchmark |
|-|-|-|
| Kill Rate at Gate 1 | Projects killed at G1 / Projects presented | ~70% (healthy) |
| Kill Rate at Gate 3 | Projects killed at G3 / Projects presented | ~40% (healthy) |
| Cycle Time per Stage | Actual stage duration vs. planned | <10% overrun target |
| Slip Rate | (Actual TTM − Scheduled TTM) / Scheduled TTM | 32% (IRI 2020 average) |
| Gate Decision Quality | % of G3 approvals that reach commercial success | Target >60% |

### Output Metrics (what comes out)

| KPI | Formula | Benchmark |
|-|-|-|
| NPVI | % annual sales from NPs in last 5 years | **25–32%** best-in-class (IRI 2020 + Cooper 2024; `data/constants.ts` NPVI_BENCHMARK_LOW/HIGH) |
| NPD Success Rate | % approved projects meeting profit objectives | 41% (IRI) to 60% (APQC) |
| Time-to-Market | Months from Gate 1 to commercial launch | Varies by industry |
| R&D ROI | Revenue from NPs / R&D investment (5-year lag) | 3–5× target |
| On-Budget Rate | % projects completing within approved stage budget | 52% (IRI 2020) |

---

## Implementation Notes

**Framework integration in AI-PRISM:**

The McKinsey Eight Essentials serve as a self-assessment overlay for the system. Consider adding an optional "Innovation Capability Assessment" section that maps each essential to a set of scored questions. The resulting capability radar would show organizations where their process infrastructure (Stage-Gate, portfolio management, PRISM) is strong vs. where organizational/cultural gaps will limit AI-PRISM's effectiveness.

**ISO 56002 compliance mapping:** For organizations pursuing ISO 56002 certification, AI-PRISM's data outputs map to specific clause requirements. A compliance export feature (generating a report showing portfolio data satisfying Clause 8.3 requirements, performance metrics for Clause 9.1, etc.) would be a high-value feature for quality-focused customers.

**KPI dashboard design:** The innovation KPI dashboard should follow the dataviz principles in 06-dataviz-best-practices.md:
- Show industry benchmark as a reference line on each KPI bar/gauge
- Color-code: green if at or above benchmark, amber if within 20% of benchmark, red if >20% below
- Active title: "Pipeline Load Is 1.6× — Three Projects Must Be Deferred to Restore Focus"
- Small multiples for time-series: one mini-chart per KPI showing 3-year trend

**ITONICS UX patterns to adopt:**
- Card-based project view with at-a-glance status indicators
- Click-through from portfolio view to individual project PRISM scorecard
- Color-coded status dots (not just text labels) for quick portfolio scanning

---

## Open Questions & Conflicts

**Q1: ISO 56001 vs. 56002.** ISO 56002:2019 (guidance) was used as the primary source here. ISO 56001:2024 (requirements, the auditable standard) was published after the source material was gathered. The structure is expected to be similar, but the specific clause numbering and requirements may differ. Update this section when ISO 56001:2024 becomes available in the source library.

**Q2: McKinsey Eight Essentials empirical basis.** The McKinsey study is survey-based and self-reported. Causality vs. correlation is not established — it is possible that top-performing companies score well on all eight essentials because they are successful, rather than being successful because of the essentials. AI-PRISM should present the framework as a useful diagnostic lens, not a guaranteed causal formula.

**Q3: ITONICS as competitive benchmark.** ITONICS is a direct competitor to an AI-PRISM commercial offering (if AI-PRISM were to be productized). Adopting ITONICS UX patterns could create confusion or IP issues. The recommendation is to use ITONICS as design inspiration for general patterns, not to copy specific UI elements.

**Q4: Innovation culture cannot be measured by AI-PRISM.** McKinsey's Mobilize essential is the hardest to operationalize because it addresses culture and leadership, not process. AI-PRISM's PRISM scoring consistency across project leaders may serve as an indirect proxy (high consistency = calibrated culture), but this is speculative. Flag this gap explicitly in the AI-PRISM user guide.

---

## Sources Consulted

- McKinsey & Company. (2015). "The Eight Essentials of Innovation." Marc de Jong, Nathan Marston, Erik Roth. *McKinsey Quarterly*, April 2015. Pages 1–10.
- ISO. (2020). *ISO 56000:2020 Innovation Management — Fundamentals and Vocabulary*. International Organization for Standardization.
- ISO. (2019). *ISO 56002:2019 Innovation Management — Innovation Management System — Guidance*. International Organization for Standardization.
- Collan, M., Fullér, R., & Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." *Journal of Applied Mathematics and Decision Sciences*, Article ID 238196. Pages 1–10.
- Cooper, R.G., Desai, M., Green, L., & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." *Research-Technology Management* 67:1, 55–66. Full paper. (IRI benchmark data used throughout.)
- Cooper, R.G. (2024). "The 5th Generation Stage-Gate Idea-to-Launch Process." *IEEE Engineering Management Review* 50(4). (Framework context for Stage-Gate as organizational innovation system.)

---

## Related Reports

- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — ISO 56001:2024 certifiable standard and ISO 56008 measurement framework update the ISO content in this report
- [R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md) — detailed R&D metrics, balanced scorecard for R&D, and ISO 56000 vocabulary definitions
- [Consulting Reports Survey](11-consulting-reports-survey.md) — McKinsey, BCG, Bain, and Kearney innovation frameworks with benchmarks that complement the Eight Essentials
- [Portfolio Management](04-portfolio-management.md) — McKinsey "Choose" essential operationalized through strategic buckets and portfolio ranking
- [Framework Gap Analysis](12-framework-gap-analysis.md) — identifies which innovation frameworks PrismOS covers vs. gaps to fill
- [Competitive Landscape](23-competitive-landscape-2025-2026.md) — ITONICS and competitor platforms that implement innovation framework features
- [Fuzzy Pay-Off Analysis](16-fuzzy-payoff-analysis.md) — FPOM as a real-options valuation tool referenced in the innovation finance context
