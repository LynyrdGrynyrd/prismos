# A Fuzzy Pay-Off Method for Real Option Valuation

**Authors:** Mikael Collan, Robert Fuller, Jozsef Mezei
**Date:** 2009
**Journal:** Journal of Real Options and Strategy, 2(1), 37-47
**URL:** https://mpra.ub.uni-muenchen.de/13601/
**Citations:** ~300+

## Abstract & Key Findings

Introduces the Fuzzy Pay-Off Method (FPOM) for real option valuation using fuzzy numbers instead of probability distributions. Key contributions:

1. **Three-scenario approach** -- uses pessimistic, most likely, and optimistic NPV scenarios to create a triangular fuzzy number
2. **ROV = possibilistic mean of positive values x (positive area / total area)** -- intuitive formula
3. **Far simpler than Black-Scholes or binomial trees** -- requires only three NPV estimates, no volatility estimation
4. **Theoretically grounded in possibility theory** rather than probability theory

Extensions include the possibilistic variant (Luukka-Stoklasa-Collan, 2020) and COG-FPOM adaptations.

## Relevance to PrismOS

Already implemented in PrismOS (Phase 3). This source documents the theoretical foundation. For portfolio-level extension:
- Currently FPOM is per-project in PrismOS; could aggregate ROVs across portfolio with correlation adjustments
- The scenario planner already aggregates ROV but treats projects as independent
- A portfolio-level FPOM could model correlated fuzzy NPVs across projects
- Implementation complexity: LOW-MODERATE (mathematical extension of existing code)
