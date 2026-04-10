# Resource Allocation & Capacity Planning

> Synthesized from Report 25. Last updated: 2026-04-10.

## Summary

R&D resource allocation planning uses FTE-based capacity models to match researcher supply against project demand, preventing pipeline gridlock -- the condition where too many active projects compete for too few skilled people. Cooper, PDMA, and IRI research converge on a single insight: the binding constraint in R&D is skilled researcher time, not capital. 53% of IRI firms report serious pipeline gridlock, with most running 2-3x more active projects than their resources can support. The cure is explicit capacity analysis using the Pipeline Load Ratio (PLR), strategic bucket resource enforcement via Productivity Index force-ranking, and time-bucket tracking (ECP 2024) to close the loop between strategic intent and actual researcher behavior.

PrismOS implements resource allocation as a Phase 4 feature set, progressing from flat FTE demand per project (Phase 4A) through strategic bucket integration and time-bucket tracking (Phase 4B) to stage-aware capacity planning (Phase 4C) and multi-constraint ILP optimization (Phase 5).

## Key Facts

- **FTE-based planning is the canonical R&D approach** -- people are the binding constraint, not budget
- **Pipeline Load Ratio (PLR)** = Total FTE Demand / Total FTE Supply; healthy range is 0.80-1.00; best firms target ~0.85
- **53% of IRI firms report pipeline gridlock**; only 11% use PI for resource-aware ranking
- **Best firms run 3.5 active projects per FTE** vs. 5.2 at average firms -- yielding a 12:1 productivity advantage
- **Best firms kill 44% of projects** before launch (vs. 22% at average firms)
- **Time-bucket tracking** (ECP 2024): researchers report time across 7 activity categories; project work is typically only 40-45% of total time
- **Effective FTEs** = Headcount x Utilization Rate (85-90%) x Project-Work Fraction (40-60%)
- **Three-level planning hierarchy** (Hans 2007): strategic (annual) -> tactical (quarterly) -> operational (weekly); PrismOS targets strategic + tactical
- **Cooper allows up to 10% bucket reallocation** flexibility at portfolio reviews

## Details

### FTE Capacity Model

The fundamental capacity equation:

```
Available FTEs (effective) = Headcount x Utilization Rate x Project-Work Fraction
```

Example: 10 chemists x 0.87 utilization x 0.45 project-work fraction = 3.9 effective FTEs.

FTE planning exposes skill-type bottlenecks invisible in cost-based planning. A company may have $5M in budget but only 2 regulatory affairs specialists -- the budget is not the binding constraint.

### Pipeline Load Ratio (PLR)

```
PLR = Total Resource Demand (all active projects) / Total Resource Supply (available FTEs)
```

| PLR Value | Interpretation | Action |
|-----------|---------------|--------|
| < 0.8 | Under-loaded -- idle capacity | Consider approving more projects |
| 0.8-1.0 | Healthy load | Monitor; no action needed |
| 1.0-1.3 | Overloaded -- projects under-resourced | Hold lower-PI projects |
| > 1.3 | Severe gridlock | Force-rank and hold/kill until PLR < 1.0 |

IRI benchmark: best firms maintain PLR ~ 0.85; average firms run at PLR ~ 1.4.

A simpler proxy: if active projects per R&D FTE exceeds 5, flag as "likely gridlocked."

### Stage-Aware Demand

Resource demand varies significantly by stage:

| Stage | Typical FTE Demand | Duration |
|-------|--------------------|----------|
| Discovery / Scoping | 0.2-0.5 FTE | 2-4 months |
| Business Case | 0.5-1.0 FTE | 2-3 months |
| Development | 2-5 FTE | 6-18 months |
| Testing & Validation | 1-3 FTE | 3-6 months |
| Launch | 0.5-1.0 FTE | 2-4 months |

Stage-aware PLR: `PLR = SUM(projects_in_stage x typical_FTE_per_stage) / Available FTEs`

Probabilistic adjustment (Solak 2010): discount future-stage demand by cumulative gate pass rates to avoid over-provisioning.

### Time-Bucket Tracking (ECP 2024)

ECP's recommended activity buckets for industrial R&D:

| Bucket | Target % |
|--------|----------|
| Project work | 40% |
| Customer support | 20% |
| Sales support | 10% |
| Manufacturing support | 10% |
| Admin | 10% |
| Professional growth | 5% |
| Unstructured / exploratory | 5% |

Key metrics from time-bucket data:
- **Effective project FTEs** = Headcount x actual project-work %
- **Scope creep indicator**: actual customer/manufacturing support % vs. target
- **Innovation health**: actual unstructured/exploratory % (leading indicator of future innovation output)

Implementation tiers: Tier 1 (weekly % estimate, 5 min/week) -> Tier 2 (daily hours, 5 min/day) -> Tier 3 (15-30 min intervals). Start at Tier 1.

### Cooper's Force-Ranking Method

1. Compute PI = ECV / Resources Remaining for every active project
2. Force-rank all projects by PI (highest first)
3. Walk down the list, accumulating resource demand
4. When cumulative demand exceeds available FTEs, draw a line
5. Projects above: Go (fully resourced); below: Hold (revisited at next review)

Within strategic buckets: repeat force-ranking within each bucket using the bucket's allocation as the constraint.

Gates must include explicit resource commitment -- "Go without resources" equals "Hold" (Cooper's "hollow gates" anti-pattern).

### Capacity Dashboard KPIs

**Primary KPIs (always visible):**

| KPI | Formula | Target |
|-----|---------|--------|
| Pipeline Load Ratio | Total demand FTEs / Total supply FTEs | 0.80-1.00 |
| Projects per FTE | Active project count / Total effective FTEs | < 4.0 |
| Resource Utilization | Allocated FTEs / Available FTEs | 75-90% |
| Strategic Bucket Adherence | Actual allocation % - Target % per bucket | < 5% deviation |

**Drill-down KPIs:** Demand by Stage (stacked bar), Bottleneck Resource (ranked list), Time-Bucket Actual vs. Target (radar chart), Effective FTE Trend (line chart), Scope Creep Indicator (trend arrow).

**Portfolio views:** Pipeline Loading Chart (stacked area, demand vs. capacity over time), Resource Pool Heatmap (roles x time periods, color-coded), Strategic Bucket Resource Balance (actual vs. target FTEs per bucket), What-If Scenario Impact (resource feasibility check when adding/removing projects).

### Data Model Recommendations

New TypeScript interfaces for PrismOS Phase 4:

- **ResourcePool** -- skill/role category with headcount, utilization rate, project-work fraction, cost per FTE, derived effective FTEs
- **ProjectResourceDemand** -- per-project, per-resource-pool, per-stage FTE demand with duration and total person-months
- **TimeBucketEntry** -- per-researcher weekly time allocation across 7 activity categories
- **TimeBucketTargets** -- organization-level target percentages per activity bucket
- **CapacitySnapshot** -- point-in-time supply vs. demand per resource pool with PLR and status classification

Extensions to existing types: `Project.resourceDemands[]` and `ProjectFinancials.resourcesByPool`.

### IRI Benchmarks: Resource Allocation by Innovation Type

| Innovation Type | IRI Average | Best Firms |
|----------------|-------------|------------|
| Breakthrough / new-to-world | 13% | 18% |
| New product lines | 20% | 25% |
| Significant improvements | 18% | 15% |
| Minor modifications | 17% | 12% |
| Cost reductions | 17% | 10% |
| Platform / technology | 15% | 20% |

Best firms allocate more to breakthrough and platform work, less to minor modifications and cost reductions.

## PrismOS Implementation Status

| Feature | Status | Phase |
|---------|--------|-------|
| ResourcePool type + Zod schema | Not started | 4A |
| Flat per-project FTE demand | Not started | 4A |
| PLR calculation + gridlock detection | Not started | 4A |
| Capacity dashboard page (`/app/resources/`) | Not started | 4A |
| PLR gauge, projects-per-FTE card, utilization bars | Not started | 4A |
| Resource feasibility check in scenario optimizer | Not started | 4A |
| Strategic bucket resource tracking (actual vs. target) | Not started | 4B |
| Time-bucket entry form (Tier 1 weekly self-report) | Not started | 4B |
| Time-bucket dashboard (radar chart, scope creep trend) | Not started | 4B |
| Per-stage resource profiles | Not started | 4C |
| Pipeline loading chart (stacked area) | Not started | 4C |
| Resource pool heatmap | Not started | 4C |
| Probabilistic demand adjustment (gate pass rates) | Not started | 4C |
| HiGHS WASM ILP solver integration | Not started | 5 |
| Multi-constraint portfolio optimization | Not started | 5 |
| Monte Carlo + resource constraints integration | Not started | 5 |

## Sources

- [Report 25 -- R&D Resource Allocation & Capacity Planning](../25-resource-allocation-capacity-planning.md) (primary)
- [Report 04 -- Portfolio Management](../04-portfolio-management.md) -- pipeline gridlock framework, strategic buckets, IRI benchmarks
- [Report 17 -- R&D Metrics & ISO 56000](../17-rd-metrics-iso56000.md) -- time-bucket tracking (ECP 2024), balanced scorecard KPIs
- [Report 21 -- Portfolio Optimization Algorithms](../21-portfolio-optimization-algorithms.md) -- ILP, NSGA-II for resource-constrained selection
- [Report 15 -- PDMA Handbook Insights](../15-pdma-handbook-insights.md) -- pipeline gridlock indicator, resource fit score
- Cooper & Edgett (2001-2024) -- FTE-based planning, PI force-ranking, strategic buckets
- ECP 2024 -- Time-bucket tracking methodology
- IRI Benchmarks (2020/2024) -- Resource utilization benchmarks, best-vs-rest analysis
