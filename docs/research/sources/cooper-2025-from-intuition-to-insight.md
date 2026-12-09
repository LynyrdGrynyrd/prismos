# From Intuition to Insight: Leveraging AI to Forecast New Product Success

- **Authors**: Robert G. Cooper
- **Date**: April 14, 2025 (Early Access)
- **Source**: IEEE Engineering Management Review
- **DOI**: 10.1109/EMR.2025.3559770 (checked with Crossref, 2026-12-09)
- **URL**: https://ieeexplore.ieee.org/document/10882932/

## Summary

This is the peer-reviewed IEEE version of the AI-PRISM validation work, building on the earlier PDMA kHUB article. Cooper examines how AI models like Perplexity Pro and DeepSeek can autonomously score projects using PRISM.

## Key Findings

### Reliability
- AI-PRISM results show strong reliability — more than twice that of human evaluators
- Standard deviations from AI-PRISM indicate reasonable repeatability
- AI consistency exceeded managerial assessments, with standard deviations less than half those of human evaluators (teams of 6-9 managers)

### Validity (Cross-Model)
- Testing across Perplexity Pro and DeepSeek revealed an "almost perfect 1:1 relationship"
- Exceptionally high correlation: **R² = 96.8%**
- Both models produced nearly identical predictions despite distinct methodologies

### Validation Study Design
- 13 real projects evaluated across 10 runs each using Perplexity Pro
- Cross-validated with DeepSeek for inter-model consistency

### Addressing AI "Laziness"
- Initial testing revealed AI over-reliance on project team summaries
- Iterative prompt refinement ensured comprehensive supplementary market and technical research from diverse online sources
- Addresses the frequent neglect of critical front-end research

### Decision Integration
- AI-PRISM positioned as "additional evaluator" during go/no-go meetings
- Human oversight during decision meetings remains essential
- Not autonomous decision-maker

## Relevance to PrismOS

- **No changes to PRISM weights or criteria** — the 7-criterion, 20-sub-factor model remains as published
- **Ps algorithm still undisclosed** — Cooper does not reveal the exact conversion in this paper either
- **R² = 96.8% cross-model validation** is useful for documentation — confirms the model's robustness
- **Prompt engineering details** could inform PrismOS's AI-PRISM Prompt Generator feature
- **13-project, 10-run validation design** is the canonical test methodology
