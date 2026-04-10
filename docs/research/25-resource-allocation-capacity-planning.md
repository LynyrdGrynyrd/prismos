# R&D Resource Allocation & Capacity Planning

**Report 25** | Date: 2026-04-10 | Status: Complete

> Research foundation for PrismOS Phase 4 "Resource allocation dashboard" — covering FTE-based planning models, pipeline capacity analysis, time-bucket tracking, strategic bucket resource allocation, resource-constrained optimization, and capacity dashboard KPI design.

---

## Executive Summary

PrismOS's roadmap identifies "Resource allocation dashboard" as a Phase 4 feature: capacity planning with researcher FTEs × project resource demand, pipeline gridlock quantification, time-bucket tracking per ECP (2024) best practices, and strategic bucket targets vs. actual researcher time. Report 12 (framework gap analysis) flagged this as a research gap. This report fills that gap with a comprehensive survey of R&D resource planning models, benchmarks, and implementation recommendations.

**Key findings**:

1. **FTE-based planning is the canonical R&D approach.** Cooper, PDMA, and IRI research all recommend planning in person-days/FTEs rather than cost. The binding constraint in R&D is skilled researcher time, not capital.

2. **53% of IRI firms report pipeline gridlock** — too many projects for available resources. The cure is explicit resource capacity analysis: total FTE supply vs. aggregate project demand. Most firms skip this step.

3. **Time-bucket tracking (ECP 2024) provides the operational link** between strategic portfolio intent and actual resource deployment. Without it, strategic bucket targets are aspirational only.

4. **Resource-constrained optimization is computationally tractable** for PrismOS's scale (50–100 projects). The current greedy-by-PI optimizer captures 92–98% of optimal value; adding multi-constraint ILP adds 2–8% improvement and catches skill-type bottlenecks.

5. **Three-level planning hierarchy** (Hans 2007): strategic (annual bucket targets) → tactical (quarterly project-level resource assignment) → operational (weekly individual assignment). PrismOS should implement the strategic and tactical levels; operational is out of scope.

---

## 1. R&D Resource Allocation Models

### 1.1 FTE-Based Planning (Cooper's Canonical Method)

Cooper and Edgett's recommended approach is FTE-based resource planning, where the unit of capacity is the person-day or person-month, not the dollar.

**Why FTE over cost?**
- R&D is labor-intensive — people are the binding constraint, not equipment or materials
- FTE tracking exposes skill-type bottlenecks invisible in cost-based planning (e.g., "we have budget for 3 more projects but only 1 available polymer chemist")
- Cost conflates seniority with capacity: one $200K/yr senior researcher ≠ two $100K/yr junior researchers in output

**The FTE Capacity Equation**:
```
Available FTEs (effective) = Headcount × Utilization Rate × Project-Work Fraction
```

Where:
- **Headcount** = total R&D staff by role/skill type
- **Utilization Rate** = fraction of paid time available for work (excluding PTO, holidays) — typically 85–90%
- **Project-Work Fraction** = fraction of available time spent on project work vs. overhead — typically 40–60% per ECP (2024) benchmarks

Example: 10 chemists × 0.87 utilization × 0.45 project-work fraction = 3.9 effective FTEs for project work.

### 1.2 Cost-Based Planning

Cost-based planning uses dollar budgets as the resource constraint:
- **Total R&D budget** allocated across projects
- **Blended cost rate** per role (salary + benefits + overhead) converts FTEs to dollars
- PI = ECV / Resources Remaining (in dollars)

**When cost-based works**: For executive-level portfolio decisions where the question is "how much total R&D investment?" rather than "do we have enough people with the right skills?"

**When it fails**: When skill-type mismatches exist. A company may have $5M in R&D budget and only 2 regulatory affairs specialists — the budget is not the binding constraint.

### 1.3 Time-Bucket Planning (ECP 2024)

Time-bucket tracking allocates researcher time across activity categories, creating a granular view of where R&D hours actually go. ECP's recommended bucket structure for industrial R&D:

| Bucket | Target % | Description |
|--------|----------|-------------|
| Project work | 40% | Core R&D activities (lit review, experimentation, analysis, reporting) |
| Customer support | 20% | Technical support for customers |
| Sales support | 10% | Technology explanation for sales team |
| Manufacturing support | 10% | Troubleshooting, process optimization |
| Admin | 10% | Meetings, training, HR |
| Professional growth | 5% | Conferences, webinars, continuing education |
| Unstructured / exploratory | 5% | Free exploration ("play with any idea") |

**The critical insight**: Time buckets are the operational link between portfolio strategy and resource reality. If strategic buckets say "40% of R&D to new products" but time-bucket data shows researchers spending 25% on project work and 35% on customer support, the strategy is not being executed.

**Key metrics from time-bucket data**:
- **Effective project FTEs** = Headcount × actual project-work %
- **Scope creep indicator**: actual customer/manufacturing support % vs. target
- **Innovation health**: actual unstructured/exploratory % (leading indicator; decline predicts future innovation output drop)
- **Overhead ratio**: actual admin % vs. target

### 1.4 Model Comparison

| Dimension | FTE-Based | Cost-Based | Time-Bucket |
|-----------|-----------|------------|-------------|
| Unit of measure | Person-days/months | Dollars | Hours by activity category |
| Granularity | Per project, per role | Per project, aggregate | Per person, per activity |
| Captures skill bottlenecks | Yes | No | Yes (indirectly) |
| Complexity | Medium | Low | High (requires time tracking) |
| Cooper endorsement | Primary recommendation | Acceptable for executive view | Not addressed by Cooper; ECP best practice |
| PrismOS priority | Phase 4 core | Phase 4 alternative view | Phase 4 optional, Phase 5 full |

**Recommendation**: PrismOS should implement FTE-based planning as the primary model, with cost-based as a derived view (FTEs × blended rate). Time-bucket tracking should be an optional module — it requires organizational buy-in for time reporting.

---

## 2. Pipeline Capacity Planning: Quantifying Gridlock

### 2.1 The Gridlock Problem

Pipeline gridlock occurs when the aggregate resource demand of all active projects exceeds available R&D capacity. Cooper's research (IRI 2020/2024) quantifies the problem:

- **53%** of IRI businesses report a serious resourcing issue
- Only **18%** rate themselves proficient at balancing projects and resources
- The consequence: every project is under-resourced, cycle times stretch 30–50%, market windows close
- Cooper's estimate: most firms have **2–3× more active projects** than their resources can support

### 2.2 The Pipeline Load Ratio

The core gridlock metric is the Pipeline Load Ratio (PLR):

```
PLR = Total Resource Demand (all active projects) / Total Resource Supply (available FTEs)
```

| PLR Value | Interpretation | Action |
|-----------|---------------|--------|
| < 0.8 | Under-loaded — idle capacity | Consider approving more projects or reassigning resources |
| 0.8–1.0 | Healthy load — projects are adequately resourced | Monitor; no action needed |
| 1.0–1.3 | Overloaded — projects are under-resourced | Review portfolio; consider holding lower-PI projects |
| > 1.3 | Severe gridlock — significant schedule slip expected | Force-rank and hold/kill projects until PLR < 1.0 |

**IRI benchmark**: Best-performing firms maintain PLR ≈ 0.85 (slight under-loading to absorb surprises). Average firms run at PLR ≈ 1.4.

### 2.3 Projects-Per-FTE Heuristic

A simpler proxy for gridlock:

| Metric | Best Firms | Average Firms |
|--------|-----------|---------------|
| Active projects per R&D FTE | 3.5 | 5.2 |

If projects-per-FTE exceeds 5, flag as "likely gridlocked." This heuristic requires no detailed project resource estimates — just a headcount and a project count.

### 2.4 Stage-Aware Capacity Planning

Resource demand is not uniform across stages. A typical R&D project has a demand profile:

| Stage | Typical FTE Demand | Duration |
|-------|-------------------|----------|
| Discovery / Scoping | 0.2–0.5 FTE | 2–4 months |
| Business Case | 0.5–1.0 FTE | 2–3 months |
| Development | 2–5 FTE | 6–18 months |
| Testing & Validation | 1–3 FTE | 3–6 months |
| Launch | 0.5–1.0 FTE | 2–4 months |

**Implication**: A portfolio with 15 projects in Development and 5 in Scoping has vastly different resource demand than one with 5 in Development and 15 in Scoping — even though both have 20 active projects.

**Stage-aware PLR**:
```
PLR = Σ (projects_in_stage × typical_FTE_per_stage) / Available FTEs
```

This is the minimum viable capacity planning calculation for PrismOS Phase 4.

### 2.5 Probabilistic Demand Adjustment (Solak 2010)

Solak's endogenous uncertainty model notes that not all active projects will survive to resource-heavy stages. If the average gate pass rate is 70%, expected demand at Stage 3 is:

```
Expected Stage 3 demand = projects_at_Stage_1 × 0.70² × FTE_per_Stage_3_project
```

This probabilistic adjustment avoids over-provisioning for stages that most projects never reach. It connects naturally to PrismOS's Monte Carlo ECV simulation (Report 21).

---

## 3. Cooper/Edgett on Resource Allocation

### 3.1 The Three-Legged Stool

Cooper and Edgett describe portfolio management as a three-legged stool:
1. **Value maximization** — ECV, PI ranking
2. **Balance** — Strategic Buckets, bubble diagrams
3. **Strategic alignment** — bucket targets reflecting corporate strategy

Resource allocation is the mechanism that makes all three operational. Without explicit resource planning, value maximization is theoretical, balance is aspirational, and strategic alignment is rhetorical.

### 3.2 Cooper's Force-Ranking Method

1. Compute PI = ECV / Resources Remaining for every active project
2. Force-rank all projects by PI (highest first)
3. Walk down the ranked list, accumulating resource demand
4. When cumulative demand exceeds total available FTEs, draw a line
5. Projects above the line: Go (fully resourced)
6. Projects below the line: Hold (not Kill — revisited at next portfolio review)

**Within Strategic Buckets**: Repeat the force-ranking within each bucket, using the bucket's resource allocation (not the total) as the constraint. This ensures strategic balance is maintained even when value-maximization alone would over-invest in one bucket.

### 3.3 Gates as Resource Commitment Points

Cooper emphasizes that a "Go" decision at a gate must include an explicit resource commitment — specific people assigned to the project for the next stage. A "Go without resources" is equivalent to a "Hold" and should be recorded as such. Gates without resource commitment are "hollow gates" and are a primary cause of gridlock.

### 3.4 The Portfolio Review Rhythm

Cooper recommends quarterly portfolio reviews plus gate reviews for individual projects:

| Review Type | Frequency | Focus | Resource Decision |
|-------------|-----------|-------|------------------|
| Portfolio Review | Quarterly | All active projects ranked | Rebalance resources across projects; hold/kill under-performers |
| Gate Review | Per project, per stage | Individual project merit | Go (commit resources), Hold (no resources), Kill (release resources), Recycle (send back) |
| Strategic Bucket Review | Annually | Bucket targets | Adjust % allocation across buckets for next fiscal year |

---

## 4. IRI Benchmarks on R&D Resource Utilization

### 4.1 Adoption of Resource-Aware Methods

From the IRI 2020/2024 study:

| Method | % of IRI Firms Using |
|--------|---------------------|
| Financial model (NPV/ECV) for project selection | 86% |
| Strategic Buckets for resource allocation | 79% |
| Formal portfolio management system | 50% |
| Scoring models for prioritization | 43% |
| **Productivity Index for resource-aware ranking** | **11%** |

**Key gap**: 79% of firms use Strategic Buckets (setting allocation targets) but only 11% use PI (the mechanism for enforcing those targets at the project level). This is the gap PrismOS can address: connecting strategic intent (buckets) to project-level resource decisions (PI ranking).

### 4.2 Resource Allocation by Innovation Type

| Innovation Type | IRI 2020 Average | "Best" Firms | Recommended Target |
|----------------|-----------------|-------------|-------------------|
| Breakthrough / new-to-world | 13% | 18% | 10–15% |
| New product lines | 20% | 25% | 20–25% |
| Significant improvements | 18% | 15% | 15–20% |
| Minor modifications | 17% | 12% | 10–15% |
| Cost reductions | 17% | 10% | 10–15% |
| Platform / technology | 15% | 20% | 15–20% |

**Best firms allocate more to breakthrough and platform work** and less to minor modifications and cost reductions. This directly informs Strategic Bucket target recommendations.

### 4.3 Performance Impact of Resource Focus

Cooper's best-vs-rest analysis (IRI 2020):
- **Best firms**: fewer projects, each fully resourced → 12:1 productivity advantage
- **Best firms kill 44% of projects** before launch (vs. 22% at average firms)
- **Best firms average 3.5 active projects per R&D FTE** (vs. 5.2 at average firms)
- The productivity gap is largely explained by resource focus, not R&D talent or budget size

---

## 5. ECP Time-Bucket Tracking Methodology

### 5.1 What It Is

Time-bucket tracking (ECP 2024) is a structured method for recording how researchers allocate their time across defined activity categories. It was developed specifically for industrial R&D in high-performance materials businesses (directly relevant to specialty chemicals, polymers, and advanced materials).

### 5.2 Implementation Tiers

| Tier | Granularity | Method | Friction | Accuracy |
|------|-------------|--------|----------|----------|
| 1 (Minimal) | Weekly % estimate | Self-reported survey (5 min/week) | Very low | Low-medium |
| 2 (Standard) | Daily hours by bucket | End-of-day time entry (5 min/day) | Low | Medium |
| 3 (Detailed) | 15–30 min intervals | Continuous time tracking tool | Medium-high | High |

**ECP recommendation**: Start at Tier 1 (weekly self-report) to establish baseline and gain organizational buy-in. Escalate to Tier 2 once the value of time data is demonstrated. Tier 3 is only needed for organizations with severe utilization problems.

### 5.3 Connecting Time Buckets to Strategic Buckets

The integration path:

```
Strategic Buckets (portfolio level)
  → "40% of R&D budget to new products"
    → Translates to: 40% × total effective project FTEs = X FTEs allocated to new products

Time Buckets (individual level)
  → Researchers report: 45% project work, 20% customer support, ...
    → Effective project FTEs = headcount × 0.45

Capacity Verification:
  → Do the effective project FTEs assigned to "new products" match the strategic target?
  → If not: either the strategy or the behavior must change
```

This loop — strategic intent → resource allocation → time tracking → verification — is the core of the resource allocation dashboard.

### 5.4 Key Warnings from ECP

1. **Do not punish low project-work percentages** — customer support is valuable; the goal is awareness, not maximizing a ratio
2. **Protect exploratory time** — the 5% "play" bucket is a leading indicator of innovation health
3. **Watch for scope creep** — gradual increases in customer/manufacturing support signal that R&D is being pulled away from project work
4. **Track trends, not snapshots** — a single week's data is noisy; rolling 4-week averages are actionable

---

## 6. Strategic Bucket Resource Allocation

### 6.1 Translating Strategy into FTE Assignments

The process for converting strategic bucket targets into project-level resource decisions:

**Step 1: Define resource pools**
```
Total R&D headcount: 25 researchers
Utilization rate: 87% (paid time available for work)
Project-work fraction: 45% (from time-bucket baseline)
Effective project FTEs: 25 × 0.87 × 0.45 = 9.8 FTEs
```

**Step 2: Set strategic bucket targets**
```
Breakthrough innovation: 15% → 1.5 FTEs
New product lines: 25% → 2.4 FTEs
Improvements: 20% → 2.0 FTEs
Cost reductions: 15% → 1.5 FTEs
Platform/technology: 25% → 2.4 FTEs
```

**Step 3: Rank projects within each bucket by PI**
```
Breakthrough bucket (1.5 FTEs available):
  Project A: PI=3.2, needs 0.8 FTE → Go (0.7 FTEs remaining)
  Project B: PI=2.1, needs 1.2 FTE → Hold (exceeds remaining capacity)
```

**Step 4: Compare actual vs. target allocation**
Dashboard shows: actual FTEs deployed per bucket vs. target. Deviations are flagged. Quarterly portfolio review adjusts assignments.

### 6.2 The "Bucket Overflow" Problem

When one bucket has more high-PI projects than its allocation can fund, and another bucket has unused capacity, a tension arises:
- **Strict bucket adherence**: Leave capacity unused in the under-subscribed bucket; hold high-PI projects in the over-subscribed bucket
- **Flexible reallocation**: Transfer unused capacity from under-subscribed buckets to over-subscribed ones
- **Cooper's recommendation**: Allow up to 10% reallocation flexibility between buckets at portfolio reviews; maintain discipline on the 90% allocation

---

## 7. Resource-Constrained Portfolio Optimization

### 7.1 Current State in PrismOS

PrismOS's `optimizePortfolio()` (in `lib/scenario-engine.ts`) implements a greedy-by-PI optimizer with a fill pass. This is a single-objective (maximize total ECV), single-constraint (total resources) approximation. Report 21 documented the optimization algorithms landscape.

### 7.2 What Resource Constraints Change

Adding explicit resource constraints transforms the optimization problem:

| Constraint Type | Current | Phase 4 Target | Phase 5 Target |
|----------------|---------|----------------|----------------|
| Total resource budget | ✅ Single aggregate constraint | Multi-type (budget + FTEs) | Per-skill, per-time-period |
| Skill-type constraints | ❌ Not modeled | Role-based capacity pools | Named individual assignment |
| Strategic bucket limits | ❌ Not enforced in optimizer | Per-bucket resource caps | Dynamic rebalancing |
| Time-period constraints | ❌ Not modeled | Quarterly demand vs. supply | Monthly resource waterfall |
| Project interdependencies | ❌ Not modeled | ❌ Deferred | Synergy/cannibalization coefficients |

### 7.3 Recommended Optimization Approach (Phase 4)

**Selection → Feasibility Check → Prune loop** (after Hans 2007):

1. Run greedy-by-PI selection (current optimizer)
2. Check resource feasibility: for each resource type, does total demand ≤ supply?
3. If infeasible: identify the binding resource type; remove the lowest-PI project that uses that resource
4. Repeat until feasible

This adds resource awareness without replacing the existing optimizer. Computational cost: negligible (one pass per prune iteration, maximum n iterations).

**Phase 5 upgrade path**: Replace the heuristic with ILP using the HiGHS WASM solver for globally optimal multi-constraint selection.

### 7.4 Integration with Monte Carlo Simulation

PrismOS's Monte Carlo ECV simulation (Phase 3) generates probability distributions for each project's value. Combining this with resource constraints:

1. For each Monte Carlo iteration: sample ECV values for all projects
2. Run the optimizer with sampled values and resource constraints
3. Track which projects are selected across iterations
4. Report: "Project X is included in the optimal portfolio in 87% of scenarios" — a robust selection metric

This is computationally feasible (10K iterations × 100 projects × greedy sort = ~1M operations, <1s in browser).

---

## 8. Commercial Tool Approaches

### 8.1 Feature Comparison

| Feature | Planview | Sopheon/Wellspring | MS Project | Sciforma | PrismOS (Target) |
|---------|----------|-------------------|------------|----------|-----------------|
| Role-based capacity pools | ✅ | ✅ | ✅ | ✅ | Phase 4 |
| Stage-gate-aware resource profiles | ❌ | ✅ | ❌ | ✅ | Phase 4 |
| Time-phased demand | ✅ | ✅ | ✅ | ✅ | Phase 5 |
| Pipeline loading chart | ✅ | ✅ | ❌ | ✅ | Phase 4 |
| What-if scenarios | ✅ | ✅ | ❌ | ✅ | Phase 4 (extend scenario engine) |
| PI-based force ranking | ❌ | Partial | ❌ | ❌ | ✅ (existing) |
| Strategic bucket integration | ❌ | ✅ | ❌ | ❌ | Phase 4 |
| Multi-constraint optimization | ✅ | ❌ | ❌ | Partial | Phase 5 |
| Time-bucket tracking | ❌ | ❌ | ❌ | ❌ | Phase 4 (optional) |

**PrismOS's competitive advantage**: No commercial tool combines PI-based force ranking with strategic bucket enforcement and resource capacity planning in a single integrated view. Planview has capacity planning but not Cooper's portfolio methodology. Sopheon has stage-gate awareness but not PI ranking. PrismOS can be the first open-source tool to integrate all three.

### 8.2 Common Patterns Across Tools

1. **Role-based, not person-based** planning as the default
2. **Time-phased demand** — resource needs peak during development stages
3. **Supply = FTEs × utilization rate × available days**
4. **Demand aggregation** across all projects by time period to detect bottlenecks
5. **What-if capability** — add/remove projects and see capacity impact instantly

---

## 9. Data Model Recommendations for PrismOS

### 9.1 New Types

```typescript
/** Resource pool representing a skill/role category */
interface ResourcePool {
  id: string;
  name: string;                    // e.g., "Polymer Chemists", "Market Analysts"
  headcount: number;               // Total staff in this role
  utilizationRate: number;         // 0-1; typically 0.85-0.90
  projectWorkFraction: number;     // 0-1; from time-bucket data, typically 0.40-0.60
  costPerFteYear: number;          // Blended annual cost for cost-based views
  effectiveFtes: number;           // Derived: headcount × utilizationRate × projectWorkFraction
}

/** Resource demand for a project, by resource pool and stage */
interface ProjectResourceDemand {
  projectId: string;
  resourcePoolId: string;
  stageId: number;                 // Gate number (1-5)
  fteDemand: number;               // FTEs needed for this stage
  durationMonths: number;          // Expected duration of this stage
  totalPersonMonths: number;       // Derived: fteDemand × durationMonths
}

/** Time-bucket entry for a researcher */
interface TimeBucketEntry {
  researcherId: string;
  weekStartDate: string;           // ISO date
  buckets: {
    projectWork: number;           // Hours or % (configurable)
    customerSupport: number;
    salesSupport: number;
    manufacturingSupport: number;
    admin: number;
    professionalGrowth: number;
    exploratory: number;
  };
}

/** Time-bucket target configuration */
interface TimeBucketTargets {
  organizationId: string;
  targets: {
    projectWork: number;           // Target % (e.g., 0.40)
    customerSupport: number;
    salesSupport: number;
    manufacturingSupport: number;
    admin: number;
    professionalGrowth: number;
    exploratory: number;
  };
}

/** Capacity snapshot for dashboard display */
interface CapacitySnapshot {
  date: string;
  resourcePoolId: string;
  supply: number;                  // Effective FTEs available
  demand: number;                  // Total FTEs demanded by active projects
  pipelineLoadRatio: number;       // Derived: demand / supply
  status: 'under-loaded' | 'healthy' | 'overloaded' | 'gridlocked';
}
```

### 9.2 Extensions to Existing Types

```typescript
// Add to Project interface
interface Project {
  // ... existing fields ...
  resourceDemands: ProjectResourceDemand[];  // Per-stage, per-pool demands
}

// Add to ProjectFinancials interface (already has resourcesRemaining)
interface ProjectFinancials {
  // ... existing fields ...
  resourcesByPool: Record<string, number>;  // Remaining resources by pool ID
}
```

### 9.3 Zod Schemas

All new interfaces must have corresponding Zod schemas per PrismOS convention. The `ResourcePool` and `ProjectResourceDemand` schemas should validate that utilization rates are in [0,1], headcount is a positive integer, and FTE demands are non-negative.

---

## 10. Capacity Dashboard KPI Design

### 10.1 Primary KPIs (Always Visible)

| KPI | Formula | Target | Visualization |
|-----|---------|--------|---------------|
| Pipeline Load Ratio (PLR) | Total demand FTEs / Total supply FTEs | 0.80–1.00 | Gauge with green/amber/red zones |
| Projects per FTE | Active project count / Total effective FTEs | < 4.0 (IRI "best" benchmark: 3.5) | Number card with benchmark line |
| Resource Utilization | Allocated FTEs / Available FTEs | 75–90% | Horizontal bar per resource pool |
| Strategic Bucket Adherence | \|Actual allocation % - Target %\| per bucket | < 5% deviation | Bullet chart: actual vs. target per bucket |

### 10.2 Drill-Down KPIs

| KPI | Formula | Visualization |
|-----|---------|---------------|
| Demand by Stage | Σ FTE demand grouped by stage-gate stage | Stacked bar chart (stages as segments) |
| Bottleneck Resource | Resource pool with highest PLR | Ranked list with red/amber/green indicators |
| Time-Bucket Actual vs. Target | Rolling 4-week average % per bucket | Radar chart (actual overlay on target) |
| Effective FTE Trend | Monthly effective FTEs (headcount × utilization × project-work %) | Line chart with trend arrow |
| Scope Creep Indicator | Δ in non-project-work % over 3 months | Trend arrow with threshold alert |

### 10.3 Portfolio-Level Resource Views

**View 1: Pipeline Loading Chart**
- X-axis: time (months/quarters)
- Y-axis: FTEs
- Stacked area: each project's demand over time
- Horizontal line: total available capacity
- Red zone: periods where demand exceeds capacity

**View 2: Resource Pool Heatmap**
- Rows: resource pools (roles)
- Columns: time periods
- Cell color: green (under 80%), amber (80–100%), red (over 100%)
- Click to drill into specific pool's project assignments

**View 3: Strategic Bucket Resource Balance**
- Extension of existing Strategic Buckets chart
- Add a "Resources" layer: actual FTE allocation per bucket vs. target
- Delta badges showing over/under-investment per bucket

**View 4: What-If Scenario Impact**
- Extension of existing scenario engine
- When adding/removing projects in a scenario, show resource capacity impact alongside ECV impact
- Resource feasibility check: red warning if any resource pool exceeds capacity

### 10.4 Visual Design (per Report 06)

Per Schwabish gray-first principle (Report 06):
- Default state: all resource pools in gray
- Hover/selection: highlight the selected pool in amber (#F59E0B)
- Over-capacity pools: red accent (#EF4444) with AlertTriangle icon
- Under-capacity pools: blue accent (#3B82F6) with Info icon
- Always use color + icon encoding (WCAG AA compliance per CLAUDE.md)

---

## 11. Implementation Roadmap

### Phase 4A: Foundation (Minimal Viable Resource Dashboard)

**Scope**: Resource pools, flat demand per project, PLR calculation, pipeline loading chart

1. Add `ResourcePool` type + Zod schema to `types/`
2. Add `ProjectResourceDemand` (flat per-project, not per-stage) to `Project` type
3. Create `lib/capacity-planning.ts` with pure functions:
   - `calculateEffectiveFtes(pool: ResourcePool): number`
   - `calculatePipelineLoadRatio(pools: ResourcePool[], projects: Project[]): number`
   - `detectGridlock(plr: number): CapacityStatus`
   - `rankBottleneckPools(pools: ResourcePool[], projects: Project[]): ResourcePool[]`
4. Create capacity planning Zustand slice in `store/capacity-slice.ts`
5. Build resource dashboard page at `/app/resources/`
6. Implement PLR gauge, projects-per-FTE card, resource utilization bars
7. Add resource feasibility check to scenario optimizer

**Data entry**: Simple form per project: "How many FTEs does this project need, by resource pool?" Per resource pool: headcount, utilization rate.

### Phase 4B: Strategic Integration

**Scope**: Per-bucket resource tracking, time-bucket module, bucket adherence KPIs

1. Extend Strategic Buckets to show resource allocation (actual vs. target) per bucket
2. Add optional time-bucket entry form (weekly self-report, Tier 1)
3. Add `TimeBucketEntry` type + Zod schema
4. Build time-bucket dashboard: actual vs. target radar chart, scope creep trend
5. Connect time-bucket data to effective FTE calculation (replace default 45% with actual data)

### Phase 4C: Stage-Aware Capacity

**Scope**: Per-stage resource profiles, stage-aware PLR, demand forecasting

1. Add `ProjectResourceDemand` per-stage breakdown to project data model
2. Define default resource profiles per stage (configurable)
3. Build pipeline loading chart (stacked area by project × time)
4. Add probabilistic demand adjustment using gate pass rates
5. Resource pool heatmap view

### Phase 5: Optimization Upgrade

**Scope**: ILP solver, multi-constraint optimization, what-if scenarios with resource impact

1. Integrate HiGHS WASM solver for browser-side ILP
2. Multi-constraint portfolio optimization (budget + FTEs by pool)
3. Monte Carlo + resource constraints integration
4. Project interdependency modeling (synergy coefficients)

---

## Source Materials

| Source | Key Contribution |
|--------|-----------------|
| [Cooper & Edgett (2001–2024)](sources/resource-2001-cooper-edgett-portfolio-management-rd.md) | FTE-based planning, PI force-ranking, strategic buckets, pipeline gridlock framework |
| [ECP 2024](sources/resource-2024-ecp-time-bucket-tracking.md) | Time-bucket tracking methodology, target percentages, scope creep detection |
| [IRI Benchmarks (2020/2024)](sources/resource-2024-iri-benchmarks-rd-utilization.md) | Resource utilization benchmarks, projects-per-FTE, adoption rates, best-vs-rest analysis |
| [Planview/Sopheon/MS Project](sources/resource-2024-planview-sopheon-capacity-planning.md) | Commercial tool capacity planning approaches, feature comparison |
| [Multi-Project Scheduling](sources/resource-2023-multi-project-scheduling-stage-gate.md) | RCMPSP, PASS framework, hierarchical planning, endogenous uncertainty |
| [Resource-Constrained Optimization](sources/resource-2024-resource-constrained-portfolio-optimization.md) | Multi-constraint ILP, project interdependencies, Pareto optimization |
| Report 04 — Portfolio Management | Pipeline gridlock causes/solutions, strategic bucket framework, IRI benchmarks |
| Report 17 — R&D Metrics & ISO 56000 | Time-bucket concept (ECP), balanced scorecard KPIs, dashboard metrics |
| Report 21 — Portfolio Optimization Algorithms | ILP, NSGA-II, Bayesian, ACO algorithms for resource-constrained selection |

---

## Related Reports

- [04 — Portfolio Management](04-portfolio-management.md) — pipeline gridlock framework, strategic buckets, IRI benchmarks (this report extends Report 04's resource allocation content)
- [15 — PDMA Handbook Insights](15-pdma-handbook-insights.md) — pipeline gridlock indicator, resource fit score, portfolio governance structure
- [17 — R&D Metrics & ISO 56000](17-rd-metrics-iso56000.md) — time-bucket tracking (ECP 2024), balanced scorecard KPIs, utilization metrics
- [21 — Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md) — ILP, NSGA-II, and other optimization methods for resource-constrained portfolio selection
- [22 — ISO 56000 Updates 2024-2026](22-iso56000-updates-2024-2026.md) — ISO 56008 measurement framework (innovation operation measurements including resource metrics)
