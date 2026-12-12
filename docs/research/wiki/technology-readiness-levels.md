# Technology Readiness Levels (TRL)

> Synthesized from Reports 12, 19, and source materials. Last updated: 2026-04-10.

## Summary

Technology Readiness Levels (TRL) are a standardized 1-9 maturity scale originally developed by NASA (1974/1989) and widely adopted by the EU Horizon Europe program and US Department of Defense. TRL provides an objective, stage-aware measure of technology maturity that maps directly onto the Stage-Gate process and enhances PRISM Criterion 6 (Technical Feasibility) scoring. Report 12 (framework gap analysis) identified TRL as a "must-have" addition to PrismOS, recommending it as the lowest-cost, highest-cross-audience-value feature among the 12 identified framework gaps.

## Key Facts

- **9 levels** spanning basic research (TRL 1) to proven operational deployment (TRL 9)
- **NASA origin** (1974 concept, 1989 formal scale) adopted by EU Horizon Europe and US DoD
- **Maps to Stage-Gate stages**: TRL 1-2 = Discovery, TRL 3-4 = Scoping/Feasibility, TRL 5-6 = Development, TRL 7 = Testing & Validation, TRL 8-9 = Launch
- **Makes PRISM Criterion 6 (Technical Feasibility) machine-readable** -- sub-factor 6.2 ("no technical hurdles that cannot be overcome") maps to TRL >= 4, where proof of concept exists
- **Report 12 priority**: Must-have, Phase 1 or 2 -- single project field with badge display
- **Cross-audience value**: R&D directors, EU researchers, defense contractors all use TRL natively
- **Report 28 (TRL deep dive)** is planned but not yet written; this wiki page synthesizes available content

## Details

### The 9-Level Framework

| TRL | Name | Description | Evidence Required |
|-----|------|-------------|-------------------|
| 1 | Basic Principles Observed | Scientific research begins; basic principles postulated and observed | Published research, paper studies |
| 2 | Technology Concept Formulated | Practical applications identified; technology concept and/or application formulated | Analytical studies, experimental evidence of concept |
| 3 | Experimental Proof of Concept | Active R&D initiated; laboratory-based proof of concept for critical function | Lab measurements, prototype demonstration in lab |
| 4 | Technology Validated in Lab | Basic technological components integrated; validated in laboratory environment | Component/subsystem validation in lab |
| 5 | Technology Validated in Relevant Environment | Technology validated in relevant (simulated) environment | Prototype tested in simulated environment |
| 6 | Technology Demonstrated in Relevant Environment | Representative model or prototype demonstrated in relevant environment | Prototype demonstrated in relevant conditions |
| 7 | System Prototype Demonstrated in Operational Environment | Prototype near or at planned operational system; demonstrated in operational environment | Prototype tested in operational (real-world) conditions |
| 8 | System Complete and Qualified | Technology proven to work in final form under expected conditions; qualified through test and demonstration | Actual system completed and qualified through testing |
| 9 | Actual System Proven in Operational Environment | Technology proven through successful deployment in operational conditions | Operational deployment with documented performance |

### TRL-to-Stage-Gate Mapping

| TRL Range | Stage-Gate Stage | Gate Entry | Meaning |
|-----------|-----------------|------------|---------|
| 1-2 | Discovery | Gate 1 | Basic principles observed, concept formulated |
| 3-4 | Scoping / Feasibility | Gate 2 | Proof of concept in lab |
| 5-6 | Development | Gate 3 | Validated in relevant environment |
| 7 | Testing & Validation | Gate 4 | Demonstrated in operational environment |
| 8-9 | Launch | Gate 5 | Qualified, proven in service |

This mapping enables automatic validation: a project at Gate 3 should have TRL >= 5. A mismatch (e.g., project at Gate 3 with TRL 2) is a red flag for the gate review team.

### Connection to PRISM Scoring

TRL directly informs three PRISM Technical Feasibility sub-factors:

| PRISM Sub-Factor | TRL Signal |
|------------------|------------|
| TF1: Size of the technical gap (weight 4.0) | Low TRL = large gap; high TRL = small gap |
| TF2: No technical hurdles that cannot be overcome (weight 3.0) | TRL >= 4 means proof of concept exists |
| TF3: Availability of necessary technical resources (weight 3.0) | TRL progression requires demonstrated resource availability |

An AI-PRISM scoring agent could use a project's TRL value as a structured input to PRISM Criterion 6 scoring, replacing subjective assessment of "how close are we to technical readiness" with a standardized maturity indicator.

### EU Horizon Europe Context

The EU Horizon Europe program uses TRL to differentiate funding instruments:
- **Research and Innovation Actions (RIA)**: TRL 1-4 (basic to applied research)
- **Innovation Actions (IA)**: TRL 5-8 (prototype to pre-commercial)
- **EIC Accelerator**: TRL 5-9 (scale-up to market deployment)

Companies applying for EU funding must declare and justify their current TRL. PrismOS can support this by tracking TRL per project with timestamps and evidence.

### Usage in PrismOS Data Model

Report 12 recommends adding a `trl` field to the `Project` data model:

```typescript
interface Project {
  // ... existing fields
  trl?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  trlUpdatedAt?: string;
}
```

The field should:
- Render as a badge with descriptive label (e.g., "TRL 4 -- Validated in Lab")
- Include the TRL-to-Stage-Gate mapping table for reference
- Validate consistency between TRL and current stage (flag mismatches)
- Track history of TRL changes with timestamps

## PrismOS Implementation Status

| Feature | Status | Phase |
|---------|--------|-------|
| TRL field on Project data model | Done (`trl`, 1-9) | Phase 4 |
| MRL field on Project data model | Done (`mrl`, 1-10, optional) | -- |
| MRL-lags-TRL flag | Done (G-14) | -- |
| TRL badge display with labels | Not started | Phase 4 |
| TRL-to-Stage-Gate consistency check | Not started | Phase 4 |
| TRL as structured input to AI-PRISM scoring | Not started | Phase 5 |
| TRL history tracking | Not started | Phase 5 |
| Report 28 (TRL deep dive) | Written | -- |

When `trl - mrl` is 2 or more, the Readiness card, the pipeline row and the gate one-pager show "MRL lags TRL by N" with a warning icon (`mrlLag` in `modules/projects/model/trl.ts`). The threshold of 2 is a PrismOS convention set by the owner; report 28 (§3.2) suggests 3.

## Sources

- Report 12 -- Framework Gap Analysis: identified TRL as must-have gap, provided TRL-to-Stage-Gate mapping table and data model recommendation
- Report 19 -- Cooper Publications 2024-2026: confirmed no Cooper publications on TRL specifically, but Eco-Stage-Gate and Stage-Gate Agentic reference technology maturity assessments
- NASA Technology Readiness Levels (2024). nasa.gov
- EU Horizon Europe TRL Guide. enspire.science / emdesk.com
