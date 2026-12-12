# SPARK and RAPID: AI-adoption projects

> Synthesized from Report 30, Report 05 and the source summaries for the SPARK paper (2025) and Driving Business Value (2026). Last updated: 2026-12-12.

## Summary

Cooper treats adopting an AI tool as a project of its own, with its own process and scorecard. RAPID ("Roadmap for AI Procurement, Implementation, and Deployment") is a stage-gate process with four stages and four gates, built on technology-development models. SPARK ("Scoring Projects for AI R&D Knowledge") is the go/kill scorecard for those projects: gatekeepers score seven criteria 0-10, and weights turn the scores into a total out of 100. PRISM predicts new-product success, so it does not score an AI tool; SPARK does.

## Key Facts

- **RAPID gates**: Gate 1, Screen AI Ideas; Gate 2, Decision to Acquire AI Solution; Gate 3, Go to Pilots; Gate 4, Scale to Production (2026)
- **RAPID stages**: Due Diligence and Build Business Case; AI Acquisition and Testing; Pilot; Scale to Production. Ongoing production follows but is not formally part of RAPID
- **SPARK at Gate 2**, alongside the financials, and "revisited" at Gate 3 (2026)
- **SPARK weights** (2025, Table 1): strategic alignment 2.0, business impact 2.0, technical feasibility 1.5, data availability and quality 1.5, cost and resource requirements 1.0, ease of implementation 1.0, ethical issues, risks and regulatory compliance 1.0. They sum to 10, so all tens give 100
- **65 out of 100** "typically" marks a positive project (2025)
- **No knock-out number**: a low strategic-alignment score "could terminate the project" (2025)
- **A 2026 variant** checks strategic alignment as a yes/no before scoring the other six; its weights are in an image and not known
- **ECV for AI**: Cooper prefers ECV over a high discount rate at RAPID Gates 2-4 but publishes no formula
- **No outcome test**: SPARK claims "face validity" only

## PrismOS Implementation Status

| Feature | Status | Notes |
|-|-|-|
| AI-adoption track on a RAPID process variant | Done | S-12: `trackFitsVariant` ties `ai-adoption` to `rapid`; the RAPID row in `modules/projects/model/stage-gate-map.ts`; RAPID stage names through `getStageLabel` |
| No ECV for AI-adoption projects | Done | S-12: `deriveFinancials` keeps PV and gives no ECV, PI or ECV variant; the product charts leave these projects out and say so |
| RAPID gate criteria | Done | Fixed in `modules/gates/model/rapid-criteria.ts` (PrismOS wording of the 2026 paper), printed on the one-pager |
| SPARK scorecard with the 2025 weights | Done | S-11: `modules/strategy/model/spark.ts`; the SPARK card replaces PRISM on an AI-adoption project's scoring page; "SPARK (Gate N)" on the one-pager; the gate monitor flags a latest SPARK total below 65 |
| Disagreement flag (SD above 2.0) | Done | A PrismOS convention borrowed from the VBS paper; SPARK publishes none |
| 2026 yes/no strategic-alignment variant | Not planned | Weights not published |
| RAPID ECV formula | Not planned | Not published |

## Sources

- Cooper, R.G. (2025). "Making Go/Kill Decisions for AI in NPD: The SPARK Model." IEEE Engineering Management Review, 53(5): 46-51. DOI: 10.1109/EMR.2024.3519998. Summary: [sources/cooper-2025-spark-model.md](../sources/cooper-2025-spark-model.md)
- Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE Engineering Management Review, early access. DOI: 10.1109/EMR.2026.3660823. Summary: [sources/cooper-2026-driving-business-value-rapid.md](../sources/cooper-2026-driving-business-value-rapid.md)
- [Report 30: Cooper in the AI Era, 2024-2026](../30-cooper-ai-era-2024-2026.md) (C13)
- [Report 05: AI in NPD](../05-ai-in-npd.md)
