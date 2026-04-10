# Technology Portfolio Management: Optimizing Interdependent Projects Over Multiple Time Periods

**Authors:** Michael W. Dickinson, Anna C. Thornton, Stephen Graves
**Date:** 2001
**Journal:** IEEE Transactions on Engineering Management, 48(4), 518-527
**URL:** https://ieeexplore.ieee.org/document/969439/
**Citations:** ~300+

## Abstract & Key Findings

Presents a deterministic nonlinear integer programming model for optimizing a portfolio of technology/product development projects at Boeing. Key contributions:

1. **Project interdependency modeling** -- introduces a synergy matrix with 0-1 interval real numbers to quantify positive/negative interactions between projects
2. **Multi-period optimization** -- projects span multiple time periods with time-varying resource requirements
3. **Nonlinear integer programming** -- captures nonlinear synergy effects that linear models miss

The synergy matrix approach allows the optimizer to prefer combinations of projects that amplify each other's value while avoiding redundant or conflicting investments.

## Relevance to PrismOS

Highly relevant for Phase 5. PrismOS currently treats projects as independent (no synergy/dependency modeling). Dickinson's synergy matrix is a practical, implementable approach:
- Could be added as an optional input in the scenario planner
- Enables the optimizer to find portfolios where project combinations create more value than the sum of parts
- The matrix format is UI-friendly (grid of project-pair interactions)
- Implementation complexity: moderate (requires extending the optimizer to handle pairwise value adjustments)
