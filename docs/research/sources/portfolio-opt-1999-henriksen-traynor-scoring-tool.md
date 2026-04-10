# A Practical R&D Project-Selection Scoring Tool

**Authors:** Anne de Piante Henriksen, Ann J. Traynor
**Date:** 1999
**Journal:** IEEE Transactions on Engineering Management, 46(2), 158-170
**URL:** https://ieeexplore.ieee.org/document/759144/
**Citations:** ~200+

## Abstract & Key Findings

Presents an improved scoring technique for R&D project evaluation and ranking based on four criteria: Relevance, Risk, Reasonableness, and Return (the "4 Rs"). The model incorporates tradeoffs among evaluation criteria, producing a figure of merit that is combined with a scaled funds request to obtain a value index for each proposed project.

Key features:
- Weighted multi-criteria scoring with explicit tradeoff handling
- Value index = figure of merit / scaled resource request (analogous to PI)
- Practical enough for real-world application at organizations like NIST
- Accounts for risk, resource constraints, and decision-maker preferences

## Relevance to PrismOS

The Henriksen-Traynor value index is conceptually identical to PrismOS's Productivity Index (ECV / resourcesRemaining). Their scoring approach validates the multi-criteria weighted scoring model that PRISM implements. The "4 Rs" framework could inform additional scoring dimensions in Phase 5 plugins.
