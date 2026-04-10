# Resource-Constrained Portfolio Optimization

**Sources**: Cooper (2023), Dickinson et al. (2001), Doerner et al. (2004), Report 21 portfolio optimization algorithms survey
**Topic**: How resource limits interact with ECV/PI-based project selection

---

## The Interaction Between Resource Limits and Value Maximization

### The Fundamental Trade-off

Portfolio optimization with resource constraints involves a fundamental tension:
- **Value maximization** (ECV/PI ranking) may produce an infeasible portfolio — projects compete for the same scarce resources
- **Resource feasibility** may require excluding high-value projects in favor of lower-value projects that use different (non-bottleneck) resources
- **Strategic balance** may require funding lower-PI projects in under-invested buckets

### Cooper's Pragmatic Approach

Cooper's recommended approach is deliberately simple:
1. Compute PI = ECV / Resources Remaining for each project
2. Force-rank all projects by PI (highest = best value per resource dollar)
3. Fill the portfolio top-down until the total resource constraint is exhausted
4. Projects below the "line" go on Hold (not Kill — they may be funded later)
5. Within Strategic Buckets: repeat the same process per bucket, using the bucket's resource allocation as the constraint

**Limitation**: This treats resources as a single aggregate constraint (total budget or total FTEs). It does not capture skill-type constraints, time-period constraints, or project interdependencies.

### Multi-Constraint Extensions

When multiple resource types constrain the portfolio simultaneously (e.g., polymer chemists AND pilot plant time AND regulatory affairs staff), the problem becomes a multidimensional knapsack:

```
maximize    sum(ECV_i * x_i)
subject to  sum(R_ij * x_i) <= C_j   for each resource type j
            x_i in {0, 1}
```

This is solvable exactly via ILP for PrismOS's target scale (50–100 projects, 5–10 resource types). The HiGHS solver handles this in <100ms.

### Interdependent Projects

Dickinson et al. (2001) model projects with technical and commercial interdependencies:
- **Technical synergy**: Project A's success increases Project B's probability of technical success
- **Commercial synergy**: Products A and B together capture more market than separately (bundle value)
- **Cannibalization**: Product A reduces Product B's commercial success (mutual exclusion)

When projects are interdependent, the portfolio value is not the sum of individual project values. The optimization must account for these interactions, which makes the problem quadratic (not linear).

### Doerner et al. (2004) — Pareto ACO for Multi-Objective Portfolio

Doerner uses Ant Colony Optimization to find Pareto-optimal portfolios that simultaneously maximize:
1. Expected financial value (ECV)
2. Strategic alignment score
3. Portfolio balance (diversity across innovation types)

Subject to resource constraints. The Pareto front shows the trade-off between these objectives, letting decision-makers choose their preferred balance point.

---

## Key Findings for PrismOS

1. **Single-constraint PI ranking is a good default** — Cooper's method captures 92–98% of the optimal value for single-constraint problems
2. **Multi-constraint ILP adds 2–8% improvement** and handles skill-type bottlenecks that PI ranking misses
3. **Project interdependencies are rare in practice** — most NPD portfolios have weak project interactions; modeling synergies is a Phase 5 feature
4. **The biggest practical gain is making resources explicit** — even without optimization, simply tracking resource supply vs. demand exposes gridlock that most firms miss

---

## Relevance to PrismOS

- Phase 4: Add resource pool definitions (roles, headcount, utilization) and demand-vs-supply visualization
- Phase 4: Extend the scenario optimizer to check resource feasibility per resource type (multi-constraint check)
- Phase 5: ILP solver plugin for globally optimal multi-constraint selection
- Phase 5: Project interdependency modeling (synergy/cannibalization coefficients)
