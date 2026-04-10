# Moneyball for New Product Development

- **Authors**: Robert G. Cooper
- **Date**: February 2026
- **Source**: PDMA kHUB / IEEE Engineering Management Review (accepted)
- **URL**: https://www.academia.edu/165246907/Moneyball_for_New_Product_Development_Feb_2026_Cooper

## Summary

Drawing on the "Moneyball" analogy from baseball — where data and algorithms revolutionized player selection decisions — Cooper argues that NPD organizations should similarly augment human judgment with AI prediction tools to make smarter investment bets. The paper positions AI-PRISM as a practical, middle-path decision support tool (not an autonomous decision-maker) that serves as a rigorous reality check for project teams and an additional unbiased evaluator at gate meetings.

## Key Findings

- AI-PRISM evaluates proposed projects against 20 established criteria that distinguish likely winners from probable failures
- Introduces a **Source Quality Rating Framework** that weights information sources by credibility
- Uses simulated multiple runs to approximate how a panel of experts might score the same evidence
- By integrating Ps (probability of success) into ECV, AI-PRISM potentially doubles R&D productivity
- AI-PRISM identifies project strengths, weaknesses, and key risks; suggests mitigation strategies
- Core message: organizations that augment human judgment with robust AI prediction tools will reduce "zombie projects" and gain competitive advantage

## ECV Integration

The paper explicitly shows AI-PRISM's Ps output feeding into ECV calculations:

**ECV = Ps × PV − (D + C)**

Where:
- Ps = probability from AI-PRISM assessment
- PV = present value of future earnings
- D = development costs
- C = commercialization/launch costs

## Relevance to PrismOS

- **Source Quality Rating**: Consider implementing a data-quality indicator alongside PRISM scores to flag when input data is weak
- **Multiple-run simulation**: The simulated panel approach could inform Monte Carlo integration with PRISM scoring
- **ECV formula shown matches PrismOS Gate 5 simplified formula** — no formula changes needed
- **Zombie project detection**: Feature opportunity for flagging stalled projects with declining Ps over successive reviews
