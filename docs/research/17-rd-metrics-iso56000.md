# R&D Metrics & ISO 56000 Research Findings

**Date**: 2026-03-26
**Sources**: Fu 2024 (IJARBSS), McKinsey Quarterly 2018, Kerssens-van Drongelen 1999 (R&D Management), ISO 56000:2020, Edgewater Capital Partners ECP 2024

## Context

PrismOS currently tracks: PRISM Score, Ps%, ECV, Productivity Index, NPVI, Strategic Buckets (target vs actual), Stage Funnel, Innovation Type allocation.

---

## Key Findings

### 1. Missing Metrics R&D Directors Actually Use

From Kerssens-van Drongelen (1999) balanced scorecard survey of 44 R&D-active companies, the most-used metrics by organizational level were:

**Internal Business Perspective** (used by 25–74% of companies):
- Speed to market / time-to-market (TTM): current TTM vs. reference TTM
- Agreed milestones/objectives met (74% team, 25% dept)
- No. of projects/products completed (63% dept, 50% company)
- Efficiency / keeping within budget (26% team, 25% dept)
- Quality of output/rework count
- Technology/design re-use rate

**Financial Perspective** (used by 11–28% of companies):
- % of sales from new products (28% company level)
- Expected or realized IRR/ROI (11% team, 13% dept)
- Market share gained due to R&D (13% dept)

**Innovation & Learning Perspective** (notably underused at team level):
- No. of patents per $ spent on R&D
- % of budget on basic vs. applied research
- % of projects in cooperation with third parties
- % of project evaluation ideas applied in new projects

**Customer Perspective**:
- Customer satisfaction / market response (21% team, 25% dept, 33% company)
- R&D hit rate: % of customer-driven projects (5% team)
- % of products succeeding in market

**From McKinsey (2018) — Two underused portfolio-level metrics**:
- **RDP (R&D-to-Product Conversion)**: New product sales / R&D spend as % of sales. Measures how efficiently R&D dollars convert to new-product revenue.
- **NPM (New-Products-to-Margin Conversion)**: Gross margin % / new product sales %. Measures whether new products drive margin uplift.
- McKinsey finding: most companies over-index on activity metrics (patents, pipeline counts) and under-index on returns.

**From Fu 2024** — additional indicators used in literature:
- R&D intensity (R&D spend / revenue) — benchmarkable against industry peers
- Return on R&D Investment (RORI)
- Revenue from New Products (RNP)
- Technology Readiness Level (TRL) — European Commission standard for tracking project advancement
- Time to market as a proxy for agility
- Knowledge creation metrics (publications, prototypes, patent citations)
- Collaboration metrics (% projects with external partners)
- Risk assessment accuracy

**What PrismOS is missing** (gap analysis vs. current tracking):

| Missing Metric | Category | Priority |
|-|-|-|
| Time-to-Market (actual vs. reference) | Speed | High |
| % Sales from New Products | Financial | High |
| R&D Intensity (spend/revenue) | Financial | High |
| RDP Conversion (McKinsey) | Financial | High |
| NPM Conversion (McKinsey) | Financial | Medium |
| R&D Hit Rate (% customer-driven projects succeeding) | Customer | High |
| Milestone/Gate on-time rate | Process | Medium |
| Budget variance (actual vs. planned) | Process | Medium |
| TRL distribution across portfolio | Technical | Medium |
| % Projects with external partners | Collaboration | Low |
| Patent count / IP output | Innovation | Low |

---

### 2. ISO 56000:2020 Innovation Management — Key Concepts for PrismOS

ISO 56000 is a vocabulary/fundamentals standard (not a metrics standard per se — ISO 56002 covers the management system, ISO TR 56004 covers assessment). Key ISO 56000 concepts that imply measurement needs:

**Performance terms (Section 3.7)**:
- **performance** (3.7.1): measurable result; can be quantitative or qualitative
- **effectiveness** (3.7.4): extent to which planned activities are realized and results achieved
- **efficiency** (3.7.3): relationship between result achieved and resources used
- **innovation objective** (3.3.3.1): must be set consistent with innovation strategy and policy

**Assessment terms (Section 3.8)** — these map directly to dashboard requirements:
- **monitoring** (3.8.1): determining status of a system, process, or activity
- **measurement** (3.8.2): process to determine a value
- **evaluation** (3.8.3): determining suitability, adequacy, effectiveness
- **audit** (3.8.4): systematic, independent, documented process for obtaining evidence

**Innovation strategy (3.3.4.1)** specifies that results "will be monitored, measured, evaluated, protected, communicated and documented" — implying all PrismOS projects need defined success metrics at intake.

**Innovation portfolio (3.6.2)**: ISO explicitly defines portfolio as the unit of management, confirming Strategic Buckets + portfolio-level KPIs are the right framing.

**8 Innovation Management Principles** (Section 4.3) that imply measurement:
1. Realization of value — track value delivered, not just activity
2. Future-focused leaders — track forward-looking (pipeline) metrics
3. Strategic direction — portfolio vs. strategy alignment (PrismOS already does this)
4. Culture — qualitative/survey metrics
5. Exploiting insights — track idea conversion rate
6. Managing uncertainty — track risk metrics, TRL
7. Adaptability — track portfolio rebalancing frequency
8. Systems approach — integrated scorecard, not siloed metrics

**ISO implication for PrismOS**: The standard validates that strategic alignment (Principle 3) and value realization (Principle 1) are the top-priority measurement areas. PrismOS covers alignment well; value realization (financial returns, TTM, hit rate) needs strengthening.

---

### 3. Time Buckets for R&D — What They Are and Should PrismOS Support Them?

**Source**: Edgewater Capital Partners (ECP 2024) — best practices for industrial R&D in high-performance materials businesses (directly relevant to specialty materials R&D).

**What time buckets are**: A structured allocation of researcher/team time across defined activity categories, tracked at 15–30 minute granularity. ECP's recommended bucket structure and target percentages for a materials R&D scientist:

| Bucket | Target % | Description |
|-|-|-|
| Project work | 40% | Lit review, IP review, hypothesis development, experimental design, experimentation, data analysis, report writing |
| Customer support | 20% | Remote, at-customer, at-company (3 sub-types) |
| Sales support | 10% | Helping sales understand technology |
| Manufacturing support | 10% | Troubleshooting, Kaizen, process window definition |
| Admin | 10% | Meetings, training, HR |
| Professional growth | 5% | Conferences, webinars, seminars |
| Unstructured / exploratory | 5% | "Play with any idea" |

**Key ECP insight**: Time buckets are the operational link between strategic bucket allocations (% of portfolio by type) and actual resource deployment. Without time tracking by bucket, strategic bucket targets are aspirational only.

**Should PrismOS support time buckets?**

Yes — there is a clear gap between PrismOS's current Strategic Buckets view (project-level allocation by innovation type) and actual resource utilization. Time buckets address:
1. Whether actual researcher time matches the portfolio's strategic intent
2. Overhead vs. project time ratio (scope creep detection)
3. Customer-facing vs. internal work balance
4. Exploratory ("play") time — a leading indicator of long-term innovation health

ECP explicitly warns against scope creep and unapproved activities pulling researchers away from project work.

---

### 4. Dashboard KPIs to Add

From Kerssens-van Drongelen Figure 2 (R&D Balanced Scorecard — empirically derived from 44 companies):

**Financial perspective KPIs**:
- PV of R&D accomplishments / R&D expenditure
- % of sales from new products
- Market share gained due to R&D

**Customer perspective KPIs**:
- Score on customer satisfaction audit
- % of customer-driven projects
- R&D hit rate (% projects successfully implemented)
- % of projects terminated before implementation (kill rate — a health metric)

**Internal business perspective KPIs**:
- Speed-to-market: current TTM / reference TTM
- Rate of re-use of standard designs/proven technology
- Sum of revised project durations / sum of planned durations (schedule adherence)
- Number of times rework required

**Innovation & learning perspective KPIs**:
- No. of patentable discoveries per $ spent on R&D
- % of budget on basic vs. applied research
- % of projects in cooperation with third party
- % of project evaluation ideas applied in new projects

---

## Recommendations for PrismOS

### Quick Wins (Low effort, high value — add to existing views)

1. **Time-to-Market tracker**: Add TTM field to project records. Display current TTM vs. reference TTM on portfolio dashboard.
2. **On-time gate rate**: % of stage-gate reviews completed on schedule. Already have stage funnel; just need date tracking.
3. **Budget variance**: Actual spend vs. planned spend per project. Feeds into Productivity Index refinement.
4. **R&D Hit Rate widget**: % of launched projects that meet commercial success criteria (define at project close). Shows on portfolio health card.
5. **Kill rate**: % of projects terminated before commercialization. A healthy portfolio kills ~30–50% of projects; too low = zombie projects.

### Medium Effort (New data inputs required)

6. **RDP Conversion metric** (McKinsey): Requires linking to revenue data. Formula: new product sales % / R&D spend %. Best as a portfolio-level annual KPI.
7. **% Sales from New Products**: Requires CRM/finance data linkage. High-value boardroom metric.
8. **R&D Intensity**: R&D spend / total revenue. Benchmarkable against specialty chemicals/materials industry (typically 2–5%).
9. **TRL Dashboard**: Add TRL field (1–9 scale) to projects. Display TRL distribution as a heatmap across the portfolio. Visualizes technical maturity of pipeline.
10. **Time Bucket Reporting**: Add lightweight time-tracking by bucket (project, customer support, sales support, manufacturing, admin, growth, exploratory). Display as actual vs. target allocation per person/team.

### Roadmap (Strategic additions, complex data model changes)

11. **NPM Conversion** (McKinsey): Gross margin % on new products. Requires product P&L data from ERP/finance system.
12. **Innovation Balanced Scorecard view**: Four-quadrant Kaplan-Norton style view (Financial / Customer / Internal / Learning) mapped to PrismOS data, per ISO 56000 Principle 1 (value realization).
13. **IP Output tracker**: Patents filed, granted, citations. Connect to IP management system.
14. **External collaboration %**: Track partner-involved projects as % of active portfolio. Supports ISO 56000 open innovation concepts.
15. **Portfolio rebalancing history**: Track changes in Strategic Bucket allocations over time to demonstrate Adaptability (ISO Principle 7).

---

## Source Notes

| Source | Key Contribution |
|-|-|
| Fu et al. 2024 (IJARBSS v14i1) | Comprehensive taxonomy of R&D success indicators; R&D intensity, RORI, TRL, collaboration metrics |
| McKinsey Quarterly (Aase, Roth, Swaminathan 2018) | RDP and NPM conversion metrics; warning against over-indexing on activity metrics |
| Kerssens-van Drongelen & Bilderbeek 1999 (R&D Management 29:1) | Empirical survey of 44 companies; balanced scorecard for R&D; effectiveness criteria |
| ISO 56000:2020 | Vocabulary/fundamentals standard; performance/assessment terms; 8 management principles |
| ECP 2024 (Edgewater Capital Partners) | Time bucket best practices for industrial materials R&D; target % by activity category |

---

## Related Reports

- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — updates this report with ISO 56001:2024 (certifiable standard), ISO 56008:2024 (measurement framework), and ISO 56000:2025 revision
- [Innovation Frameworks](07-innovation-frameworks.md) — ISO 56002 and McKinsey Eight Essentials context for the metrics framework
- [Portfolio Management](04-portfolio-management.md) — portfolio-level KPIs (NPVI, kill rate, pipeline load ratio) that the metrics here extend
- [Consulting Reports Survey](11-consulting-reports-survey.md) — McKinsey RDP/NPM conversion metrics and IRI Technology Value Pyramid benchmarks
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — PDMA NPPM success criteria overlap with ISO 56008 measurement categories
- [Dataviz Best Practices](06-dataviz-best-practices.md) — visualization guidelines for the KPI dashboard recommended here
- [ECV Financial Models](02-ecv-financial-models.md) — ECV and PI are ISO 56008-aligned portfolio outcome measurements
- [Literature Pass, 2026-12](31-literature-pass-2026-12.md) — the 30-50% kill-rate band above has no source and sits above PDI/APQC's 20.3% average; replaced in the app by a kill rate split where Development starts
