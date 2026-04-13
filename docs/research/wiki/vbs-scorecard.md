# Value-Based Scorecard (VBS)

> Synthesized from Reports 24, 19, and 01. Last updated: 2026-04-10.

## Summary

The Value-Based Scorecard (VBS) is Cooper and Sommer's 10-item portfolio prioritization tool organized into three dimensions: Strategic & Mission (S), Reward (R), and Likelihood of Winning (W). Introduced in two companion papers (IEEE EMR 2023, RTM 2023), the VBS addresses a fundamental limitation of financial-only portfolio methods: a single metric (NPV, ECV, PI) cannot capture the multidimensional nature of project value. The VBS complements PRISM -- where PRISM answers "Will this project succeed?" (probability), VBS answers "Should we invest in this project over that one?" (portfolio ranking). Two of the 10 VBS items are explicitly sustainability-focused, making VBS a key component of Cooper's Eco-Stage-Gate framework.

## Key Facts

- **10 items** across **3 dimensions** (S-R-W): Strategic & Mission (3 items), Reward (4 items), Likelihood of Winning (3 items)
- **0-10 anchored scale** per item (consistent with PRISM scoring approach)
- **Item weights not published** -- similar to PRISM's undisclosed Ps algorithm; PrismOS should use equal weights or allow user configuration
- **S-R-W dimension weights configurable** based on company strategy priorities
- **Designed for Gates 2-5** (not Gate 1, where data is too thin)
- **Two explicit sustainability items**: ESG/Sustainability Policy Fit (Item 3) and Carbon Footprint/Environmental Benefit (Item 7)
- **Complements PRISM, does not replace it**: PRISM = project-level Ps prediction; VBS = portfolio-level ranking
- **No competitor offers VBS**: No NPD platform implements a research-based multi-dimensional portfolio scorecard with explicit ESG items
- **Cooper introduced VBS in Eco-Stage-Gate (2025)** as the recommended gate scorecard for sustainability-integrated NPD

## Details

### The 10-Item Structure

#### Dimension 1: Strategic & Mission (S)

| # | Item | Description |
|---|------|-------------|
| 1 | **Strategic Alignment/Fit** | Project aligns with the company's articulated innovation strategy and defined strategic arenas |
| 2 | **Strategic Importance** | Project is critical to the company's future strategy (platform, breakthrough, or strategic necessity) |
| 3 | **ESG/Sustainability Policy Fit** | Project meets corporate ESG goals, carbon footprint reduction targets, and sustainability commitments |

#### Dimension 2: Reward (R)

| # | Item | Description |
|---|------|-------------|
| 4 | **Financial Reward** | Expected financial return (NPV, ECV, IRR) relative to required investment |
| 5 | **Market Attractiveness** | Size, growth rate, and margin potential of the target market |
| 6 | **Customer Experience/Value** | Degree to which the project creates superior customer value and experience |
| 7 | **Carbon Footprint/Environmental Benefit** | Environmental value creation: reduced emissions, circular design, lifecycle improvements |

#### Dimension 3: Likelihood of Winning (W)

| # | Item | Description |
|---|------|-------------|
| 8 | **Product/Competitive Advantage** | Unique, superior product with clear differentiation vs. competition |
| 9 | **Leverages Core Competencies** | Project leverages the company's existing technical, marketing, and operational strengths |
| 10 | **Technical Feasibility** | Technical gap is small, proof of concept exists, resources are available |

### S-R-W Dimensions Explained

- **Strategic & Mission (S)**: Does this project fit our strategy? Items 1-3 ensure projects are evaluated against corporate direction and sustainability commitments, not just financial return.
- **Reward (R)**: What value does this project create? Items 4-7 encompass financial, market, customer, and environmental value -- a deliberately broader definition than ECV alone.
- **Likelihood of Winning (W)**: Can we execute this successfully? Items 8-10 assess competitive position, organizational fit, and technical readiness -- overlapping significantly with PRISM criteria.

### How VBS Complements PRISM

| Aspect | PRISM | VBS |
|--------|-------|-----|
| **Purpose** | Predict individual project Ps | Rank/prioritize portfolio |
| **Level** | Project-level | Portfolio-level |
| **Output** | Probability of success (%) | Composite ranking score |
| **Criteria** | 7 criteria, 20 sub-factors | 3 dimensions, 10 items |
| **Sustainability** | EF criterion (weight 0.4, lowest) | Explicit ESG items (3, 7) |
| **Financial** | None (feeds into Ps) | Financial Reward (Item 4) |
| **When used** | Scoring at each gate | Ranking at portfolio reviews |

**Critical distinction**: PRISM is a prediction tool (what is the probability this project will succeed?). VBS is a prioritization tool (given limited resources, which projects should we fund?). Both are needed: PRISM informs individual gate Go/Kill decisions, while VBS informs portfolio-level resource allocation.

### Overlap with PRISM Sub-Factors

| VBS Item | Overlapping PRISM Criteria | Difference |
|----------|---------------------------|------------|
| 5 (Market Attractiveness) | MA (Market Attractiveness) | VBS = portfolio ranking; PRISM = Ps prediction |
| 8 (Product Advantage) | PA (Product Advantage) | Same construct, different use |
| 9 (Core Competencies) | LMS + LTS (Leverages Strengths) | VBS combines marketing + technical leverage |
| 10 (Technical Feasibility) | TF (Technical Feasibility) | Same construct |
| 3 (ESG Policy Fit) | EF1 (Regulatory/sustainability fit) | VBS is broader (corporate ESG policy); PRISM is project-specific |
| 7 (Carbon Footprint) | EF2 (Macro trend alignment) | VBS is specific (environmental benefit); PRISM is general (trends) |

**Items unique to VBS** (no PRISM equivalent): Strategic Alignment (1), Strategic Importance (2), Financial Reward (4), Customer Experience (6).

**Items unique to PRISM** (no VBS equivalent): Customer Need Level (3 sub-factors).

### Integration with Eco-Stage-Gate

Cooper recommends the VBS as the gate scorecard for Eco-Stage-Gate. The two sustainability items (3 and 7) ensure that:
- Projects meeting ESG policy goals score higher
- Projects with environmental benefits get explicit credit
- Sustainability is weighed against financial reward and strategic fit -- not treated as a separate "nice-to-have" checkbox

### Implementation Recommendations

**Data model**:
```typescript
interface ProjectVbsScores {
  // Strategic & Mission
  strategicAlignment: number;      // 0-10
  strategicImportance: number;     // 0-10
  esgPolicyFit: number;           // 0-10
  // Reward
  financialReward: number;         // 0-10
  marketAttractiveness: number;    // 0-10
  customerExperience: number;      // 0-10
  carbonFootprintBenefit: number;  // 0-10
  // Likelihood of Winning
  productAdvantage: number;        // 0-10
  leveragesCoreCompetencies: number; // 0-10
  technicalFeasibility: number;    // 0-10
  // Weights (configurable)
  dimensionWeights: { s: number; r: number; w: number };
}
```

**UI guidelines**:
- Discrete 0-10 button groups (per CLAUDE.md scoring rule -- no sliders)
- VBS composite score as axis option on bubble chart (alongside PI, ECV)
- VBS-ranked project table for portfolio review meetings
- S-R-W radar chart showing dimension-level scores per project

## PrismOS Implementation Status

| Feature | Status | Phase |
|---------|--------|-------|
| VBS scoring panel in project detail | Not started | Phase 4 |
| VBS composite score on bubble chart | Not started | Phase 4 |
| VBS-ranked project table | Not started | Phase 4 |
| ESG gate checklist (Eco-Stage-Gate) | Not started | Phase 4-5 |
| S-R-W dimension weight configuration | Not started | Phase 4 |

## Sources

- Report 24 -- ESG/Sustainability Scoring: Section 1 "Cooper's Value-Based Scorecard (VBS): Full Methodology" -- primary source for 10-item structure, S-R-W dimensions, PRISM comparison, and implementation recommendations
- Report 19 -- Cooper Publications 2024-2026: VBS introduced in Cooper & Sommer (2023), confirmed as component of Eco-Stage-Gate (2025)
- Report 01 -- PRISM Scoring Model: Section "Value-Based Scorecard (VBS)" -- early reference noting VBS criteria/weights were not fully published
- Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for New Products." IEEE EMR. DOI: 10.1109/EMR.2023.3261858.
- Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." RTM, 66(3). DOI: 10.1080/08956308.2023.2183004.
- Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation." IEEE EMR.
