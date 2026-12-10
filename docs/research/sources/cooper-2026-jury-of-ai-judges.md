# A "Jury of AI Judges": A Better Way to Make High-Risk Decisions in Business

- **Authors**: Robert G. Cooper
- **Date**: November 16, 2026 (kHUB post date)
- **Source**: PDMA Knowledge Hub (kHUB), Body of Knowledge, Product Innovation Process
- **URL**: https://community.pdma.org/knowledgehub/bok/product-innovation-process/a-jury-of-ai-judges-a-better-way-to-make-high-risk-decisions-in-business

## Summary

A short, general follow-up to Cooper's CORE study. He proposes asking several AI models the same question independently, checking whether they agree, and averaging only the models that agree. When they disagree, investigate instead of averaging. The jury informs management; it does not decide. Cooper says the method fits any decision that produces a score, a number or a go/no-go call.

## Key Findings

### From one judge to a jury
- "Imagine assembling a jury of five or six different AI models". Each gets the same information, objectives and question, and "none sees the answers or reasoning of the others."
- There are three ways to combine the answers: majority rule, the average, or a statistical approach that finds the common signal.
- Majority rule "treats every model’s recommendation as an equally valid vote", ignores how strong each assessment is, and "may simply reproduce a shared bias among models". Outliers, incompatible scoring patterns or shared errors can distort an average.

### CORE evidence (restated from the CORE study)
- Here CORE is spelled out as "Construct from Rational Evaluators". The CORE paper itself says "Consensus of Rational Evaluators".
- 36 NPD projects "evaluated 5-10 years earlier", five AI models and a common scorecard. Three models "strongly agreed".
- "CORE correctly predicted 60% of the projects, compared to 25% for management in our sample."
- Cooper calls it a "relatively small study" whose results "should not be taken as proof that AI will outperform managers in every decision."

### The practical rule
- "When several independent AI models substantially agree in their assessments, the arithmetic average of their agreed assessments is very close to the common underlying CORE signal."
- "The important first step is to establish whether a meaningful degree of agreement among AI models exists." The article gives no number for meaningful agreement.
- "If they disagree substantially, don’t force an average. Investigate why." One model may have spotted a risk the others missed. "The disagreement itself can be valuable information."
- The rule is "a practical approximation, not a mathematical guarantee that the result will equal CORE."

### Seven steps
1. Define the decision.
2. Assemble the evidence: give every model the same material.
3. Select multiple models: "five or six diverse AI models from different providers".
4. Ask independently: "Do not share one model’s answer with another." Ask each for its analysis, a recommendation and, where it fits, a numerical score.
5. Compare the judgments: look for agreement, differences and outliers.
6. Combine: average the models that agree, and investigate any disagreement that remains.
7. Bring the findings to management: "The jury provides decision support, not a decision." "Management must challenge the conclusions, consider the risks, and make the final call."
- For repeated decisions, compare the jury's recommendations with known outcomes over time.

### Supporting research cited
- Plisiecki et al.: 50 AI models, 45 psychological questionnaires, one dominant shared dimension.
- Burnell et al.: 29 LLMs, 27 cognitive tasks, three dimensions ("reasoning, comprehension, and core language modelling").
- Maimon et al.: 60 LLMs, 44 tasks, a smaller set of underlying skills.
- Verga et al.: a panel of diverse models beat a single large judge across six evaluation datasets, with less bias and cost.
- Kamen and Kamen: ten models, 8,660 examples, up to 65% better classification than the strongest single model.
- Speer: use confirmatory factor analysis, not plain correlations, to establish the reliability of AI scores.

## Relevance to PrismOS

- **P-03 AI jury**: supports one independent vote per model, an agreement check before any average, a consensus drawn only from the models that agree, and no consensus when they disagree. Cooper gives no agreement band, so P-03's 5-point band is a PrismOS convention.
- **P-03 prompt independence**: "Do not share one model’s answer with another." The same logic argues for keeping the team's own score out of the prompt (inferred).
- **P-05 AI never votes**: "The jury provides decision support, not a decision." Management makes the final call.
