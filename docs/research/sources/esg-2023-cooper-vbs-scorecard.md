# Value-Based Strategy-Reward-Win Portfolio Management for New Products

- **Authors**: Robert G. Cooper, Anita F. Sommer
- **Date**: 2023
- **Source**: IEEE Engineering Management Review (DOI: 10.1109/EMR.2023.3261858) and Research-Technology Management, 66(3), 19-31 (DOI: 10.1080/08956308.2023.2183004)
- **URL**: https://ieeexplore.ieee.org/document/10078254
- **Also**: https://www.tandfonline.com/doi/abs/10.1080/08956308.2023.2183004

## Summary

Cooper and Sommer introduce the Value-Based Scorecard (VBS), a 10-item multidimensional scoring model for NPD portfolio project selection and prioritization. The VBS is built on three main value factors -- Strategy-Reward-Win (S-R-W) -- and addresses the limitation that a single financial metric (NPV, PI, ECV) cannot capture the full value dimensions that determine project selection quality.

## The 10-Item VBS Scorecard

The VBS is organized into three dimensions with 10 items total:

### Dimension 1: Strategic & Mission (S)
Measures how well the project aligns with the company's strategic direction and sustainability mission.

1. **Strategic Alignment/Fit** -- Project aligns with the company's articulated innovation strategy and strategic arenas
2. **Strategic Importance** -- Project is critical to the company's future strategy (platform, breakthrough, or strategic necessity)
3. **ESG/Sustainability Policy Fit** -- Project meets corporate ESG goals, carbon footprint reduction targets, and sustainability commitments

### Dimension 2: Reward (R)
Measures the expected value creation from the project.

4. **Financial Reward** -- Expected financial return (NPV, ECV, IRR) relative to investment
5. **Market Attractiveness** -- Size, growth, and margin potential of the target market
6. **Customer Experience/Value** -- Degree to which the project creates superior customer value and experience
7. **Carbon Footprint/Environmental Benefit** -- Environmental value creation (reduced emissions, circular design, lifecycle improvements)

### Dimension 3: Likelihood of Winning (W)
Measures the probability of successful execution and market success.

8. **Product/Competitive Advantage** -- Unique, superior product with clear differentiation vs. competition
9. **Leverages Core Competencies** -- Project leverages the company's existing technical, marketing, and operational strengths
10. **Technical Feasibility** -- Technical gap is small, proof of concept exists, and resources are available

## Key Methodological Details

- Items are scored on a 0-10 anchored scale (similar to PRISM)
- Items within each dimension are weighted (weights not disclosed in public summaries)
- The three S-R-W dimensions can be weighted differently based on company priorities
- The VBS is designed for portfolio-level prioritization (ranking projects against each other)
- It complements rather than replaces project-level Ps prediction (PRISM)

## Relationship to PRISM

| Aspect | PRISM | VBS |
|--------|-------|-----|
| Purpose | Predict individual project success probability (Ps) | Rank and prioritize portfolio of projects |
| Level | Project-level | Portfolio-level |
| Output | Probability of success (0-100%) | Composite score for ranking |
| Criteria | 7 criteria, 20 sub-factors | 3 dimensions, 10 items |
| Overlap | Product Advantage, Market Attractiveness, Technical Feasibility, Leverages Strengths | Same constructs but at portfolio decision level |
| Unique to VBS | -- | Strategic alignment, ESG fit, customer experience, carbon footprint |
| Unique to PRISM | Customer Need Level (CNL), Environmental Factors (EF) | -- |

## Relevance to PrismOS

- **New scoring model**: VBS can be implemented as a portfolio-level scoring tool alongside PRISM's project-level Ps prediction
- **ESG integration**: Items 3 and 7 explicitly incorporate sustainability -- this is where Cooper's Eco-Stage-Gate connects to portfolio prioritization
- **Complementary to ECV**: VBS addresses the "value dimensions ECV misses" (strategic alignment, sustainability, customer experience)
- **Implementation**: VBS could use the same discrete 0-10 button group scoring UI as PRISM
- **Portfolio ranking**: VBS scores can be used for the "right side" of the bubble chart (value axis) while PI/ECV serves the financial axis

## Access Note

Full text is paywalled behind IEEE Xplore and Taylor & Francis. The 10-item structure and S-R-W dimensions are confirmed from Cooper's LinkedIn posts, the Eco-Stage-Gate paper abstract, and the IRI/RTM publication summary. Exact item weights are not publicly available.
