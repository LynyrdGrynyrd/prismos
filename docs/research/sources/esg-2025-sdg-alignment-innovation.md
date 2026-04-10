# SDG Alignment Scoring for Innovation Portfolios

- **Authors**: Various (MSCI, Lighthouse IP, ScienceDirect)
- **Date**: 2024-2025
- **Sources**:
  - MSCI (2024). "SDG Alignment Methodology." MSCI ESG Research.
  - Lighthouse IP (2025). "Patent to UN SDG Alignment Scores for Sustainable Innovation Discovery."
  - ScienceDirect (2024). "Roles of innovation in achieving the Sustainable Development Goals: A bibliometric analysis." Journal of Innovation & Knowledge, 9(2).
- **URL**: https://www.msci.com/documents/1296102/15233886/MSCI+SDG+Alignment+Methodology.pdf

## Summary

The UN Sustainable Development Goals (SDGs) provide a universal framework of 17 goals and 169 targets for sustainable development. Several methodologies now exist for scoring innovation portfolios against SDG alignment, ranging from investment-grade scoring (MSCI) to patent-level analysis (Lighthouse IP).

## MSCI SDG Alignment Framework

### Scoring Scale
- **Strongly Aligned**: Revenue >50% from SDG-positive products/services, strong practices
- **Aligned**: Revenue 20-50% from SDG-positive, adequate practices
- **Neutral**: No significant positive or negative SDG contribution
- **Misaligned**: Revenue from SDG-negative activities, poor practices
- **Strongly Misaligned**: Revenue >50% from SDG-negative, severe controversies

### Assessment Dimensions
1. **Product/service contribution** to each of the 17 SDGs (positive and negative)
2. **Operational practices** alignment (environmental management, labor standards)
3. **Controversy assessment** (severe negative events)

### Key Design Principle
A single company/project can contribute positively to some SDGs while negatively impacting others. The framework captures both directions.

## Patent-to-SDG Alignment (Innovation-Specific)
- Uses Sentence-BERT embeddings to map patent text to SDG definitions
- Cosine similarity scoring ranks SDG relevance per patent/innovation
- Use cases: R&D portfolio analysis, sustainability-aligned opportunity identification
- Provides quantitative SDG alignment scores for innovation outputs

## Most Relevant SDGs for NPD/Innovation

| SDG | Title | NPD Relevance |
|-----|-------|---------------|
| 7 | Affordable and Clean Energy | Energy-efficient product design |
| 9 | Industry, Innovation, and Infrastructure | Core innovation goal |
| 12 | Responsible Consumption and Production | Circular economy, waste reduction |
| 13 | Climate Action | Carbon footprint reduction |
| 14 | Life Below Water | Marine pollution reduction (packaging) |
| 15 | Life on Land | Biodiversity-friendly materials |
| 17 | Partnerships for the Goals | Open innovation, collaborative R&D |

## Relevance to PrismOS

- **Portfolio-level SDG dashboard**: Aggregate SDG alignment across all projects to show portfolio contribution to each goal
- **Project-level SDG tags**: Allow tagging projects with target SDGs during Stage 1 (Scoping)
- **VBS alignment**: SDG alignment scoring complements VBS Items 3 (ESG Policy Fit) and 7 (Carbon Footprint)
- **Reporting integration**: SDG alignment data feeds into GRI and CSRD sustainability reports
- **Implementation priority**: Lower than VBS and gate criteria -- SDG alignment is a "nice-to-have" portfolio visualization rather than a core scoring mechanism
- **MSCI methodology is investment-focused**: Adapt the 5-level scale (Strongly Aligned to Strongly Misaligned) for innovation project scoring rather than using it as-is
