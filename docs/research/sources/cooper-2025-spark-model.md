# Making Go/Kill Decisions for AI in NPD: The SPARK Model

- **Authors**: Robert G. Cooper
- **Date**: October 2025
- **Source**: IEEE Engineering Management Review, Vol. 53, No. 5, pp. 46–51
- **DOI**: 10.1109/EMR.2024.3519998
- **URL**: http://www.bobcooper.ca/images/files/articles/5/Making_Go_Kill_DecisionsAIAppsNPDTheSPARKModelEMR2025.pdf

## Summary

Cooper presents SPARK, a seven-factor scorecard for go/kill decisions on projects that adopt AI for NPD. At each gate of the RAPID process, gatekeepers score each factor from 0 to 10. Weights turn the scores into a total out of 100, and 65 typically marks a "positive project". Perplexity Pro built the model from Cooper's research on why AI projects fail and from technology-development scorecards. Cooper argues that scorecards beat intuition and that NPV is unreliable for AI projects.

## Key Findings

### Context
- Abstract: "over 40 proven applications in NPD and 400+ vendor solutions"; "low global adoption rates (23%) and high AI failure rates (up to 80%)".
- A Deloitte study found that only 18%–36% of organizations got the benefits they expected from AI. 37% of managers find estimating AI's business value a challenge (Mittal et al., 2022).
- Two common reasons for failure: technical problems from poor data or overambitious projects, and choosing low-impact projects.
- NPV is unreliable under this much uncertainty, but "NPV is included in the scorecard". Table 1 has no separate NPV factor (inferred: it may fall under business impact or cost).

### Table 1: SPARK factors and weights
Each factor statement is "scored 0–10 where 10 = strongly agree and 0 = strongly disagree".

| Factors (Main criteria) | Statement, in brief | Weight |
|-|-|-|
| 1. Strategic alignment | Fits the objectives and strategy of the business's overall AI initiative | 2.0 |
| 2. Business impact | High impact and value for NPD: economic benefits, productivity, faster development | 2.0 |
| 3. Technical feasibility | Mature, reliable technology; skills to install and test; vendor meets vetting criteria | 1.5 |
| 4. Data availability and quality | Enough high-quality data for training and production | 1.5 |
| 5. Cost and resource requirements | Reasonable costs; money and people available | 1.0 |
| 6. Ease of implementation | Easy integration, user-friendly software, simple training | 1.0 |
| 7. Ethical issues, risks, and regulatory compliance | Ethics, privacy, IP security and compliance are clear and manageable | 1.0 |

- "In use, the weights for each Factor are multiplied by the 0–10 scores and added to get the SPARK project score out of 100." The weights sum to 10.0, so all tens give 100 (inferred, arithmetic).
- Strategic alignment: "A low score here could terminate the project." No threshold is given.

### Use at gates and in portfolio reviews
- At every gate of the RAPID process, senior managers "independently rate the project on each criterion in Table 1".
- The average evaluator's score is the key indicator, "with scores of 65 out of 100 typically denoting a “positive project.”" The paper does not say whether exactly 65 passes.
- If the average is positive and the gatekeepers agree, the project moves forward and gets resources for the next stage.
- Each evaluator's ratings are shown at the gate meeting to prompt a frank discussion. Figure 2 (a six-person evaluation) and Figure 3 (strengths and weaknesses) are images, so their values are not in the extracted text.
- Portfolio reviews ("often quarterly") rank all AI projects by a productivity index derived from NPV, alongside the latest scorecard score. Projects below the resource threshold go on hold.

### Why scorecards
- In NPD, management go/kill decisions are "correct only about 30% of the time" at the predevelopment gate (Knudsen et al., 2023).
- Some scorecards have reached "over 80% correct decisions", "nearly tripling the accuracy of conventional management decisions" (Bronnenberg et al., 1988, "A Dutch test with the NewProd model").
- The abstract claims an advantage of "almost a factor of three" for "Valid scoring models, such as SPARK". The only evidence cited tests a different scorecard (inferred: SPARK itself was not tested).
- For SPARK itself, the paper claims only "face validity". It reports no test of SPARK against project outcomes.
- Averaging across evaluators gives a better signal than any single evaluator, because almost no one evaluator is "average".

### How SPARK was built
- SPARK was first outlined briefly in Cooper and Brem's 2025 RAPID article. Perplexity Pro received Cooper's findings on why AI projects fail and criteria from technology-development scoring models. It searched online for more and "was asked to create the scoring model itself", weights included.
- SPARK stands for "Scoring Projects for AI R&D Knowledge". AI also created the acronym.

### RAPID
- Figure 1 is the "RAPID technology acquisition and deployment process map for AI in NPD". The figure is an image, so its stage and gate names are not in the extracted text.

## Relevance to PrismOS

- **S-11 SPARK scorecard and S-12 RAPID track**: Table 1 gives the seven factors, the weights (2.0, 2.0, 1.5, 1.5, 1.0, 1.0, 1.0), the 0–10 scale and the 100-point total. Treating 65 itself as passing ("65 or above") is a PrismOS reading. The paper gives no knock-out number for strategic alignment. Take RAPID stage names from the RAPID papers, not from this one.
- **Report 30, adoption statistics (C18)**: 23% adoption and up to 80% failure (abstract), and 18%–36% getting the expected benefits (Deloitte). These are 2022-2024 sources cited in a 2025 paper, so date them in the docs.
- **Docs wording**: SPARK has face validity only. Do not call it validated against project outcomes.
