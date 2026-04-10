# A Robust Optimization Model for R&D Project Portfolio Risk Response Decision-Making Considering Risk Interaction and Regret Perception

**Authors:** (Journal of Industrial and Management Optimization)
**Date:** 2024
**Journal:** Journal of Industrial and Management Optimization
**URL:** https://www.aimsciences.org//article/doi/10.3934/jimo.2024073

## Abstract & Key Findings

Develops a robust optimization model for R&D portfolio risk response with dual objectives:

1. **Maximize weighted risk response effect** -- how well the portfolio mitigates identified risks
2. **Minimize average regret value** -- minimax regret approach ensures no single risk subject bears disproportionate exposure

Key features:
- Risk interaction modeling between projects (risks amplify or cancel)
- Polyhedral uncertainty sets for uncertain risk response costs
- Converts robust model to tractable linear programming
- Minimax regret criterion: select the portfolio that minimizes the maximum difference between actual outcome and the best possible outcome under any scenario

## Relevance to PrismOS

The minimax regret approach is a practical alternative to expected-value maximization:
- Current greedy-by-PI maximizes expected value but ignores worst-case scenarios
- A "robust portfolio" mode could show the portfolio that performs best under the worst case
- Useful for risk-averse portfolio managers or volatile industries
- Implementation complexity: MODERATE (LP formulation is standard; the UI challenge is explaining minimax regret to users)
