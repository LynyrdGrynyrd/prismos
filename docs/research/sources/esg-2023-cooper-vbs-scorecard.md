# Value-Based Strategy-Reward-Win Portfolio Management for New Products

- **Authors**: Robert G. Cooper, Anita F. Sommer
- **Date**: March 2023
- **Source**: IEEE Engineering Management Review, 51(1): 172-182
- **DOI**: 10.1109/EMR.2023.3260319
- **URL**: http://www.bobcooper.ca/images/files/articles/0/Value-Based_Strategy-Reward-Win_Portfolio_Management_for_New_Products__Cooper__Sommer_-_EMR_2023.pdf
- **Companion**: Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3). DOI: 10.1080/08956308.2023.2183004.

> Rewritten 2026-12-09 from the full text (author PDF). The earlier version of this summary was reconstructed from secondary sources and had the wrong item list, no weights and a wrong DOI (report 30).

## Summary

Cooper and Sommer argue that a single financial number such as NPV or PI cannot capture the "value of the project" once ESG goals and the customer's experience matter. They introduce the value-based scorecard (VBS): three value factors, strategic and mission importance (S), reward versus risk (R) and likelihood of winning (W), made up of 10 items. Gatekeepers score each item 0-10. The three factor scores are multiplied and the cube root taken, so a project needs all three. The paper gives suggested weights, a worked example and the charts used at gate meetings.

## Key Findings

### The 10 items and suggested weights (Table 2)

| Factor | Item | Weight |
|-|-|-:|
| S. Strategy and mission | a) Important to our business's strategy | 0.50 |
| | b) Important to our business's mission (for example ESG, a smaller carbon footprint, a better customer experience) | 0.50 |
| R. Reward versus risk | a) NPV at a risk-adjusted discount rate | 0.50 |
| | b) PI, compared with the portfolio's average PI | 0.50 |
| W. Likelihood of winning | a) Unique superior product | 0.307 |
| | b) Market attractiveness | 0.234 |
| | c) Leverages our core competencies | 0.200 |
| | d) Value in use | 0.136 |
| | e) Familiarity | 0.062 |
| | f) Technical fit and feasibility | 0.060 |

- Each item has anchor phrases at 0, 5 (neutral) and 10.
- The six W items are the ones the success research finds most predictive of new-product outcomes (Table 1).
- "The weights are just suggestions." A business can set its own, for example by a one-time paired comparison of the items.

### The project score

- Each factor is the weighted sum of its item scores, out of 10.
- "The three 0–10 factors (S-R-W) are multiplied together, and then the cube root is taken." "Taking the geometric mean yields a combined factor score out of 10, which is multiplied by 10 to yield the total Project Value Score out of 100."
- The model is not compensatory: a high score on one factor does not make up for a low score on another. A zero on any factor gives a project value of zero.

### Use at gates

- Each gatekeeper scores the project independently. The scores are shown on a screen at the gate meeting, and items with large differences between gatekeepers are discussed.
- X-Y plots of the factors (Figure 4) show where a project sits; the upper-right quadrants are the "potential stars".
- Worked example: the average evaluator gives the project 67.8, "a 'Go' (60 is the minimum acceptable in this business unit)".

## Relevance to PrismOS

- **S-09 Value-Based Scorecard**: the items, anchors, weights and cube-root total above are what S-09 implements. The R factor uses NPV and PI, which PrismOS already computes per project.
- **S-10 score control**: the anchors start at 0, so the VBS needs 0-10 buttons where PRISM uses 1-10.
- **Eco-Stage-Gate (2025)** has a 12-item version with sustainability items whose weights are not published; see `docs/research/wiki/vbs-scorecard.md`.
