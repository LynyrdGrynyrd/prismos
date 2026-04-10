# Optimization of R&D Project Portfolios Under Endogenous Uncertainty

**Authors:** Senay Solak, John-Paul Clarke, Ellis Johnson, Evan Barnes
**Date:** 2010
**Journal:** European Journal of Operational Research, 207(1), 420-433
**URL:** https://www.sciencedirect.com/science/article/abs/pii/S0377221710003516

## Abstract & Key Findings

Models R&D portfolio management as a multistage stochastic integer program with endogenous uncertainty -- where the act of investing in a project resolves uncertainty about it. Key contributions:

1. **Endogenous uncertainty** -- project outcomes are not revealed until you fund them (unlike financial markets where prices are observable)
2. **Multistage formulation** -- decisions at each stage depend on information revealed by previous investments
3. **Dynamic selection** -- the model decides which projects to fund at each stage, incorporating newly revealed information
4. **Computational tractability** -- decomposition methods make the stochastic program solvable for realistic portfolios

This is the theoretical basis for sequential portfolio optimization aligned with stage-gate processes.

## Relevance to PrismOS

Highly relevant conceptually:
- Maps directly to PrismOS's gate-based project lifecycle
- Each gate decision reveals information that should update the portfolio optimization
- Current greedy-by-PI optimizer is a single-stage approximation; this provides the multi-stage extension
- Implementation complexity: HIGH (stochastic programming requires specialized solvers)
- A simplified two-stage version could be a practical Phase 5 plugin
