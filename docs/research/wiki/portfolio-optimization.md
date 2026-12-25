# Portfolio Optimization

> Synthesized from Reports 02, 04, 16, 21, 31. Last updated: 2026-12-15.

## Summary

Portfolio optimization in PrismOS currently uses a greedy-by-PI (Productivity Index) approach with a fill pass -- the method Cooper explicitly recommends. This is a single-objective, single-constraint approximation of the 0-1 knapsack problem. For PrismOS's target scale of 50-100 projects, exact methods (ILP, dynamic programming) are computationally trivial, and multi-objective approaches (NSGA-II) become valuable for exploring trade-offs between ECV, strategic balance, and risk. The recommended upgrade path starts with ILP as a drop-in replacement for greedy, adds Bayesian gate updating, then multi-objective optimization.

## Key Facts

- **Current method**: Greedy-by-PI, O(n log n), good but not globally optimal
- **Greedy gap**: Typically 2-8% below optimal for single-constraint problems; grows with multiple constraints
- **ILP replacement**: Guaranteed optimal for single-objective, handles multiple constraints, solves in milliseconds at n=100
- **HiGHS solver**: MIT-licensed, WASM-compatible (browser-deployable), recommended for PrismOS
- **Bayesian updating**: Beta-Bernoulli prior/posterior at each gate review; trivial math, high user value
- **NSGA-II**: Workhorse multi-objective algorithm; converges in seconds at PrismOS scale; ~300-500 lines TypeScript
- **53% of IRI businesses** have a serious resourcing issue; only 18% rate themselves proficient at balancing projects and resources
- **Pipeline gridlock** is the #1 portfolio management challenge across decades of research

## Details

### Current Implementation: Greedy-by-PI

PrismOS's `optimizePortfolio()` in `modules/scenarios/model/scenario-engine.ts`:

1. Filter active projects with valid ECV and positive resourcesRemaining
2. Compute PI = ECV / resourcesRemaining
3. Sort by PI descending
4. Greedily include until resource constraint exhausted
5. Fill pass: check remaining projects for any that fit in leftover capacity

**Strengths**: Fast, intuitive, Cooper-aligned.

**Weaknesses**: Not globally optimal, single objective (ECV), single constraint (total resources), no project interdependencies, static probabilities.

PI ranking is provably optimal only for divisible projects under one constraint (Lorie & Savage 1955). Portfolio value is not the sum of standalone ECVs when projects share platforms, resources or markets: in Blau et al.'s case (2004, *JPIM* 21(4)) a sequence that modelled the dependencies returned 28% more than the bubble-chart order (report 31).

### Recommended Upgrade: 0-1 ILP

```
maximize    sum(ECV_i * x_i)     for i = 1..n
subject to  sum(R_ij * x_i) <= B_j  for each resource type j
            sum(x_i for i in bucket_k) >= L_k  for each bucket (lower)
            sum(x_i for i in bucket_k) <= U_k  for each bucket (upper)
            x_a + x_b <= 1           for mutually exclusive pairs
            x_c = 1                   for mandatory projects
            x_i in {0, 1}
```

This naturally handles: multiple resource constraints (budget, headcount, lab time), strategic bucket target ranges, mutually exclusive projects, and mandatory inclusions.

### Bayesian Gate Updating

Model each project's Ps as a Beta distribution that updates at each gate review:

```
Prior:     Beta(alpha, beta)        -- from PRISM scoring
Evidence:  k successes in n gate criteria
Posterior: Beta(alpha + k, beta + n - k)
```

The posterior mean shifts toward the observed success rate; uncertainty shrinks as gate data accumulates. Projects that keep passing gates become more credible; projects that barely scrape through retain wide uncertainty.

### Multi-Objective: NSGA-II

Real portfolio decisions balance conflicting objectives:
- Maximize total ECV
- Maximize strategic alignment (bucket balance)
- Minimize portfolio risk (variance of aggregate returns)
- Maximize innovation balance (incremental/breakthrough mix)

NSGA-II generates a Pareto frontier -- portfolios where no objective improves without degrading another. Users click points on the frontier to explore trade-offs.

For PrismOS scale: population sizes of 100-200, 500-1000 generations, converges in seconds.

### Project Dependencies (Synergy Matrix)

Dickinson et al. (2001) formalized pairwise interdependencies:

```
portfolio_value = sum(ECV_i * x_i) + sum(S[i,j] * x_i * x_j)
```

Types: synergy pairs (combined value > sum of parts), cannibalization (competing for same market), prerequisites (B requires A at Gate 3), shared platforms.

Makes the problem quadratic but solvable at n=100 via linearization or commercial solvers.

### Strategic Buckets as Constraints

Cooper's Strategic Buckets define resource allocation targets by project type. These become enforceable constraints in the ILP:
- "At least 20% of budget in breakthrough projects"
- "No more than 40% in a single product line"
- "At least 3 projects in Asia-Pacific market"

PrismOS already computes bucket allocation percentages; adding them as optimizer constraints is incremental.

### Fuzzy Pay-Off at Portfolio Level

For future consideration: extend per-project FPOM to correlated portfolio-level aggregation, modeling shared market and technology risks across projects. Requires users to estimate pairwise correlation coefficients.

### Pipeline Gridlock Solutions

Cooper (2021) identifies three solutions:

1. **PI tracking**: Monitor each project's PI over time; declining PI triggers red flag
2. **Gates with teeth**: Resource commitment at gates, visible scorecards, automatic capacity caps
3. **Regular portfolio reviews**: Force-rank by PI, draw line at resource limit, hold projects below line

### Algorithm Comparison

| Algorithm | Optimality | Objectives | Constraints | PrismOS Complexity |
|-----------|-----------|------------|-------------|-------------------|
| Greedy-by-PI (current) | Approximate | 1 | 1 | Implemented |
| 0-1 ILP | Exact | 1 | Multiple | LOW |
| Dynamic Programming | Exact | 1 | 1 | LOW |
| Mean-Variance QP | Exact (continuous) | 2 | Budget | MODERATE |
| NSGA-II | Pareto-approx | 2-4 | Multiple | MODERATE |
| Bayesian Updating | N/A (input enhancement) | N/A | N/A | LOW |
| Stochastic Programming | Exact (scenario tree) | 1-2 | Multiple + temporal | HIGH |
| Reinforcement Learning | Policy-optimal | Multiple | Dynamic | VERY HIGH |

### Recommended Implementation Tiers

**Tier 1 (implement now):**
1. ILP optimizer via HiGHS WASM -- replace greedy as default, keep greedy as "Cooper Classic" option
2. Strategic bucket constraints in ILP
3. Bayesian gate updating for Ps

**Tier 2 (Phase 5 plugins):**
4. NSGA-II multi-objective Pareto frontier
5. Project dependency/synergy matrix
6. Robust portfolio mode (minimax regret)

**Tier 3 (future):**
7. Portfolio-level FPOM with correlations
8. ML-based synergy prediction (requires ~200+ completed projects)
9. Two-stage stochastic optimizer
10. Reinforcement learning adaptive optimizer

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Greedy-by-PI optimizer | Shipped (Phase 3) | The default method on Scenarios; `modules/scenarios/model/scenario-engine.ts` |
| Scenario planning sandbox | Shipped (Phase 3) | Project checklist, live KPIs, delta badges |
| Strategic Buckets visualization | Shipped | Target vs. actual allocation |
| PI-based force ranking | Shipped | Portfolio view, sortable by PI |
| Bubble chart (risk-reward) | Shipped | The Portfolio Map: PRISM's Ps against the value if the project succeeds (payoff less the costs ahead), as Cooper's diagram sets project value against probability (registry row 56). ECV, the first version's axis, already holds the probability. The quadrant lines, Ps 50% and the median value, are PrismOS's: Cooper prints none |
| Pipeline gridlock indicator | Not built | Simple count vs. capacity threshold |
| ILP optimizer | Shipped | "Highest total ECV (exact)" on Scenarios, YALPS; `modules/scenarios/model/optimizer-milp.ts` |
| Bayesian Ps updating | Not built | Phase 5 -- Beta-Bernoulli, trivial math |
| NSGA-II multi-objective | Not built | Phase 5 -- ~300-500 lines TypeScript |
| Project synergy matrix | Not built | Phase 5 -- pairwise value adjustments |
| Resource commitment tracking | Not built | Person-days per project per gate |
| Portfolio rebalancing history | Not built | Track bucket allocation changes over time |

## Sources

- [Report 02: ECV Financial Models](../02-ecv-financial-models.md)
- [Report 04: Portfolio Management](../04-portfolio-management.md)
- [Report 16: Fuzzy Pay-Off Analysis](../16-fuzzy-payoff-analysis.md)
- [Report 21: Portfolio Optimization Algorithms](../21-portfolio-optimization-algorithms.md)
