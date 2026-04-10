# Assessing New Product Development Project Risk by Bayesian Network with a Systematic Probability Generation Methodology

**Authors:** Kwai-Sang Chin, Da-Wei Tang, Jian-Bo Yang, Shui Yee Wong, Hongwei Wang
**Date:** 2009
**Journal:** Expert Systems with Applications, 36(6), 9879-9890
**URL:** https://www.sciencedirect.com/science/article/abs/pii/S0957417409001365
**Citations:** ~200+

## Abstract & Key Findings

Proposes using Bayesian networks to assess NPD project technical risks at the early design stage. Key contributions:

1. **Four major risk nodes** -- R&D risk, supply risk, production risk, product reliability
2. **Systematic probability generation** -- methodology for generating conditional probabilities of multi-parent nodes
3. **Posterior updating** -- prior probabilities are updated to posterior probabilities after observing gate evidence
4. **Sensitivity analysis** -- ranks unobserved variables by impact on target risk nodes

The Bayesian network approach naturally handles the sequential information-reveal pattern of stage-gate processes: each gate review provides new evidence that updates project risk assessments.

## Relevance to PrismOS

Directly applicable to PrismOS's gate-based workflow:
- At each gate, new evidence (market data, technical results) updates project success probabilities
- Beta-Bernoulli conjugate pairs are computationally trivial to implement
- Could replace static Ps estimates with dynamic, evidence-updated probabilities
- The "prior -> gate evidence -> posterior" cycle maps perfectly to PrismOS's gate data model
- Implementation complexity: LOW-MODERATE (the math is simple; the UX challenge is helping users specify priors and evidence)
