# AI-Driven Optimization of Project Portfolios in Corporate Ecosystems with Synergies and Strategic Factors

**Authors:** (ScienceDirect / Expert Systems with Applications)
**Date:** 2025
**Journal:** Expert Systems with Applications
**URL:** https://www.sciencedirect.com/science/article/pii/S0957417425032087

## Abstract & Key Findings

Combines XGBoost ML for synergy prediction with exact optimization (Pyomo + Gurobi) for portfolio selection. Key contributions:

1. **XGBoost predicts project synergies** from historical data (features: project characteristics, team overlap, technology similarity)
2. **Exact optimization** via mixed-integer programming selects the optimal portfolio subject to resource and strategic constraints
3. **15-23% portfolio value improvement** vs. manual selection in Nasdaq company dataset (March 2022 - March 2024)
4. **Strategic factor integration** -- not just financial value but strategic alignment scores

The hybrid approach uses ML where humans struggle (predicting complex synergy effects) and exact optimization where it excels (finding globally optimal selections under constraints).

## Relevance to PrismOS

Directly relevant for Phase 5 plugin architecture:
- The XGBoost synergy predictor could be a plugin that augments the base optimizer
- Requires historical project data (~2K tests/year at Aropha scale would build sufficient training data)
- The Pyomo/Gurobi stack is Python-based; PrismOS would need a Python microservice or WASM solver
- Implementation complexity: MODERATE-HIGH for the ML component, MODERATE for the optimization
- The 15-23% improvement claim is compelling for portfolio managers
