# Value-Based Scorecard (VBS)

> Synthesized from Reports 30, 24, 19 and 01, and the 2023 VBS paper read in full. Last updated: 2026-12-12.

## Summary

The Value-Based Scorecard (VBS) is Cooper and Sommer's gate and portfolio scorecard. It rates a new-product project on three factors: strategic and mission importance (S), reward versus risk (R) and likelihood of winning (W). It has 10 items, each scored 0-10 by the gatekeepers. Each factor is the weighted sum of its items. The project score is the cube root of S × R × W, times 10, so the three factors multiply instead of adding: a zero on any factor gives the project zero.

The 2023 paper publishes suggested weights. An earlier version of this page said the weights were unpublished and gave a different item list. Both were wrong (report 30).

## Key Facts

- **10 items in 3 factors**: Strategy and mission (2 items), Reward versus risk (2 items), Likelihood of winning (6 items)
- **0-10 scale per item**, with anchor phrases at 0, 5 (neutral) and 10
- **Suggested weights are published** (2023, Table 2). Cooper calls them "just suggestions" and recommends that a business set its own, for example by paired comparison
- **Total = 10 × ∛(S × R × W)**, out of 100. "Combining the three value factors is not a compensatory or additive model"
- **Acceptable score**: "Usually, a score of 60 or 65 is considered acceptable to continue the project" (Eco-Stage-Gate, 2025). The 2023 worked example uses 60 as "the minimum acceptable in this business unit"
- **A 12-item version** with sustainability items appears in Eco-Stage-Gate (2025). Its weights are not published
- **Complements PRISM, does not replace it**: PRISM estimates a project's Ps; the VBS ranks projects for funding

## Details

### The 10 items and their suggested weights (2023)

Source: Cooper and Sommer, IEEE EMR 51(1), March 2023, Table 2. Weights add to 1 within each factor (the W weights, as printed, add to 0.999).

**S. Strategy and mission: importance**

| Item | Covers | Weight |
|-|-|-:|
| a) Important to our business's strategy | Targets strategically important markets, product types and technologies | 0.50 |
| b) Important to our business's mission | For example ESG, a smaller carbon footprint, a better customer experience | 0.50 |

**R. Reward versus risk**

| Item | Covers | Weight |
|-|-|-:|
| a) NPV | Value to the shareholder at a risk-adjusted discount rate. 0: negative or zero; 10: very positive | 0.50 |
| b) PI | Resource efficiency. 0: below the portfolio's average PI; 5: about average; 10: above average | 0.50 |

**W. Likelihood of winning**

| Item | Covers | Weight |
|-|-|-:|
| a) Unique superior product | Differentiated; unique features and benefits; product quality; customer feedback | 0.307 |
| b) Market attractiveness | Market size, growth and need; a broad market; not intensely or price competitive | 0.234 |
| c) Leverages our core competencies | Our development technology, marketing and operations skills and resources | 0.200 |
| d) Value in use | Economic benefits for customers: lower price or lower cost in use | 0.136 |
| e) Familiarity | Familiar markets, technologies and applications score higher than new ones | 0.062 |
| f) Technical fit and feasibility | Size of the technical gap; technical complexity; R&D and engineering resources | 0.060 |

The six W items are the ones Cooper's success research finds most predictive of new-product outcomes (2023, Table 1).

### The project score

```
S = Σ (weight × item score) over the S items     (0-10)
R = Σ (weight × item score) over the R items     (0-10)
W = Σ (weight × item score) over the W items     (0-10)

Project value score = 10 × ∛(S × R × W)          (0-100)
```

This is the geometric mean of the three factors, times 10. High scores on two factors cannot make up for a low score on the third. Each gatekeeper scores the items, the averages are shown at the meeting, and the debate is part of the method: "the project score is not what is important here—the process that the management team goes through is what makes the difference" (Eco-Stage-Gate).

### The 12-item version in Eco-Stage-Gate (2025)

Table 3 of the Eco-Stage-Gate paper adds sustainability to each factor:

- **Will we win?** The same six items, with green benefits, green markets and eco-skills written into them.
- **Reward versus risk.** Economic value if successful (for example NPV), Productivity Index, and an acceptable risk level (for example the risk/reward ratio).
- **Fit with strategy and sustainability mission.** Strategically important markets, products and technologies; alignment with the firm's sustainability strategy and mission; an eco-friendly product across its whole life cycle.

The factors are computed the same way, but the item weights are not shown. PrismOS uses the 2023 weights.

### How VBS complements PRISM

| Aspect | PRISM | VBS |
|-|-|-|
| Purpose | Estimate a project's probability of success | Rank projects for funding |
| Output | Score and Ps | Project value score out of 100 |
| Structure | 7 criteria, 20 sub-factors, added | 3 factors, 10 items, multiplied |
| Financials | None | NPV and PI (the R factor) |
| Strategy | None (a scored strategic-fit criterion is under study, report 30) | The S factor |
| Gate line | 65 | 60 or 65 |

Four W items repeat PRISM constructs: unique superior product (PRISM Product Advantage), market attractiveness (Market Attractiveness), core competencies (the two Leverages criteria) and technical fit (Technical Feasibility). The S and R factors, value in use and familiarity have no PRISM counterpart.

## PrismOS Implementation Status

| Feature | Status | Notes |
|-|-|-|
| VBS scorecard with the 2023 weights and cube-root total | Done | S-09: `modules/strategy/model/vbs.ts`, the scorecard section on a project's PRISM page and the one-pager line |
| 0-10 score buttons (VBS anchors start at 0) | Done | S-10 |
| 12-item sustainability version | Not planned | Weights not published |

## Sources

- Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for New Products." IEEE Engineering Management Review, 51(1): 172-182. DOI: 10.1109/EMR.2023.3260319. Author PDF: http://www.bobcooper.ca/images/files/articles/0/Value-Based_Strategy-Reward-Win_Portfolio_Management_for_New_Products__Cooper__Sommer_-_EMR_2023.pdf
- Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation." IEEE Engineering Management Review, 53(5). DOI: 10.1109/EMR.2024.3493492. Author PDF: http://www.bobcooper.ca/images/files/articles/5/EcoStageGateCooperEMROct2025.pdf
- Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3). DOI: 10.1080/08956308.2023.2183004.
- [Report 30: Cooper in the AI Era, 2024-2026](../30-cooper-ai-era-2024-2026.md): the correction to this page
- [Report 24: ESG/Sustainability Scoring](../24-esg-sustainability-scoring.md): the earlier reconstruction, now superseded here
- [Report 19: Cooper Publications 2024-2026](../19-cooper-publications-2024-2026.md)
