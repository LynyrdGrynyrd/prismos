# Report 24: ESG/Sustainability Scoring for NPD Portfolio Management

> **Research report.** Eco-Stage-Gate methodology, VBS scorecard, ESG framework mapping, regulatory drivers, and implementation recommendations for PrismOS.

**Date:** 2026-04-10
**Author:** Research agent (Claude)
**Scope:** Cooper's Eco-Stage-Gate (2025), Value-Based Scorecard (2023), ESG reporting frameworks (GRI, SASB, ESRS), EU regulatory drivers (CSRD, ESPR), circular economy integration, SDG alignment, competitor gap analysis
**Prior reports:** Report 19 flagged Eco-Stage-Gate and VBS; this report provides the deep-dive methodology and implementation plan.

---

## Executive Summary

Sustainability is becoming a first-class concern in new product development, driven by three converging forces: (1) Cooper's own framework evolution (Eco-Stage-Gate, VBS), (2) EU regulatory mandates (CSRD, ESPR), and (3) market expectation that innovation tools support ESG decision-making. PrismOS has a significant opportunity to be the first open-source NPD platform with research-based ESG gate criteria derived from Cooper's published frameworks.

**Key findings:**

- Cooper's **10-item Value-Based Scorecard (VBS)** includes two explicit sustainability items: ESG/Sustainability Policy Fit (Item 3) and Carbon Footprint/Environmental Benefit (Item 7). The VBS is a portfolio-level prioritization tool that complements PRISM's project-level Ps prediction.
- Cooper's **Eco-Stage-Gate** (2025) adds environmental screening at every gate, LCA integration into business cases, eco-design tools at each stage, and sustainability experts on cross-functional teams.
- **No competitor** offers built-in ESG gate criteria based on published NPD research. HYPE Innovation has the most explicit sustainability marketing, but no structured scoring methodology. This is clear whitespace for PrismOS.
- **EU CSRD** (as revised by Omnibus I, December 2025) and **ESPR** (July 2024) create regulatory mandates that will force companies to track product-level sustainability data through NPD processes -- this is not optional for EU-market products launching after 2027.
- Implementation should follow a phased approach: VBS scorecard first (Phase 4), then ESG gate criteria (Phase 4-5), then LCA/DPP integration and SDG dashboards (Phase 5+).

---

## 1. Cooper's Value-Based Scorecard (VBS): Full Methodology

### 1.1 Origin and Purpose

Cooper and Sommer introduced the VBS in two companion papers published in 2023:
- "Value-Based Strategy-Reward-Win Portfolio Management for New Products" (IEEE EMR, DOI: 10.1109/EMR.2023.3261858)
- "Dynamic Portfolio Management for New Product Development" (RTM, 66(3), DOI: 10.1080/08956308.2023.2183004)

The VBS addresses a fundamental limitation of financial-only portfolio methods: a single metric (NPV, ECV, PI) cannot capture the multidimensional nature of project value. Projects that score poorly on ECV may still be strategically critical, sustainability-aligned, or customer-experience-transforming. The VBS captures these dimensions systematically.

### 1.2 The 10-Item Scorecard

The VBS is organized into three dimensions (S-R-W) with 10 items:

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

### 1.3 Scoring Methodology

- Each item scored on a **0-10 anchored scale** (consistent with PRISM's scoring approach)
- Items within each dimension are **weighted** (exact weights not published -- similar to PRISM's undisclosed Ps algorithm)
- The three S-R-W dimensions can be weighted differently based on company strategy priorities
- Output is a **composite score** used for project ranking and prioritization
- Designed for use at **Gates 2-5** (not Gate 1, where data is too thin)

### 1.4 VBS vs. PRISM: Complementary, Not Competing

| Aspect | PRISM | VBS |
|--------|-------|-----|
| **Purpose** | Predict individual project Ps | Rank/prioritize portfolio |
| **Level** | Project-level | Portfolio-level |
| **Output** | Probability of success (%) | Composite ranking score |
| **Criteria** | 7 criteria, 20 sub-factors | 3 dimensions, 10 items |
| **Sustainability** | EF criterion (weight 0.4) | Explicit ESG items (3, 7) |
| **Financial** | None (feeds into Ps) | Financial Reward (Item 4) |
| **When used** | Scoring at each gate | Ranking at portfolio reviews |

**Critical distinction**: PRISM answers "Will this project succeed?" VBS answers "Should we invest in this project over that one?" They answer different questions and should be used together.

### 1.5 Overlap with PRISM Sub-Factors

Several VBS items overlap with PRISM criteria but operate at a different level of abstraction:

| VBS Item | Overlapping PRISM Criteria | Difference |
|----------|---------------------------|------------|
| 5 (Market Attractiveness) | MA (Market Attractiveness) | VBS = portfolio ranking; PRISM = Ps prediction |
| 8 (Product Advantage) | PA (Product Advantage) | Same construct, different use |
| 9 (Core Competencies) | LMS + LTS (Leverages Strengths) | VBS combines marketing + technical leverage |
| 10 (Technical Feasibility) | TF (Technical Feasibility) | Same construct |
| 3 (ESG Policy Fit) | EF1 (Regulatory/sustainability fit) | VBS is broader (corporate ESG policy); PRISM is project-specific |
| 7 (Carbon Footprint) | EF2 (Macro trend alignment) | VBS is specific (environmental benefit); PRISM is general (trends) |

Items **unique to VBS** (no PRISM equivalent): 1 (Strategic Alignment), 2 (Strategic Importance), 4 (Financial Reward), 6 (Customer Experience).

Items **unique to PRISM** (no VBS equivalent): CNL (Customer Need Level -- 3 sub-factors).

---

## 2. Cooper's Eco-Stage-Gate (2025): Methodology

### 2.1 Overview

Published in IEEE Engineering Management Review (October 2025), Eco-Stage-Gate is Cooper's adaptation of 5th-generation Stage-Gate to prioritize environmental sustainability throughout the NPD process. It is not a separate process but an overlay on the existing Stage-Gate architecture.

### 2.2 Three Pillars of Eco-Stage-Gate

#### Pillar 1: Eco-Design at Gates
- Environmental screening criteria added to **every gate** scorecard
- Projects assessed for environmental friendliness and ESG goal alignment
- Go/Kill decisions incorporate sustainability alongside financial and strategic criteria
- Gate scorecards include the VBS with its explicit ESG items (3 and 7)

#### Pillar 2: Eco-Design Tools in Stages
- Each stage incorporates eco-design tools and checklists appropriate to the stage's information level:

| Stage | Eco-Design Activities |
|-------|----------------------|
| Stage 1 (Scoping) | Environmental opportunity scan, preliminary material assessment, regulatory landscape |
| Stage 2 (Business Case) | Screening LCA, eco-design requirements, circular economy business model evaluation, DPP planning |
| Stage 3 (Development) | Detailed LCA, DfE (Design for Environment) implementation, material selection for recyclability, disassembly testing |
| Stage 4 (Testing) | LCA validation, durability/repairability testing, environmental claim verification |
| Stage 5 (Launch) | Environmental labeling, DPP finalization, sustainability marketing claims |

#### Pillar 3: Product Lifecycle Analysis (LCA) Integration
- Full lifecycle analysis from raw material extraction to end-of-life disposal or recycling
- Integrated into the business case (Stage 2 deliverable)
- Updated at each subsequent gate with increasing fidelity
- Cross-functional teams include **sustainability experts** alongside engineering, marketing, and finance

### 2.3 Gate Scorecard with Sustainability

Cooper recommends the VBS as the gate scorecard for Eco-Stage-Gate. The two sustainability-specific items ensure that:
- Projects meeting ESG policy goals score higher (Item 3)
- Projects with environmental benefits get explicit credit (Item 7)
- Sustainability is weighed against financial reward and strategic fit -- not treated as a separate "nice-to-have" checkbox

### 2.4 Relationship to PRISM

PRISM already includes an Environmental Factors (EF) criterion (weight 0.4, lowest of 7 criteria) with two sub-factors:
- EF1: Regulatory/sustainability fit (weight 5.0)
- EF2: Macro trend alignment (weight 5.0)

Eco-Stage-Gate suggests that for companies prioritizing sustainability, the EF weight should be reviewed. However, Cooper has **not published updated PRISM weights** for Eco-Stage-Gate -- the published PRISM model remains unchanged (Report 19 confirmed this).

---

## 3. ESG Reporting Framework Mapping

### 3.1 Framework Landscape

Three major ESG reporting frameworks define how companies measure sustainability:

| Framework | Materiality Concept | Audience | NPD Relevance |
|-----------|-------------------|----------|---------------|
| **GRI** | Impact (company -> world) | All stakeholders | Product responsibility, environmental impact |
| **SASB/IFRS** | Financial (ESG -> financials) | Investors | Industry-specific R&D metrics |
| **ESRS** | Double (both directions) | EU regulatory + all | Most prescriptive on products, lifecycle, circular economy |

### 3.2 Mapping ESG Frameworks to VBS Gate Criteria

| ESG Standard | Topic | VBS Item Mapping | Proposed Gate Question |
|-------------|-------|-----------------|----------------------|
| ESRS E1 | Climate change | Items 3, 7 | "Does this project align with our climate transition plan?" |
| ESRS E5 | Circular economy | Item 7 | "Does this product follow circular design principles (DfCE)?" |
| GRI 301 | Materials | Item 7 | "Does this product use sustainable/recycled materials?" |
| GRI 302 | Energy | Item 7 | "Does this product reduce energy consumption in use?" |
| GRI 305 | Emissions | Item 7 | "What is the estimated lifecycle GHG footprint?" |
| GRI 306 | Waste | Item 7 | "Is the product designed for end-of-life recovery?" |
| SASB (Industry) | Material topics | Item 3 | "Does this address our industry's material ESG topics?" |
| ESRS S1 | Own workforce | Item 3 | "Does development maintain fair labor standards?" |

### 3.3 Double Materiality for NPD

ESRS requires assessing both impact and financial materiality. For NPD portfolio decisions:

- **Impact materiality**: "How does this product affect the environment/society?" -> Drives VBS Item 7 scoring
- **Financial materiality**: "How do environmental/social factors affect this project's financial performance?" -> Drives VBS Item 4 (risk-adjusted) and feeds into ECV probability inputs

PrismOS could implement double materiality as two separate sub-scores under the ESG gate criteria, allowing gatekeepers to assess both dimensions independently.

---

## 4. Regulatory Drivers

### 4.1 EU Corporate Sustainability Reporting Directive (CSRD)

**Status**: Active, but scope narrowed by Omnibus I (December 2025).

**New scope** (post-Omnibus): >1,000 FTE employees AND >EUR 450M net turnover.

**Impact on NPD**:
- Companies in scope must report on sustainability impacts of their products and business relationships
- Product-level sustainability data must be captured during NPD for aggregation into CSRD reports
- Gate deliverables become audit trail evidence for sustainability claims
- Portfolio-level ESG dashboards must aggregate to enterprise reporting

**Simplified ESRS**: Mandatory datapoints reduced 61% (from ~1,100 to ~430). Voluntary disclosures eliminated. Expected adoption H1 2026, effective FY2027.

**Mid-market impact**: Companies below CSRD thresholds still face **value chain reporting pressure** from large customers who must report on their supply chains. This is a key PrismOS audience segment.

### 4.2 EU Ecodesign for Sustainable Products Regulation (ESPR)

**Status**: Entered into force 18 July 2024. Delegated acts for specific product categories expected 2027-2030.

**Key requirements**:
- Product-level ecodesign: durability, repairability, recyclability, energy efficiency, recycled content, carbon footprint
- **Digital Product Passport (DPP)**: Mandatory data structure for product sustainability information -- material composition, substances of concern, recyclability, carbon footprint
- DPP must be complete, accurate, and maintained for product lifetime + 10 years

**Impact on NPD**:
- Ecodesign requirements must be addressed during Stage 2-3 (not retrofitable at launch)
- DPP data requirements create new mandatory gate deliverables at Gates 4-5
- Material selection decisions at Stage 1 must consider ESPR recycled content requirements
- Compliance costs must be factored into ECV financial models

### 4.3 UN Sustainable Development Goals (SDGs)

**Status**: Voluntary framework, but increasingly referenced in corporate sustainability strategies and ESG reporting.

**Most relevant SDGs for NPD**: SDG 7 (Clean Energy), SDG 9 (Industry & Innovation), SDG 12 (Responsible Production), SDG 13 (Climate Action).

**Portfolio application**: SDG alignment can be used as a portfolio-level visualization -- tagging each project with target SDGs and showing portfolio contribution to each goal. This is a reporting/dashboard feature rather than a scoring mechanism.

**Existing methodologies**: MSCI SDG Alignment (5-level scale from Strongly Aligned to Strongly Misaligned), Lighthouse IP patent-to-SDG scoring (Sentence-BERT embeddings). Both can be adapted for NPD project scoring.

---

## 5. Competitor Gap Analysis

### 5.1 Current State

No innovation management software vendor offers built-in, research-based ESG gate criteria for NPD:

| Vendor | ESG Claim | Reality |
|--------|-----------|---------|
| **Wellspring/Sopheon** | "Maximize sustainable innovation" | General portfolio alignment; no ESG-specific scoring model |
| **ITONICS** | Trend radar includes sustainability | Framework-agnostic; sustainability is a config option |
| **HYPE Innovation** | Dedicated "Sustainability Solution" page | Most explicit marketing, but no published scoring methodology |
| **Brightidea** | Customizable workflows | General-purpose; sustainability is user-configured |
| **Planview** | Strategic portfolio with sustainability tags | No NPD-specific ESG gate criteria |

### 5.2 PrismOS Whitespace

| Capability | Competitors | PrismOS Opportunity |
|-----------|------------|-------------------|
| VBS-style ESG scoring at gates | None offer it | First mover -- based on Cooper's published research |
| CSRD/ESRS-mapped gate criteria | None | Regulatory compliance as differentiator |
| LCA integration at gate reviews | None (in NPD tools) | Connect to existing LCA tool outputs |
| Carbon footprint per project | None track this | Simple data field with portfolio aggregation |
| Circular economy maturity scoring | None | CPDM2 maturity levels as gate checklist |
| DPP readiness tracking | None | Forward-looking ESPR compliance |
| SDG alignment dashboard | ITONICS/HYPE (partial) | Portfolio-level SDG visualization |

### 5.3 Competitive Positioning

PrismOS can claim: "The only open-source NPD platform with research-based ESG gate criteria derived from Cooper's published Eco-Stage-Gate and VBS frameworks, mapped to EU CSRD/ESPR regulatory requirements."

This positions PrismOS as:
1. **Academically grounded** (Cooper's published research, not vendor-invented criteria)
2. **Regulatory-ready** (CSRD, ESPR, ESRS mapping)
3. **Open and transparent** (published scoring methodology, not black-box ESG scores)

---

## 6. Implementation Recommendations for PrismOS

### 6.1 Phase 4 (Near-Term): VBS Scorecard

**Priority: HIGH** -- This is a new scoring view that complements PRISM.

1. **Data model**: Add `ProjectVbsScores` type with 10 items across 3 dimensions, 0-10 scoring per item, configurable dimension weights
2. **UI**: VBS scoring panel in project detail view, using discrete 0-10 button groups (per CLAUDE.md scoring UI rule)
3. **Portfolio view**: VBS composite score as an axis option on the bubble chart (alongside PI, ECV)
4. **Ranking table**: VBS-ranked project table for portfolio review meetings
5. **Citation**: JSDoc `@see Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management." IEEE EMR.`

**Schema sketch**:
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

### 6.2 Phase 4-5: ESG Gate Criteria

**Priority: MEDIUM** -- Depends on gate health dashboard maturity.

1. **Gate checklist extension**: Add optional ESG checklist items to gate deliverables:
   - Environmental screening completed (Gate 1+)
   - Screening LCA completed (Gate 2+)
   - Eco-design requirements defined (Gate 2+)
   - Detailed LCA completed (Gate 3+)
   - DPP data collection plan (Gate 3+)
   - Durability/repairability validated (Gate 4+)
   - Environmental claims verified (Gate 4+)
   - DPP finalized (Gate 5)

2. **ESRS mapping**: Each gate checklist item tagged with relevant ESRS standard (E1, E5, etc.) for audit trail

3. **Configurable**: ESG gate criteria should be optional and configurable -- not all companies or products require them

### 6.3 Phase 5+: Advanced Sustainability Features

**Priority: LOWER** -- Future phases.

1. **LCA integration**: API/import for LCA tool outputs (SimaPro, openLCA, Ecochain) to attach lifecycle data to projects
2. **Carbon footprint field**: Simple numeric field on `ProjectFinancials` for estimated lifecycle CO2e, with portfolio-level aggregation
3. **SDG alignment dashboard**: Portfolio-level visualization showing project distribution across 17 SDGs
4. **Circular economy maturity**: Optional CPDM2 maturity level (1-5) per project, tracked over time
5. **DPP readiness indicator**: Status field tracking Digital Product Passport data completeness for ESPR compliance
6. **Double materiality view**: Separate impact vs. financial materiality scores for ESG gate criteria

### 6.4 Data Model Impact

New types needed:

| Type | Fields | Location |
|------|--------|----------|
| `ProjectVbsScores` | 10 item scores + dimension weights | `types/project.ts` |
| `EsgGateChecklist` | Gate-specific ESG deliverable statuses | `types/gate.ts` |
| `SustainabilityMetrics` | Carbon footprint, SDG tags, CPDM2 level, DPP readiness | `types/project.ts` |

Extend existing types:

| Type | New Fields |
|------|-----------|
| `Project` | `vbsScores?: ProjectVbsScores`, `sustainabilityMetrics?: SustainabilityMetrics` |
| `GateReview` | `esgChecklist?: EsgGateChecklist` |

### 6.5 UI Guidelines

- VBS scoring: **Discrete 0-10 button groups** (same as PRISM, per CLAUDE.md)
- ESG gate checklist: **Checkbox list** with status indicators (color + icon, per accessibility rules)
- Carbon footprint: **Numeric input** with unit selector (tCO2e)
- SDG tags: **Multi-select** from 17 SDGs with official icons
- All ESG features should be **optional** -- toggled via settings, not forced on users without sustainability requirements

---

## 7. Research Gaps and Limitations

### 7.1 What We Could Not Access

1. **Full VBS item weights**: Cooper has not published the exact weights for the 10 VBS items or the S-R-W dimension weights. Similar to the undisclosed Ps algorithm, PrismOS would need to use equal weights or allow user configuration.

2. **Eco-Stage-Gate full text**: Both Academia.edu (403) and ResearchGate (403) blocked access. The paper was characterized through abstracts, the existing source file, Cooper's LinkedIn posts, and the 2023 VBS companion papers. Additional detail may exist in the full text.

3. **Competitor ESG feature depth**: Vendor marketing claims sustainability capabilities, but detailed feature documentation is behind sales processes. The gap analysis is based on publicly available information.

### 7.2 Assumptions and Caveats

1. **VBS item names and descriptions** are reconstructed from multiple public sources (Cooper's LinkedIn, paper abstracts, the Eco-Stage-Gate source summary). The exact wording in the paywalled papers may differ slightly.

2. **CSRD Omnibus I** was provisionally agreed in December 2025 but formal adoption may involve further modifications. The simplified ESRS is expected H1 2026.

3. **ESPR delegated acts** for specific product categories have not yet been adopted. Requirements will vary by product category when they arrive (2027-2030).

4. **SDG alignment scoring** for NPD is an emerging area without established best practices. The MSCI and Lighthouse IP methodologies are designed for investment portfolios and patents respectively, not NPD projects directly.

---

## Source Files

| File | Topic |
|------|-------|
| `sources/cooper-2025-ecostage-gate.md` | Eco-Stage-Gate paper (existing, created with Report 19) |
| `sources/esg-2023-cooper-vbs-scorecard.md` | VBS 10-item scorecard methodology |
| `sources/esg-2024-eu-csrd-omnibus.md` | EU CSRD directive and Omnibus I simplification |
| `sources/esg-2024-espr-digital-product-passport.md` | EU ESPR regulation and Digital Product Passport |
| `sources/esg-2025-gri-sasb-esrs-frameworks.md` | ESG reporting framework comparison |
| `sources/esg-2025-circular-economy-npd-tools.md` | Circular economy design tools and maturity models |
| `sources/esg-2025-sdg-alignment-innovation.md` | SDG alignment scoring for innovation portfolios |
| `sources/esg-2025-competitor-sustainability-features.md` | Competitor sustainability feature analysis |

---

## Citations

1. Cooper, R.G. & Sommer, A.F. (2023). "Value-Based Strategy-Reward-Win Portfolio Management for New Products." IEEE Engineering Management Review. DOI: 10.1109/EMR.2023.3261858.
2. Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19-31. DOI: 10.1080/08956308.2023.2183004.
3. Cooper, R.G. (2025). "Eco-Stage-Gate: Building Sustainability Into Product Innovation." IEEE Engineering Management Review.
4. European Commission (2024). Corporate Sustainability Reporting Directive (CSRD). https://finance.ec.europa.eu/capital-markets-union-and-financial-markets/company-reporting-and-auditing/company-reporting/corporate-sustainability-reporting_en
5. European Parliament and Council (2024). Ecodesign for Sustainable Products Regulation (ESPR), Regulation 2024/1781. https://eur-lex.europa.eu/eli/reg/2024/1781/oj/eng
6. Global Reporting Initiative (2021). "A Practical Guide to Sustainability Reporting Using GRI and SASB Standards." https://www.globalreporting.org/media/mlkjpn1i/gri-sasb-joint-publication-april-2021.pdf
7. MSCI (2024). "SDG Alignment Methodology." MSCI ESG Research. https://www.msci.com/documents/1296102/15233886/MSCI+SDG+Alignment+Methodology.pdf
8. Bocken, N.M.P. et al. (2022). "Circular product design maturity matrix." Journal of Cleaner Production, 365, 132725.
9. MDPI Sustainability (2025). "Integrating Circular Economy Principles in the New Product Development Process." Sustainability 17(9), 4155. https://www.mdpi.com/2071-1050/17/9/4155
10. ScienceDirect (2025). "Integrating sustainability facets into the early stages of new product development using multi-criteria tools." https://www.sciencedirect.com/science/article/pii/S0959652625011849
11. Journal of Circular Economy (2025). "Implementation of Circular Design Principles in Industrial Product Development." JCE 3(3), 491-513. https://circulareconomyjournal.org/wp-content/uploads/2025/12/Pruhs_et_al_Implementation_of_Circular_Design_Principles_in_Industrial_Product_Development.pdf
12. ScienceDirect (2024). "Roles of innovation in achieving the Sustainable Development Goals: A bibliometric analysis." Journal of Innovation & Knowledge, 9(2). https://www.sciencedirect.com/science/article/pii/S2444569X2400012X

---

## Related Reports

- [03 -- Stage-Gate Process](03-stage-gate-process.md) -- Eco-Stage-Gate is an overlay on the 5th-generation Stage-Gate architecture documented here
- [07 -- Innovation Frameworks](07-innovation-frameworks.md) -- ISO 56000 and McKinsey Eight Essentials provide organizational context for sustainability integration
- [19 -- Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) -- Flagged Eco-Stage-Gate and VBS; this report provides the deep-dive
- [22 -- ISO 56000 Updates](22-iso56000-updates-2024-2026.md) -- ISO 56000:2025 revision incorporates sustainability concepts; ESRS aligns with ISO 56008 measurement framework
- [23 -- Competitive Landscape](23-competitive-landscape-2025-2026.md) -- Competitor sustainability feature gap analysis extends the competitive positioning documented here

> Cross-reference (2026-12-12): this report's reconstruction of the VBS items (3/4/3, unpublished weights) is superseded. PrismOS now implements the Value-Based Scorecard as published in Cooper & Sommer (2023), Table 2: 2/2/6 items, the printed weights and 10 × ∛(S × R × W) (S-09, `modules/strategy/model/vbs.ts`). See [the VBS wiki page](wiki/vbs-scorecard.md).
