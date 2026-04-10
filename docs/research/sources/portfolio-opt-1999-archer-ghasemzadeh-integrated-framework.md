# An Integrated Framework for Project Portfolio Selection

**Authors:** Norman P. Archer, Fereidoun Ghasemzadeh
**Date:** 1999
**Journal:** International Journal of Project Management, 17(4), 207-216
**URL:** https://www.sciencedirect.com/science/article/abs/pii/S0263786398000325
**Citations:** ~900+

## Abstract & Key Findings

Presents an organized three-phase framework for project portfolio selection implemented as a DSS called PASS (Project Analysis and Selection System). The three phases are:

1. **Strategic considerations** -- projects must match strategic focus
2. **Individual project evaluation** -- scoring, financial analysis, risk assessment
3. **Portfolio selection** -- optimization subject to resource and strategic constraints

Key contribution: the framework allows decision makers to utilize a flexible array of methodologies at each stage, separating concerns so that each stage accomplishes a specific objective and creates inputs to the next. The framework is modular -- users choose techniques they find most suitable for each stage.

## Relevance to PrismOS

Directly relevant as PrismOS already implements a similar multi-phase approach (PRISM scoring -> ECV/financial -> portfolio optimization). Archer & Ghasemzadeh's framework validates the architectural separation of scoring, valuation, and optimization. Their PASS system is a conceptual predecessor to PrismOS's scenario planner. The Phase 5 plugin system could formalize this modularity.
