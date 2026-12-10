# Finding the CORE Truth: How a Consensus of AI Models Sharpens New-Product Investment Decisions

- **Authors**: Robert G. Cooper
- **Date**: October 29, 2026 (kHUB post date)
- **Source**: PDMA Knowledge Hub (kHUB 2.0), Body of Knowledge: Product Innovation Process
- **URL**: https://community.pdma.org/knowledgehub/bok/product-innovation-process/finding-the-core-truth-how-a-consensus-of-ai-models-sharpens-new-product-investment-decisions

## Summary

Five AI models scored 36 past new-product projects with AI-PRISM. Cooper compares their scores with those of the management teams that scored the same projects about a decade ago. The models agree with each other far more than managers agree among themselves. Factor analysis finds one shared signal across three of the models, which Cooper calls CORE, the "Consensus of Rational Evaluators". On the 20 projects with known outcomes, CORE classified 12 correctly and management 5. Cooper calls the evidence "encouraging but preliminary".

## Key Findings

### Method as published
- AI-PRISM scores each project "from 0 to 10 on 20 sub-questions grouped under seven criteria" (Table 1). Weighted results roll up to a Total Project Score (TPS) out of 100, "which is then translated into a probability of success".
- Management teams of six to ten managers first scored the 36 projects at gate meetings, using "very similar scorecards as PRISM". Cooper attended all 36 sessions.
- Five models scored each project independently from the same project information: Claude, Gemini, Perplexity Pro, DeepSeek and ChatGPT.
- Agreement is judged by correlations (R-values, Figure 2) and by factor-analysis loadings (Figures 3 and 4). Models that "contribute little" are dropped. The text sets no numeric cut-off for dropping a model.
- Back-test rule: TPS above 65 = predicted success; below 65 = predicted failure.

### Scores and spread (Figure 1)
- The five-model average (65.8) and management's (63.3) sit near "the 65-point cut-off typically used at gate meetings". The next paragraph gives the five-model average as 65.6. DeepSeek runs high at 72.5.
- Average SD: 2.34 points for the five AI models vs 12.21 for management. The text does not say how the AI SDs were produced (for example, runs per project).

### Correlations (Figure 2)
- Management vs the five models: average R 0.48, so shared variability (R²) is 24%. Gemini tracks management closely.
- Model vs model: average R = 0.55. Each model vs the five-model mean: average R = 0.79. Claude–Perplexity Pro 0.866; Perplexity Pro–DeepSeek 0.754. ChatGPT is the outlier.
- Cooper's caution: "Consistency is not accuracy."

### Factor analysis and CORE (Figures 3, 4)
- All five models plus management: two factors explain 79.8% of the variability. Perplexity Pro, Claude and DeepSeek load on Factor 1. Gemini and management load on Factor 2 (18.7%). ChatGPT ties weakly to both.
- An AI review of the projects read Factor 2 as "strategic fit and importance". Cooper: "We are now adding a new strategic scaled criterion to PRISM."
- Without Gemini, ChatGPT and management, one factor explains 84.5% of the three remaining models' variability, with loadings from 0.878 to 0.953. That factor is CORE.

### Back-test against outcomes (Figure 5)
- 8 of 36 projects succeeded (about 22%). 16 had uncertain outcomes. The test uses the 20 classifiable projects: 8 successes, 12 failures.
- Management said "Go" on 17 of 20; 12 of those failed. It stopped none of the failures and flagged 3 winners as weak: 5 of 20 correct (25%).
- CORE: 12 of 20 correct (60%), "2.4-times managements’". Both found 5 of 8 winners; CORE flagged 7 of 12 failures, management none.

### How to use it
- When one factor dominates and loadings are high and similar, the simple average approximates it: "average the scores of several independent AI models".
- "Treat AI scores as a second opinion, not a verdict. Keep human judgment and accountability in the gate decision."
- If the models "disagree sharply", suspect the inputs, the criteria or the question.

### What the article does not publish
- Per-project scores for any model or for management. Figure 1 shows only each evaluator's mean, ±1 SD bar and range; Figure 5 shows counts.
- How TPS converts to a probability of success (Ps).
- Prompts, model versions, runs per model, factor-analysis settings, and the "two main tests" Factor 2 failed.
- How the models were kept from finding later outcomes online. AI-PRISM uses online searches and the projects are about ten years old, so outcome leakage is possible (inferred).
- Weights are not in the web text, but Table 1 (an image, checked in a PDF print of the article) lists them: criterion weights 2.8, 1.8, 1.4, 1.4, 1.4, 0.8, 0.4 (sum 10.0), plus sub-criterion weights.

## Relevance to PrismOS

- **P-03 AI jury and P-05 audit trail**: direct support for running several models on one project, comparing them, averaging those that agree and flagging sharp disagreement. Cooper treats AI as "a second opinion, not a verdict" and keeps accountability with people, which fits keeping jury scores out of the team score and the vote. Figure 4's note (PDF copy) says the three models and loadings apply only to this data set, so PrismOS should not hard-code which models form the consensus (inferred).
- **P-07 65-point line**: the article calls 65 the usual gate cut-off and uses TPS 65 as its success/failure line.
- **P-04 parity and P-08 Ps disclaimer**: Table 1's criterion weights match `modules/prism/model/prism-criteria.ts`, but several sub-criterion labels differ. For example, Table 1 puts 0.40 on Compatibility with existing manufacturing facilities; the repo puts 4.0 on `Technology & expertise fit`. The Ps conversion is still unpublished, so the P-08 disclaimer stands.
- **Model change ahead**: Cooper is adding a scaled strategic criterion to PRISM. That would change the 7-criterion model PrismOS implements.

## Claims to check

Line numbers refer to the input files. "..." means `/tmp/claude-0/s/472842157222/scratchpad/cooper`.

**cooper-2026-ai-perfect-storm.md** (`.../txt/Perfect_Storm_for_AI_-_Cooper_-_Aug_2026.txt`)
1. 80% failure rate and "double" IT, lines 31-34: "over 80% of enterprise AI initiatives fail" / "That 80% rate is double the failure rate of traditional IT projects."
2. Table 3, July row, line 217: "July 2026 30–40% 40–55% 90–95% 2–8% 12 trillion tokens". Jan row, line 216: "65%–75% 25–35% 90+ % ≈ 1% 3 trillion tokens".
3. The 58% figure conflicts with Table 3, line 201: "approximately 58% of global token volume by late July 2026". Reference titles at lines 536-540: "Token Share Among American Firms Hits Record 58%" and "58% of US OpenRouter Traffic".
4. S&P 500 study, lines 86-87: "only 11% of S&P 500 firms had deeply integrated AI" / "another 10% used AI in producing goods or delivering services".
5. Shake-out window and RAPID stages. Lines 273-274: "approximately 2026–2031, with the most pronounced consolidation occurring around 2028–2030". Lines 412-413: "define the business problem, run a controlled pilot, validate measurable value, and then scale".

**cooper-2026-ai-adoption-paradox.md** (`.../txt/AIAdoptionParadoxISBMAug2024.txt`)
1. Date, line 6: "August 2026". N7's endnote 12 (Perfect Storm file, lines 487-489) cites it as "(2024)". Supporting 2026: line 55, "our study two years ago"; line 287, a reference dated "June 19, 2026".
2. Abandonment rate, lines 11-12: "42% of companies abandoned most of their AI initiatives in 2025 [2]".
3. Failure range and MIT reading. Lines 15-16: "approximately 80% to 95% of AI initiatives either stall permanently at the pilot stage or fail to produce tangible ROI". Lines 24-25: "the pilot-to-production success rate for task-specific AI tools was actually 25%".
4. AI-built method. Line 315: "We accessed the 15 reports below". Lines 50-54: "Perplexity Pro was next used to review these many articles" … "The AI also rated and scored these causes (see Figure 1)".
5. RAPID and the data gate. Line 239: "RAPID is a four-stage, four-gate model". Line 120: "No AI project proceeds without a minimum viable data set, clearly defined sources, and ownership."

**cooper-2026-why-ai-projects-fail.md** (`.../khub/why-ai-projects-fail-even-when-the-ai-works.txt`)
1. MIT split, line 109: "95% of the informal projects failed compared to 60% failure for official projects".
2. S&P figures, line 110: "abandoning an average of 46% of their generative AI proof-of-concepts before production" / "rose from 17% to 42%".
3. Deloitte pilots, line 118: "only 25% of respondents had moved 40% or more of their AI pilots into production".
4. IRR vs payback, line 123: "An initiative promising a 40% IRR (internal rate of return) over five years may be inferior to one producing a smaller return, but with a payback period of 12 months."
5. Agents and the autonomy rule. Line 152: "62% of respondents said their organizations were at least experimenting with AI agents, while 23% reported scaling". Line 154: "The higher the consequence of error, the lower the permissible AI autonomy."

**cooper-jones-2026-governance-is-back.md** (`.../khub/governance-is-back.txt`)
1. Date and URL. Line 38: "posted 09-09-2026 00:00". The page's permalink (line 134) includes a /knowledgehub/ segment that the brief's URL lacks: "https://Community.pdma.org/knowledgehub/blogs/robert-cooper/2026/09/09/governance-is-back".
2. HBR figures, line 63: "only 26% of companies produce a working AI product and just 4% see meaningful ROI".
3. McKinsey figure, line 76: "91% of companies don't feel prepared to deploy gen AI responsibly".
4. Cooper's two gate sets. Line 94: "Four stages, each separated by decision gates that confirm feasibility, user acceptance, and business value". Line 103: "executive commitment, build/buy decision, pilot authorization, scale decision".
5. "13 sources" is my own count of the list on lines 52-107; the post does not state a number.

**cooper-2026-core-truth-khub.md** (`.../khub/finding-the-core-truth-how-a-consensus-of-ai-models-sharpens-new-product-investment-decisions.txt`)
1. Five-model mean is inconsistent. Line 114: "The five-model average (65.8)". Line 116: "The five AI models averaged 65.6 points". The other copy (`.../txt/COREMakingNPDDecsionsPDMAKHUBOct2026.txt`, lines 72 and 79) says "(65.5)" and "65.1".
2. SD comparison, line 116: "an average SD of 2.34 points for the five AI models versus 12.21 for management".
3. Back-test. Line 130: "A "predicted success" means a TPS above 65". Line 131: "Management classified only five of 20 correctly, an accuracy of 25%. CORE classified 12 of 20 correctly, an accuracy of 60%, or 2.4-times managements’."
4. CORE factor, line 127: "the three remaining AI models (84.5%)" / "from 0.878 to 0.953".
5. Weights and the new criterion. The weights appear only in the Table 1 image: page 3 of `.../pdfs/COREMakingNPDDecsionsPDMAKHUBOct2026.pdf`; the web image is `cooper-oct26-image1.png`, which I did not check. New criterion, line 126: "We are now adding a new strategic scaled criterion to PRISM." Also, line 111 cites reference [12], but the reference list ends at [11] (Speer, line 159).
