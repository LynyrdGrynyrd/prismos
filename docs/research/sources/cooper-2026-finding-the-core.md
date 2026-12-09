# Finding the CORE: How an AI Meta-Construct Sharpens New-Product Investment Decisions

- **Authors**: Robert G. Cooper
- **Date**: October 2026
- **Source**: Product Development Institute, Business Publications (a Spotlight Article). A shorter version ran on PDMA kHUB on October 29, 2026 as "Finding the CORE Truth: How a Consensus of AI Models Sharpens New-Product Investment Decisions".
- **URL**: http://www.bobcooper.ca/images/files/articles/6/SharpenNewProductInvestmentDecisionsFindingCORE.pdf

## Summary

Cooper had five AI models score 36 past new-product projects with AI-PRISM. He compared their scores with those of the management teams that scored the same projects about ten years earlier. Factor analysis found one strong factor shared by three models: Claude, Perplexity Pro and DeepSeek. He names it CORE, the "Consensus of Rational Evaluators". On the 20 projects with classifiable outcomes, CORE classified 12 correctly and management classified 5. Cooper says the mean of the three models' scores is close enough to CORE for practical use. He treats AI scores as "a second opinion, not a verdict".

## Key Findings

### Design
- 36 projects from different businesses were scored "about a decade ago" by management teams of six to ten managers using "similar, although not identical, scorecards". The author attended all 36 scoring sessions.
- Five AI models ran AI-PRISM independently: Claude, Gemini, Perplexity Pro, DeepSeek and ChatGPT. Total Project Scores (TPS, out of 100) "generally fell between 50 and 80".

### Table 2: mean TPS and estimated SD, 36 projects
| Evaluator | Mean TPS (0–100) | Mean SD (points out of 100) |
|-|-|-|
| Claude | 62.5 | 1.48 |
| Gemini | 67.5 | 3.54 |
| Perplexity Pro | 61.8 | 1.46 |
| DeepSeek | 72.5 | 1.29 |
| ChatGPT | 63.8 | 3.92 |
| Average of the five AI models | 65.6 | 2.34 |
| Management teams | 63.3 | 12.21 |

- Table 2 note: "The five-model mean of 65.6 also happens to be very close to the 65-out-of-100 cut-off typically used at the gate meetings to separate “good” from “weak” projects."
- Three spreads: within one model, 2.34 points on average (Table 2). Across models for the same project, "1.33 points on average" (in no table). Management teams, 12.21 (Table 2; the text rounds it to 12.2).
- Cooper adds that this comparison "does not establish that the AI assessments are more accurate".

### How AI SDs are now estimated
- Repeated AI runs "typically yield a very low SD", so AI-PRISM no longer measures SD over runs. "The first, carefully reasoned assessment serves as the best estimate of the TPS."
- The model then estimates variation from how clear and consistent the information is, how far the idea is from established knowledge, and the range of plausible expert opinion. Read the result "as model-estimated uncertainty, not as observed variation across repeated assessments."

### Agreement and factors (Tables 3 to 6)
- Table 3: Claude and Perplexity Pro r = 0.866; Perplexity Pro and DeepSeek 0.754; Gemini and management 0.865. The significance threshold is "critical R = 0.424 for n = 36".
- Table 4: each model vs the cross-model mean, average R 0.79; models vs one another, average R 0.55; management vs the cross-model mean, R 0.66 and R² 0.44.
- Table 5: two factors explain 81.4% of the variance. The second factor failed a parallel-analysis test.
- Table 6 (CORE): one factor explains 84.5% across three models. Loadings: Perplexity Pro 0.953, Claude 0.926, DeepSeek 0.878.

### Back-test (Table 7)
- 8 of the 36 projects became successes (about 22%). 16 are "might-have-been projects" with unknown outcomes. The test uses the 20 classifiable projects: 8 successes and 12 failures.

| Prediction | Management: became successes | Management: were failures | Management: total | CORE: became successes | CORE: were failures | CORE: total |
|-|-|-|-|-|-|-|
| Predicted success | 5 | 12 | 17 | 5 | 5 | 10 |
| Predicted failure | 3 | 0 | 3 | 3 | 7 | 10 |
| Total (actual outcomes) | 8 | 12 | 20 | 8 | 12 | 20 |

- Table 7 note: "“Predicted success” means a high TPS (above 65); “predicted failure” means a low TPS (below 65)." The note does not say where a score of exactly 65 falls (inferred).
- Management got 5 of 20 right (25%). CORE got 12 of 20 right (60%), "2.4 times that of management". The opening box says "about 2.5 times".
- Both found 5 of the 8 successes. CORE flagged 7 of the 12 failures; management flagged none.
- Cautions: the sample is small, and the three CORE models "were selected after examining the data, so the 60% accuracy is probably optimistic; no formal significance test was applied to the difference."

### Practical rule
- The three-model mean correlates with the CORE factor scores "between 0.87 and 0.95". "The bottom line: use the average of the three models’ scores to rate the project."
- Post-script: those three models "happened to align better this time and for this data, but it could be another set of AI models the next time."

### What is not shown
- Table 1 note: "The 7 factors and 20 sub-questions are weighted (weights not shown; they differ by project type)." "Zero-to-ten scores" on the sub-questions combine "by weighted addition" into the factors, and the factors combine the same way into the TPS.
- AI-PRISM turns the TPS into a probability of success "using empirically derived algorithms (not shown)."
- The body of Table 1 and the per-project across-model SDs are not in the extracted text.

### Strategic fit
- Post-script: the dropped second factor "captured how large, global and strategically central the opportunity is". In this study, strategic fit was only a yes/no knock-out question. Cooper suggests making it a weighted, scored criterion: "We are working on that now."

### Differences in the kHUB version
- The five-model average appears as 65.5 and as 65.1 (Table 2 here: 65.6). Two factors explain 79.8% (here 81.4%), and Factor 2 explains 18.7%. Management's average correlation with the five models is 0.48 (R² 24%).

## Relevance to PrismOS

- **P-03 AI jury**: supports independent scoring by several models, a consensus from the models that agree, and a visible gap between the team and that consensus ("Probe the gaps. Where management’s scores diverge sharply from the AI consensus, examine the assumptions behind the difference before approving the project."). Cooper wants to "keep human judgment and accountability in the gate decision", so the consensus stays out of the team score. The Table 2 means can serve as a test fixture. The paper gives no numeric agreement band.
- **P-04 output parity**: AI-PRISM states its own SD for a single assessment. PrismOS should label a stated SD as model-estimated uncertainty and not derive SD from repeated runs.
- **P-07 65-point line**: Tables 2 and 7 both use 65. Table 7 says "above 65" and "below 65", so how the tool treats exactly 65 is a PrismOS convention (inferred).
- **P-09 Ps gap note**: the weights "differ by project type", and the TPS-to-Ps algorithm is "not shown". AI-PRISM sub-questions are scored zero-to-ten, while PrismOS scores 1-10.
