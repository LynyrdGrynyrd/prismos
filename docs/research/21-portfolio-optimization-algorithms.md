# R&D Portfolio Optimization Algorithms: Academic Literature Review

**Prepared for:** PrismOS Development (Phase 5 Plugin System Planning)
**Date:** April 2026
**Purpose:** Survey optimization algorithms applicable to innovation portfolio management, assess suitability for PrismOS's scale and architecture, and recommend Phase 5 plugin candidates

---

## Executive Summary

PrismOS currently implements a greedy-by-PI (Productivity Index) optimizer with a fill pass -- a single-objective, single-constraint approximation of the 0-1 knapsack problem. This is the method Cooper explicitly recommends as the practical portfolio tool, and it works well for its purpose. However, the academic literature offers a rich set of algorithms that could significantly improve portfolio outcomes, particularly for users with complex constraints, multiple competing objectives, or the need to model project interdependencies.

This review covers seven categories of approaches, from exact mathematical programming to emerging ML methods. For PrismOS's target scale of 50-100 projects, exact methods (ILP, dynamic programming) are computationally tractable for single-objective optimization, while metaheuristics (NSGA-II, ant colony) become valuable for multi-objective scenarios. Bayesian updating and synergy modeling offer the highest near-term value-to-effort ratio for the Phase 5 plugin system.

---

## 1. Current State: Greedy-by-PI Optimizer

PrismOS's `optimizePortfolio()` in `lib/scenario-engine.ts` implements:

1. Filter active projects with valid ECV and positive resourcesRemaining
2. Compute PI = ECV / resourcesRemaining for each project
3. Sort by PI descending
4. Greedily include projects until the resource constraint is exhausted
5. Fill pass: check remaining projects in PI order for any that fit in leftover capacity

**Strengths:** O(n log n) complexity, intuitive, aligns with Cooper's published methodology, produces good (not optimal) solutions.

**Weaknesses:**
- Not globally optimal -- a lower-PI project with lower cost could unlock more total ECV
- Single objective (ECV maximization) -- ignores strategic balance, risk diversification, innovation mix
- Single constraint (total resources) -- no per-category budget caps, headcount limits, or timeline constraints
- No project interdependencies -- projects are treated as independent value generators
- Static probabilities -- success probabilities do not update as gate data arrives

---

## 2. Mathematical Programming Approaches

### 2.1 0-1 Integer Linear Programming (ILP)

The R&D portfolio selection problem is formally a multidimensional 0-1 knapsack problem: select a subset of projects (binary decision variables) to maximize total value subject to resource constraints.

**Formulation:**
```
maximize    sum(ECV_i * x_i)     for i = 1..n
subject to  sum(R_i * x_i) <= B  for each resource type
            x_i in {0, 1}
```

For PrismOS's scale (n = 50-100), modern ILP solvers (GLPK, CBC, HiGHS) solve this in milliseconds. The open-source HiGHS solver is available as a WASM module, making it deployable in-browser.

**Key papers:**
- Archer & Ghasemzadeh (1999) proposed the PASS framework integrating ILP with scoring and strategic phases
- The PMI literature documents ILP formulations for portfolio selection with multiple constraint types

**Advantages over greedy:** Guaranteed optimal solution for single-objective cases. Can handle multiple resource constraints (budget, headcount, lab time) simultaneously. Gap to greedy is typically 2-8% for single-constraint problems but grows significantly with multiple constraints.

**Implementation complexity:** LOW. A WASM-compiled HiGHS solver or a simple branch-and-bound in TypeScript would handle 100 binary variables trivially.

### 2.2 Dynamic Programming

The 0-1 knapsack problem has an O(n * W) dynamic programming solution where W is the discretized resource capacity. For PrismOS, if resources are measured in thousands of dollars with W ~ 10,000 units, the DP table is 100 x 10,000 = 1M cells -- trivial for modern hardware.

**Advantages:** Exact solution, no external solver needed, pure TypeScript implementation.

**Limitations:** Only handles a single resource constraint natively. Multi-constraint versions require exponential state spaces.

**Implementation complexity:** LOW. ~50 lines of TypeScript.

### 2.3 Mean-Variance (Markowitz-Style) Portfolio Optimization

The Markowitz (1952) framework can be adapted to innovation portfolios by treating:
- Expected return = expected ECV of each project
- Risk = variance of ECV (from Monte Carlo simulation or fuzzy pay-off spread)
- Correlation = co-movement of project outcomes (shared market risks, technology dependencies)

The efficient frontier shows the set of portfolios that maximize expected ECV for each level of portfolio risk. Decision makers choose their preferred risk-return trade-off point.

**Challenges for R&D portfolios:**
- Estimating correlations between project outcomes is far harder than for financial assets
- R&D projects are binary (in/out), not continuously divisible like stocks
- The quadratic programming formulation with binary variables is NP-hard (unlike the continuous Markowitz)
- Small sample sizes make covariance estimation unreliable

**Implementation complexity:** MODERATE. The continuous relaxation is standard QP. The integer version requires specialized solvers or metaheuristic approximation.

### 2.4 Stochastic Programming

Solak et al. (2010) model R&D portfolio optimization as a multistage stochastic integer program with endogenous uncertainty -- where funding a project reveals information about it. This maps directly to the stage-gate process:

- Stage 1: fund a set of projects to enter Gate 2
- Uncertainty resolves: technical feasibility results arrive
- Stage 2: decide which surviving projects to continue funding

**Key insight:** The optimal portfolio at Stage 1 may differ from the greedy-by-PI solution because it accounts for the *value of information* revealed at future gates.

**Implementation complexity:** HIGH. Requires scenario tree generation and stochastic programming solvers. A simplified two-stage version is feasible.

---

## 3. Multi-Objective Optimization

### 3.1 The Multi-Objective Portfolio Problem

Real portfolio decisions balance multiple, often conflicting objectives:
- Maximize total ECV
- Maximize strategic alignment (bucket balance)
- Minimize portfolio risk (variance of aggregate returns)
- Maximize innovation balance (mix of incremental/breakthrough)
- Maximize resource utilization efficiency

No single portfolio maximizes all objectives simultaneously. The solution is a **Pareto frontier** -- the set of portfolios where no objective can be improved without degrading another.

### 3.2 NSGA-II and NSGA-III

The Non-dominated Sorting Genetic Algorithm II (Deb et al., 2002) is the workhorse of multi-objective optimization. For portfolio selection:

1. Encode portfolios as binary strings (project in/out)
2. Evaluate each portfolio on multiple objectives
3. Sort into Pareto fronts using non-dominated sorting
4. Maintain diversity using crowding distance
5. Evolve via crossover and mutation

NSGA-III (Deb & Jain, 2014) extends this to many-objective problems (4+ objectives) using reference-point-based selection.

**Recent developments (2023-2025):**
- Operator-enhanced NSGA-II (OE-NSGA-II) with directional crossover showed 58-70% agreement with expert-selected portfolios in oil/gas exploration (2024)
- Learning-based NSGA-II integrates reinforcement learning to guide the search
- Reinforcement Learning-Guided NSGA-II (RL-NSGA-II-GRC) uses gray relational coefficients for improved convergence

**For PrismOS scale (50-100 projects):** NSGA-II converges well within seconds. Population sizes of 100-200 with 500-1000 generations are typical.

**Implementation complexity:** MODERATE. ~300-500 lines of TypeScript for a basic NSGA-II. Libraries exist but adding a dependency may not be necessary at this scale.

### 3.3 Pareto Ant Colony Optimization (P-ACO)

Doerner et al. (2004) applied Pareto Ant Colony Optimization to R&D portfolio selection, with ILP preprocessing to seed initial solutions. P-ACO outperformed simulated annealing and genetic algorithms for this problem class.

**Key advantage:** The pheromone trail mechanism naturally identifies "frequently optimal" projects -- those that appear in many Pareto-optimal portfolios -- providing decision-support insight beyond just the frontier itself.

**Implementation complexity:** MODERATE-HIGH. More complex than NSGA-II with less library support.

### 3.4 Particle Swarm Optimization (PSO)

PSO has been applied to portfolio optimization with mixed results. Research shows PSO is faster than SA but with similar solution quality. For the discrete (binary) portfolio selection problem, binary PSO variants exist but are less natural than GA-based approaches.

**Recommendation:** NSGA-II is preferred over PSO for R&D portfolio multi-objective optimization due to better handling of discrete variables and Pareto front diversity.

---

## 4. Constraint-Based Optimization

### 4.1 Multiple Resource Constraints

Real portfolios face multiple simultaneous constraints:
- Total budget cap
- Per-department headcount limits
- Lab/facility time windows
- Strategic bucket target ranges (not just caps)
- Mandatory project inclusions (contractual obligations)
- Exclusion constraints (mutually exclusive projects)

ILP handles all of these naturally as linear constraints. The formulation extends to:

```
maximize    sum(ECV_i * x_i)
subject to  sum(R_ij * x_i) <= B_j       for each resource j
            sum(x_i for i in bucket_k) >= L_k   for each bucket k (lower bound)
            sum(x_i for i in bucket_k) <= U_k   for each bucket k (upper bound)
            x_a + x_b <= 1                for mutually exclusive pairs
            x_c = 1                        for mandatory projects
            x_i in {0, 1}
```

### 4.2 Project Dependencies

Dickinson, Thornton & Graves (2001) formalized project interdependencies for Boeing:

- **Synergy pairs:** projects A and B together are worth more than the sum of their individual values
- **Cannibalization:** projects A and B compete for the same market, reducing combined value
- **Prerequisites:** project B cannot start until project A reaches Gate 3
- **Shared platforms:** multiple projects benefit from a common technology platform investment

The synergy matrix S[i,j] captures pairwise value adjustments:
```
portfolio_value = sum(ECV_i * x_i) + sum(S[i,j] * x_i * x_j)
```

This makes the problem quadratic (QILP), but for n=100, commercial solvers handle it. Alternatively, linearization techniques convert quadratic terms to linear constraints with auxiliary variables.

### 4.3 Strategic Bucket Constraints

Cooper, Edgett & Kleinschmidt (2001) describe strategic buckets as forced splits of resources across dimensions (product line, market, project type). PrismOS already computes bucket allocation percentages. Adding bucket constraints to the optimizer ensures the selected portfolio respects strategic intent:

- "At least 20% of budget in breakthrough projects"
- "No more than 40% in a single product line"
- "At least 3 projects in the Asia-Pacific market"

**Implementation complexity:** LOW. These are standard linear constraints in the ILP formulation.

---

## 5. Real Options Approaches at Portfolio Level

### 5.1 Beyond Single-Project FPOM

PrismOS already implements the Collan-Fuller-Mezei (2009) Fuzzy Pay-Off Method for per-project real option valuation. Portfolio-level extensions include:

**Correlated Fuzzy NPVs:** When projects share market or technology risks, their fuzzy NPV distributions are not independent. Portfolio-level FPOM would model these correlations, similar to how Markowitz models asset correlations.

**Compound Options:** An R&D project at Gate 2 is an option to invest further (Gate 3), which is itself an option to commercialize (Gate 4). The portfolio optimizer should value these compound options, not just the terminal ECV.

**Abandonment Options:** The value of being able to kill a project at each gate is itself valuable. Portfolio-level real options analysis accounts for the aggregate abandonment flexibility.

### 5.2 Real Options Portfolio Optimization

Rogers et al. (2002) in *Industrial & Engineering Chemistry Research* developed real options-based analysis for pharmaceutical R&D portfolios, accounting for:
- Multi-stage investment decisions
- Project interdependencies
- Limited resource availability
- Combinatorial nature of portfolio selection

This approach extends the single-project ROV to portfolio-level optimization by selecting the combination of stage-gate investments that maximizes total option value.

**Implementation complexity:** HIGH for full compound options; MODERATE for extending FPOM aggregation with correlation adjustments.

---

## 6. Bayesian Approaches

### 6.1 Beta-Bernoulli Updating for Gate Probabilities

The most immediately practical Bayesian approach for PrismOS: model each project's probability of success as a Beta distribution that updates at each gate review.

**Prior:** Before any gate data, Ps is estimated from PRISM scoring (the current approach).

**Evidence at each gate:** Binary outcome (pass/fail) or quantitative gate criteria scores.

**Posterior update:**
```
Prior:     Beta(alpha, beta)     -- encodes initial belief about Ps
Evidence:  k successes in n gate criteria assessments
Posterior: Beta(alpha + k, beta + n - k)
```

The posterior mean shifts toward the observed success rate, with uncertainty shrinking as more gate data accumulates. This naturally implements "projects that keep passing gates become more credible" while "projects that barely scrape through have wider uncertainty."

### 6.2 Bayesian Networks for NPD Risk

Chin et al. (2009) built Bayesian networks for NPD risk assessment with four major risk nodes (R&D risk, supply risk, production risk, product reliability). The network propagates evidence from gate reviews to update all connected risk factors simultaneously.

**Key advantage:** Captures dependencies between risk factors (e.g., high R&D risk may correlate with high supply risk if both stem from novel materials).

### 6.3 Portfolio-Level Bayesian Updating

Yang (2017) developed a Bayesian network scenario methodology to simulate portfolio management effects on NPD performance. The approach models how portfolio-level decisions (resource allocation, project mix) propagate through to product success rates.

**Implementation for PrismOS:**
1. Initialize each project with Beta(alpha, beta) priors derived from PRISM scores
2. At each gate review, update the Beta distribution with gate outcome data
3. Recompute ECV using the posterior mean as the updated Ps
4. Re-run portfolio optimization with updated project values
5. Display uncertainty bands on portfolio metrics using the full Beta distribution

**Implementation complexity:** LOW. The Beta-Bernoulli update is a single line of arithmetic. The visualization (showing probability distributions narrowing over time) is the main UX challenge.

---

## 7. Machine Learning Approaches (2022-2026)

### 7.1 ML for Project Scoring

Machine learning can augment human scoring by identifying patterns in historical project data:

- **Feature engineering:** Extract features from gate review data, market analysis, team composition, technology readiness
- **Target variable:** Post-launch success/failure (binary) or commercial performance (continuous)
- **Models:** Gradient boosting (XGBoost, LightGBM) for tabular project data; neural networks for unstructured data (project descriptions, market reports)

**Data requirement:** ~200+ completed projects with outcome data for meaningful training. At Aropha's ~2K tests/year, this threshold is reachable within 1-2 years.

### 7.2 ML for Synergy Prediction

The 2025 ScienceDirect paper demonstrates XGBoost predicting project synergies from historical data, achieving 15-23% portfolio value improvement. Features include:
- Project characteristic similarity
- Team overlap metrics
- Technology dependency scores
- Market segment overlap

### 7.3 Reinforcement Learning for Dynamic Portfolio Management

The 2025 MDPI paper proposes adaptive RL for portfolio optimization under deep uncertainty. The RL agent:
- Observes the current portfolio state (project statuses, resource levels, gate outcomes)
- Takes actions (fund/pause/kill projects)
- Receives rewards (ECV realized, strategic alignment achieved)
- Learns a policy that improves over time

**Current maturity:** Research-stage. No production deployments for R&D portfolio management found. Financial portfolio RL is more mature but the problem structure differs significantly (continuous vs. discrete, liquid vs. illiquid).

### 7.4 Data Envelopment Analysis (DEA)

DEA evaluates relative efficiency of projects by constructing an empirical efficient frontier from observed input-output data. Projects on the frontier are "efficient"; those below it have room for improvement. DEA has been combined with ML for hybrid efficiency estimation (2023-2024).

**For PrismOS:** DEA could rank projects by efficiency (output value per unit of input resources) without requiring explicit weights -- a complement to PRISM scoring that is purely data-driven.

**Implementation complexity:** MODERATE. Standard DEA requires linear programming but is well-documented.

---

## 8. Multi-Criteria Decision Making (MCDM)

### 8.1 Fuzzy AHP + TOPSIS

Fuzzy Analytic Hierarchy Process (FAHP) determines criterion weights under uncertainty, while TOPSIS ranks alternatives by proximity to the ideal solution. Combined, they handle qualitative and quantitative criteria with linguistic uncertainty.

**Recent developments (2024):** The decideXpert platform implements both traditional and fuzzy AHP-TOPSIS as a web-based collaborative decision tool.

**For PrismOS:** Could replace or augment the current fixed-weight PRISM scoring with user-calibrated fuzzy weights derived from pairwise comparisons.

### 8.2 PROMETHEE and ELECTRE

Outranking methods that handle incomparability (two projects that cannot be meaningfully compared). More appropriate than scoring models when criteria are on fundamentally different scales and aggregation is questionable.

**Implementation complexity:** MODERATE. Well-documented algorithms but less intuitive for non-specialist users.

---

## Algorithm Comparison Matrix

| Algorithm | Optimality | Objectives | Constraints | Data Needs | Complexity (PrismOS) | Best For |
|-----------|-----------|------------|-------------|------------|----------------------|----------|
| **Greedy-by-PI** (current) | Approximate | 1 | 1 resource cap | ECV, resources | Implemented | Quick baseline, Cooper-aligned |
| **0-1 ILP** | Exact | 1 | Multiple | ECV, resources, constraints | LOW | Replacing greedy with optimal solution |
| **Dynamic Programming** | Exact | 1 | 1 resource cap | ECV, resources | LOW | Single-constraint optimal |
| **Mean-Variance QP** | Exact (continuous) | 2 (return/risk) | Budget | ECV + covariance | MODERATE | Risk-aware portfolios |
| **NSGA-II** | Pareto-approximate | 2-4 | Multiple | ECV, balance, risk scores | MODERATE | Multi-objective exploration |
| **NSGA-III** | Pareto-approximate | 4+ | Multiple | Multiple objective scores | MODERATE-HIGH | Many-objective with ref points |
| **P-ACO** | Pareto-approximate | 2-4 | Multiple | Same as NSGA-II | MODERATE-HIGH | Alternative to NSGA-II |
| **Stochastic Programming** | Exact (for scenario tree) | 1-2 | Multiple + temporal | Scenario distributions | HIGH | Sequential gate decisions |
| **Bayesian Updating** | N/A (inputs to optimizer) | N/A | N/A | Gate outcome history | LOW | Dynamic probability updates |
| **XGBoost Synergy** | N/A (inputs to optimizer) | N/A | N/A | Historical project pairs | HIGH (data) | Synergy prediction |
| **Reinforcement Learning** | Policy-optimal | Multiple | Dynamic | Large outcome history | VERY HIGH | Future adaptive optimization |
| **Fuzzy AHP-TOPSIS** | Ranking | Multiple criteria | N/A | Pairwise comparisons | MODERATE | Weight calibration |
| **Robust (Minimax Regret)** | Worst-case optimal | 1-2 | Multiple + uncertainty | Scenario ranges | MODERATE | Risk-averse decision makers |

---

## 9. Recommendations for PrismOS Phase 5

### Tier 1: Implement Now (High Value, Low Complexity)

**1. 0-1 ILP Optimizer (replace greedy-by-PI as default)**
- Guarantees optimal single-objective solution
- Handles multiple resource constraints simultaneously
- Use HiGHS WASM or a simple branch-and-bound in TypeScript
- Keep greedy-by-PI as a "Cooper Classic" option
- Estimated effort: 2-3 days

**2. Strategic Bucket Constraints**
- Add min/max constraints per strategic bucket to the ILP
- PrismOS already computes bucket allocations -- this makes them enforceable
- Estimated effort: 1 day (incremental on ILP)

**3. Bayesian Gate Updating for Ps**
- Beta-Bernoulli prior/posterior updating at each gate review
- Trivial math, high user value (probabilities improve with data)
- Display posterior distribution visualization on project detail
- Estimated effort: 2-3 days (math + visualization)

### Tier 2: Phase 5 Plugins (High Value, Moderate Complexity)

**4. Multi-Objective Pareto Frontier (NSGA-II)**
- Generate Pareto-optimal portfolio set across 2-3 objectives (ECV, balance, risk)
- Interactive Pareto frontier visualization in the scenario planner
- Let users click points on the frontier to see the corresponding portfolio
- Estimated effort: 1-2 weeks

**5. Project Dependency/Synergy Matrix**
- UI for defining pairwise project synergies and exclusions
- Extend the ILP with quadratic or linearized synergy terms
- Based on Dickinson et al. (2001) synergy matrix approach
- Estimated effort: 1-2 weeks

**6. Robust Portfolio Mode (Minimax Regret)**
- For each scenario, compute the "regret" (gap to scenario-specific optimum)
- Select the portfolio minimizing the maximum regret across scenarios
- Integrates with existing Monte Carlo simulation outputs
- Estimated effort: 1 week

### Tier 3: Future Capabilities (High Value, High Complexity)

**7. Portfolio-Level FPOM with Correlations**
- Extend per-project fuzzy pay-off to correlated portfolio aggregation
- Requires users to estimate pairwise correlation coefficients
- Estimated effort: 2-3 weeks

**8. ML-Based Synergy Prediction (XGBoost)**
- Train on historical project outcome data
- Predict synergy scores for project pairs
- Requires ~200+ completed projects with outcomes
- Estimated effort: 3-4 weeks + Python microservice

**9. Two-Stage Stochastic Optimizer**
- Simplified version of Solak et al. (2010)
- Optimizes current gate decisions considering the value of future information
- Estimated effort: 3-4 weeks

**10. Reinforcement Learning Adaptive Optimizer**
- Long-term goal aligned with Aropha's data flywheel vision
- Requires extensive historical data and ML infrastructure
- Estimated effort: 2-3 months

---

## 10. Architecture Implications for Phase 5 Plugin System

The plugin system should provide:

1. **Optimizer interface:** `optimize(projects, constraints, objectives) -> Portfolio[]`
   - Single-objective optimizers return one portfolio
   - Multi-objective optimizers return a Pareto set

2. **Scoring plugin interface:** `score(project, context) -> ScoringResult`
   - Bayesian updaters, ML scorers, fuzzy scorers all implement this

3. **Constraint plugin interface:** `constraints(projects) -> Constraint[]`
   - Bucket constraints, dependency graphs, exclusion sets

4. **Data pipeline hooks:**
   - Post-gate-review: trigger Bayesian updates
   - Post-launch: feed outcomes to ML training pipeline
   - Periodic: retrain synergy models

The architecture should keep the Cooper-standard greedy-by-PI as the default while allowing users to select alternative optimizers from a plugin menu.

---

## Key Citations

### Foundational Works
1. Archer, N.P. & Ghasemzadeh, F. (1999). "An integrated framework for project portfolio selection." *International Journal of Project Management*, 17(4), 207-216. [ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0263786398000325)

2. Henriksen, A.P. & Traynor, A.J. (1999). "A practical R&D project-selection scoring tool." *IEEE Transactions on Engineering Management*, 46(2), 158-170. [IEEE Xplore](https://ieeexplore.ieee.org/document/759144/)

3. Cooper, R.G., Edgett, S.J. & Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." 2nd ed. Perseus Books. [ResearchGate](https://www.researchgate.net/publication/201168861_Portfolio_Management_for_New_Products)

4. Dickinson, M.W., Thornton, A.C. & Graves, S. (2001). "Technology portfolio management: Optimizing interdependent projects over multiple time periods." *IEEE Transactions on Engineering Management*, 48(4), 518-527. [ResearchGate](https://www.researchgate.net/publication/3076696_Technology_portfolio_management_Optimizing_interdependent_projects_over_multiple_time_periods)

5. Markowitz, H. (1952). "Portfolio Selection." *The Journal of Finance*, 7(1), 77-91.

### Optimization Methods
6. Doerner, K.F. et al. (2004). "Pareto Ant Colony Optimization with ILP Preprocessing in Multiobjective Project Portfolio Selection." *European Journal of Operational Research*. [ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0377221704005880)

7. Deb, K. et al. (2002). "A fast and elitist multiobjective genetic algorithm: NSGA-II." *IEEE Transactions on Evolutionary Computation*, 6(2), 182-197.

8. Solak, S. et al. (2010). "Optimization of R&D project portfolios under endogenous uncertainty." *European Journal of Operational Research*, 207(1), 420-433. [ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0377221710003516)

### Real Options & Fuzzy Methods
9. Collan, M., Fuller, R. & Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." *Journal of Real Options and Strategy*, 2(1), 37-47. [MPRA](https://mpra.ub.uni-muenchen.de/13601/)

10. Rogers, M.J. et al. (2002). "Real Options Based Analysis of Optimal Pharmaceutical R&D Portfolios." *Industrial & Engineering Chemistry Research*. [ACS](https://pubs.acs.org/doi/10.1021/ie020385p)

### Bayesian & Risk
11. Chin, K.S. et al. (2009). "Assessing new product development project risk by Bayesian network." *Expert Systems with Applications*, 36(6), 9879-9890. [ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0957417409001365)

12. Yang, J.B. (2017). "A methodology for assessing the effect of portfolio management on NPD performance based on Bayesian network scenarios." *Expert Systems*. [Wiley](https://onlinelibrary.wiley.com/doi/abs/10.1111/exsy.12186)

### Machine Learning & AI (Recent)
13. "AI-Driven Project Portfolio Optimization Under Deep Uncertainty Using Adaptive Reinforcement Learning." (2025). *Applied Sciences*, 15(23), 12713. [MDPI](https://www.mdpi.com/2076-3417/15/23/12713)

14. "AI-driven Optimization of project portfolios in corporate ecosystems with synergies and strategic factors." (2025). *Expert Systems with Applications*. [ScienceDirect](https://www.sciencedirect.com/science/article/pii/S0957417425032087)

### Robust Optimization
15. "A robust optimization model for R&D project portfolio risk response decision-making." (2024). *Journal of Industrial and Management Optimization*. [AIMS](https://www.aimsciences.org//article/doi/10.3934/jimo.2024073)

### Multi-Criteria Decision Making
16. "A portfolio selection using the intuitionistic fuzzy analytic hierarchy process." (2024). *Green Finance*. [AIMS Press](https://www.aimspress.com/article/doi/10.3934/GF.2024009)

### Comparison & Survey
17. "R&D project portfolio selection using the Iterative Trichotomic Approach." (2023). *Operational Research*. [Springer](https://link.springer.com/article/10.1007/s12351-023-00785-7)

18. "Multi-objective portfolio model for oil and gas exploration drilling projects with operator-enhanced NSGA-II." (2026). *arXiv*. [arXiv](https://arxiv.org/abs/2603.18844)

---

## Appendix: Solver Options for TypeScript/WASM

| Solver | Type | License | WASM Available | Notes |
|--------|------|---------|----------------|-------|
| HiGHS | LP/MIP | MIT | Yes (highs-js) | Best option for ILP in browser |
| GLPK | LP/MIP | GPL | Yes (glpk.js) | GPL may conflict with MIT license |
| OR-Tools | CP/MIP | Apache 2.0 | Experimental | Google's optimization suite |
| javascript-lp-solver | LP | Unlicense | N/A (pure JS) | Simple but limited to LP (no integer) |
| Custom DP | Knapsack | N/A | N/A | ~50 lines TypeScript for single-constraint |
| Custom NSGA-II | MOO | N/A | N/A | ~300-500 lines TypeScript |

**Recommended stack for Phase 5:**
- **Primary:** HiGHS via `highs-js` npm package for ILP (MIT license, browser-compatible)
- **Multi-objective:** Custom NSGA-II implementation in TypeScript (avoids dependency, full control)
- **Bayesian:** Pure TypeScript Beta distribution utilities (trivial)

---

## Related Reports

- [ECV Financial Models](02-ecv-financial-models.md) — ECV and PI are the primary inputs to portfolio optimization; the greedy-by-PI baseline consumes these values
- [Portfolio Management](04-portfolio-management.md) — Cooper's portfolio management methods (PI ranking, strategic buckets, bubble diagrams) that the algorithms here extend
- [Fuzzy Pay-Off Analysis](16-fuzzy-payoff-analysis.md) — FPOM ROV as an alternative objective for portfolio optimization; Hassanzadeh fuzzy integer programming
- [Academic Literature Survey](10-academic-literature-survey.md) — real options, multi-objective optimization, and ML approaches surveyed at the literature level
- [Framework Gap Analysis](12-framework-gap-analysis.md) — portfolio optimizer and synergy scoring identified as PrismOS gaps
- [Competitive Landscape](23-competitive-landscape-2025-2026.md) — Planisware (particle swarm optimization) and Accolade (AI portfolio optimization) as competitive benchmarks
- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM scores feed Ps, which feeds ECV, which feeds the optimizer
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — Cooper's greedy-by-PI method remains the practitioner standard; algorithms here are academic extensions

---

## Addendum 2026-04-26 — Implementation-Ready Stack (Verified)

After a 4-agent parallel research dispatch (LP/exact-knapsack, multi-objective/Pareto, MCTS/RL, JS-ecosystem-license-audit) followed by `npm view` verification on every recommended package, the following corrections + clarifications apply to the §Appendix solver table above:

### Package-name corrections

| Earlier reference | Verified state (2026-04-26) | Action |
|--|--|--|
| `highs-js` (in §Appendix table) | **Does not exist on npm.** Correct name is `highs` (no suffix), MIT, v1.8.0, by `lovasoa`. Active: 2024-11-05. | Update §Appendix recommendation: HiGHS via `highs` package. |
| (not listed) | **`yalps`** — MIT, v0.6.4. Modern TS-native LP/MILP solver; explicit rewrite of `javascript-lp-solver` per its own description. | Add as **primary v1 recommendation** ahead of HiGHS-WASM (lower bundle weight, TS-first API; HiGHS becomes upgrade path). |
| (not listed) | **`highs-dx`** — v0.2.0, by `wspringer`. TypeScript DX wrapper around HiGHS. | Note as alternative to using `highs` directly if its TS ergonomics prove painful. |
| `glpk.js` | **Verified GPL-3.0 v5.0.0.** Same trap as shepherd.js (AGPL trap that PrismOS already learned). | Document the rejection in code comments so a future agent doesn't re-evaluate. |
| `javascript-lp-solver` | Unlicense (public-domain dedication, MIT-compatible) v1.0.3. Last release predates YALPS rewrite. | Skip — supplanted by YALPS by author lineage. |

### Method-selection refinement (vs §7 ML / RL section)

The original §7 surveyed ML and RL approaches at the literature level. After re-research with explicit anti-hallucination instruction:

- **No verified prior published work applying MCTS to R&D portfolio selection or Stage-Gate capital budgeting** was found. PrismOS would be making the novelty claim itself; per the citation-rigor lessons (4 fake Cooper-paper citations caught and corrected in the v0.2.0 cycle), do not market this as "PrismOS-original MCTS application" without a fresh Google Scholar verification step.
- **Stochastic MILP with SAA + CVaR** is the textbook fit for portfolio selection under uncertainty, NOT MCTS. Birge & Louveaux *Introduction to Stochastic Programming* (Springer); Rockafellar & Uryasev (2000) "Optimization of Conditional Value-at-Risk" *Journal of Risk* 2(3): 21–41. Convex, expressible as LP constraints, integrates cleanly with the existing `lib/monte-carlo.ts` scenario sampler.
- **RL is overkill** for portfolio selection at PrismOS's scale — no online environment, no policy reuse across episodes, no sequential structure stronger than annual gate decisions.

### Implementation-ready roadmap (PrismOS-original sequencing)

| Tier | Scope | Library | Effort estimate |
|--|--|--|--|
| **1. Exact MILP baseline** | Build `lib/optimizer/milp-portfolio.ts` — formulate budget + side-constraint MILP, call YALPS, return `{ selectedProjectIds, totalEcv, totalCost, gapVsLpRelaxation }`. Surface in `/scenarios` page as "Optimize" button alongside greedy-by-PI baseline. Side-by-side: greedy ECV vs MILP-optimal ECV ("money left on the table" framing). | `yalps` (MIT) | 4–6h |
| **2. Multi-objective Pareto sweep** | Build `lib/optimizer/nsga2-portfolio.ts` — hand-rolled NSGA-II (Deb et al. 2002), ~200–300 LOC. 4 objectives: ECV / risk-concentration / strategic-bucket-deviation / NPVI. UI: parallel-coordinate plot + knee-point recommendation (Branke et al. 2004). | none (build) | 6–8h |
| **3. Stochastic SAA + CVaR (deferred)** | Build `lib/optimizer/stochastic-portfolio.ts` — generate ~100–500 representative scenarios from `lib/monte-carlo.ts` distributions; solve deterministic-equivalent MILP per scenario; aggregate into expected-ECV + CVaR_5%. UI: risk-vs-return scatter highlighting greedy + MILP-baseline + CVaR-conservative portfolios. | `yalps` (re-used) | 8–12h |

**Out of scope** (honest scope limits):
- MCTS — wrong algorithm at this scale + no verified prior work
- Hand-rolled simplex/branch-and-bound — wrong-coded; YALPS is mature

### Verification gates that MUST close before any implementation code

1. ✅ `yalps` MIT confirmed via `npm view yalps license` (2026-04-26)
2. ✅ `highs` MIT confirmed via `npm view highs license` (2026-04-26)
3. ✅ `glpk.js` GPL-3.0 confirmed (2026-04-26) — REJECTION DOCUMENTED
4. ⏳ `yalps` MILP correctness on prerequisite/mutex constraints — empirical sandbox test before production use
5. ⏳ Bundle-size of YALPS measured with `@next/bundle-analyzer` (not estimated)
6. ⏳ Google Scholar search for any prior MCTS-for-capital-budgeting paper — affects only marketing copy, not Tier 1/2 code

The full implementation plan (with model-tier annotations + parallel/sequential dependency graph + 3-agent critique pass) lives at `docs/plans/2026-04-26-portfolio-optimization-design.md`.
- Cross-reference (2026-12-15): [Literature Pass, 2026-12](31-literature-pass-2026-12.md) — PI ranking is optimal only for divisible projects under one constraint (Lorie & Savage 1955); summed ECV assumes independence (Blau et al. 2004); a dependency-aware optimizer with a Pareto set is a candidate
