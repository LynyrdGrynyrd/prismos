# Pareto Ant Colony Optimization with ILP Preprocessing in Multiobjective Project Portfolio Selection

**Authors:** Karl F. Doerner, Walter J. Gutjahr, Richard F. Hartl, Christine Strauss, Christian Stummer
**Date:** 2004
**Journal:** European Journal of Operational Research (also Annals of Operations Research, 2004)
**URL:** https://www.sciencedirect.com/science/article/abs/pii/S0377221704005880
**Citations:** ~300+

## Abstract & Key Findings

Applies Pareto Ant Colony Optimization (P-ACO) to multiobjective R&D project portfolio selection. Key contributions:

1. **Pareto-optimal frontier** -- generates the full set of non-dominated portfolios across multiple objectives
2. **ILP preprocessing** -- seeds the ant colony with solutions from integer linear programming for faster convergence
3. **Outperforms SA and GA** -- P-ACO produces better Pareto fronts than simulated annealing and genetic algorithm approaches for portfolio selection
4. **Interactive exploration** -- decision makers can explore the Pareto frontier to find portfolios matching their preferences
5. **Handles combinatorial complexity** -- selecting k projects from n candidates with multiple objectives and constraints

The two-phase approach (ILP seeding + metaheuristic exploration) is a practical pattern for portfolio optimization.

## Relevance to PrismOS

The Pareto frontier concept is directly applicable:
- Instead of a single "optimal" portfolio, show decision makers a frontier of trade-offs (e.g., max ECV vs. max balance vs. min risk)
- The ILP + metaheuristic hybrid is implementable in TypeScript/WASM
- For PrismOS scale (50-100 projects), even exact ILP may be tractable without metaheuristics
- Implementation complexity: MODERATE (the Pareto frontier visualization would be high value)
