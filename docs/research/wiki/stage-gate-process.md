# Stage-Gate Process

> Synthesized from Reports 03, 15, 19, 31, 32. Last updated: 2026-12-15.

## Summary

Stage-Gate is the dominant NPD process framework, now in its 5th generation. The core architecture alternates Stages (work phases) with Gates (investment decision points). The 5th generation adds three scalable variants (Full/Lite/XPress), Agile-Stage-Gate hybrid integration, a Technology Development track, and Cooper's 2026 "Stage-Gate Agentic" vision for autonomous AI agents operating within the framework. Gates must function as genuine investment decisions with resource commitment -- not rubber-stamp milestone reviews.

## Key Facts

- **5 stages, 5 gates, plus Post-Launch Review** in the Full variant
- **Three scalable variants**: Full (major innovations), Lite (moderate risk), XPress (minor modifications)
- **Technology Development (TD) track**: Separate 3-stage, 4-gate process feeding into NPD at Gate 1/2
- **Gate 3 is the critical decision point** -- largest resource commitment, business case must be ironclad
- **"Gates with teeth"** require: resource commitment at the gate, visible Go/Kill criteria, real-time red flags
- **Kill rate benchmarks**: Gate 1 ~70%, Gate 2 ~50%, Gate 3 ~40%, beyond Gate 3 <10%
- **Parallel processing** saves ~27.6% cycle time while maintaining quality
- **Success from the start of Development**: 1 in 4 in Cooper's own figure (2000), 53.2% for the average business in PDI/APQC data (Edgett 2011). The two conflict, so PrismOS anchors no probability on either (report 32)
- **Eco-Stage-Gate** (2025): adds ESG screening criteria at every gate and lifecycle analysis
- **Stage-Gate Agentic** (2026): Cooper's vision for autonomous AI agents performing Stage-Gate activities

## Details

### Process Architecture

```
Idea -> Gate 1 -> Stage 1 -> Gate 2 -> Stage 2 -> Gate 3 -> Stage 3 -> Gate 4 -> Stage 4 -> Gate 5 -> Stage 5 -> PLR
        Idea       Scoping   Second     Business   Go to     Develop.   Go to     Testing &  Go to     Launch    Post-
        Screen               Screen     Case       Develop.             Testing   Validation Launch              Launch
                                                                                                                Review
```

### Stages

| Stage | Name | Key Activities | Duration |
|-------|------|---------------|----------|
| 1 | Scoping | Desktop research, market size, tech feasibility sketch | 2-6 weeks |
| 2 | Build Business Case | VoC, competitive analysis, technical assessment, financial projections | 2-6 months |
| 3 | Development | Full product development, iterative build-test-feedback-revise | 6-24 months |
| 4 | Testing & Validation | In-house testing, field trials, pilot production | 2-6 months |
| 5 | Launch | Full commercialization, scale-up, market rollout | Ongoing |
| PLR | Post-Launch Review | Actual vs. predicted performance audit | 6-12 months post-launch |

### Gates

| Gate | Key Question | Decision Criteria |
|------|-------------|-------------------|
| 1 | Worth a Scoping effort? | Strategic fit, no fatal flaws; scorecard only |
| 2 | Worth building a Business Case? | Technical feasibility, market attractiveness |
| 3 | Business Case sound? Commit to development? | ECV positive, PRISM score, resource availability |
| 4 | Product ready for validation? | Product meets spec, test plan credible |
| 5 | Validated product ready for market? | Market acceptance demonstrated, launch plan funded |

### Gate Outcomes

Four possible outcomes: **Go** (proceed with committed resources), **Kill** (terminate permanently), **Hold** (approved but unfunded until resources free up), **Recycle** (sent back for more work).

Grönlund, Sjödin and Frishammar (2010) weigh bringing technology in and sending it out at every gate, from one firm in upstream oil and gas; they show no effect on results. PrismOS records sending it out as the reason of a Kill, licensed out or spun out, beside technical, market and priorities. A partner or a license in is how the next stage gets done, so it is a Go.

### Gates with Teeth

The absence of real kill decisions is the primary cause of pipeline gridlock. Three requirements:

1. **Resource commitment at the gate**: People and funds formally committed; automatic cap from total supply
2. **Visible Go/Kill criteria**: Pre-defined scorecard, displayed to all gatekeepers; 65/100 typical pass threshold
3. **Real-time Red Flags**: Project leaders escalate significant changes immediately, not at the next gate

**Kill rates, split where Development starts** (report 31). Kill hard before Development; once it starts, kills should stay under 10% (report 03's guidance). PDI/APQC (Edgett 2011) measure the average business killing 20.3% of the projects that enter Development, the top quartile 5.0%, the bottom quartile 30.0%. PrismOS shows both rates on the Portfolio page and flags late kills above 10%; early kills carry no status. A project licensed out or spun out counts among those that reached Development and not as a kill (a PrismOS convention). Development starts at the gate that opens it for the variant: Gate 3, or Gate 2 for RAPID. A single portfolio band (the old 30-50%) mixes the two and has no source.

**A caution from outside Cooper:** strict gate criteria hurt novel projects through learning failure, and Conditional Go does not fix it (Sethi & Iqbal 2008, *Journal of Marketing* 72(1), n = 120). PrismOS does not yet scale gate rigidity with novelty.

### Scalable Variants

| Variant | For | Stages | Gates |
|---------|-----|--------|-------|
| Full | Major innovations, new-to-world, high-risk | 5 | 5 + PLR |
| Lite | Moderate risk: improvements, line extensions | 3 | 3 |
| XPress | Minor improvements, fixes, small modifications | 2 | 1 |

**Assignment rule**: Genuine new products -> Full. Significant modifications -> Lite. Minor modifications -> XPress.

**In PrismOS**: variant gates keep full-process numbers so each picks the ECV formula of that number: Lite holds gates 1, 3, 5; XPress holds gates 1, 3 (the idea screen and one decision gate); TD holds gates 1-4 (`modules/projects/model/stage-gate-map.ts`).

### Technology Development (TD) Track

```
TD Idea -> TD Gate 1 -> TD Stage 1 -> TD Gate 2 -> TD Stage 2 -> TD Gate 3 -> TD Stage 3 -> Applications Path Gate
                        Scoping        Technical     Detailed                                  (feeds NPD Gate 1)
                                       Assessment    Investigation
```

TD projects require adapted PRISM scoring: increased Technical Feasibility weighting, Market Attractiveness assessed at platform level (multiple potential applications).

### Agile-Stage-Gate Hybrid

- **Gates remain** as strategic oversight and resource commitment points
- **Agile operates within stages**: Stages 3-4 executed as 2-week sprints (6-12 sprints per stage)
- **Sprint reviews** replace traditional milestone reports with demonstrable product functionality
- **Emergent gating** (Cooper & Furst 2020): fluid go/kill decisions at any point based on real-time data
- **Build-Test-Feedback-Revise**: Each iteration produces a testable increment with customer feedback

### Eco-Stage-Gate (2025)

Cooper's sustainability integration:
- ESG screening criteria at every gate
- Eco-design work in every stage (Figures 1a and 1b of the 2024 PDI version): a first life cycle assessment (LCA) at Concept & Scoping, a life-cycle impact baseline in the business case, a full LCA in Development, environmental testing and certification in Testing, and an actual-against-expected impact check after launch
- 10-item Value-Based Scorecard (VBS) with Strategy, Reward, Win dimensions
- Sustainability/carbon footprint as explicit selection factors

PrismOS asks the stage items as an eco-design checklist at each gate and in the post-launch review (G-13), and keeps an LCA status on the project. Source: [cooper-2024-ecostage-gate-pdi.md](../sources/cooper-2024-ecostage-gate-pdi.md).

### Stage-Gate Agentic (2026)

Cooper's vision for autonomous AI agents in NPD:
- AI agents build business cases, design products, run simulations, plan launches
- Gates remain human-controlled decision points
- Companies like Siemens, Dassault, GE, Autodesk building integrated agentic platforms
- Design -> simulation -> optimization -> prototype -> testing as continuous loop
- Stage 1 in practice (Cooper & Brem, Jun 2026): the AI-INSIGHT agent runs 15 tools (Table 1); "After each task is completed, the agent pauses and awaits the team's review and challenges before proceeding to the next task." The team picks the tasks, and VoC results "must be verified by humans".

### PDMA Handbook Insights

Key additions from the 4th Edition (2023):
- **Portfolio on a Page**: Matrix view with projects as rows, stages as columns, dates in cells
- **Innovation Portfolio vs. NPD Portfolio**: Formal separation of ideas (pre-resource), active projects, and launched products
- **5-level governance structure**: Corporate -> Portfolio Board -> PLMT -> PMT -> Execution Teams
- **Front-end loading**: "The game is won or lost in the first five plays" (Stages 1-2)
- **3-4.5 product versions** shown to customers per project recommended across Development/Validation

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| 5-gate process model | Shipped | `gateNumber` field on projects |
| Process variants (Full/Lite/XPress/TD) | Shipped | `processVariant` field |
| TD track flag | Shipped | `trackType: 'commercial' \| 'technology-development'` |
| Gate reviews and gate monitor | Shipped | Decisions, conditions and deliverables in the review form; ECV, PI, Ps and date signals in the gate monitor |
| Kill rate metric | Shipped | Portfolio-level KPI |
| Reason of a Kill | Shipped | `killReason` field on projects and in the review |
| Stage funnel view | Shipped | Pipeline visualization |
| Ideas pipeline with promote-to-project | Shipped | Basic idea management |
| Post-launch review | Shipped (Phase 3) | Value realization tracking |
| Gate-specific ECV | Shipped | Formula dispatches on `gateNumber` |
| Eco-Stage-Gate ESG criteria | Shipped (G-13) | Eco-design checklist per gate and post-launch; LCA status |
| Resource commitment tracking | Not built | Person-days per project per gate |
| Portfolio on a Page view | Not built | Matrix view recommended by PDMA |
| Agile sprint management within stages | Not built | Sprint entities, backlog, burndown |
| 5-level governance roles | Not built | Requires enterprise auth + permissions |
| Agentic AI workflows | Partly built (P-06) | Stage 1 research steps: Table 1 tasks 3, 7, 5 and 6 as prompts for any AI, each reviewed by the team before the next; no agent runs them |

## Sources

- [Report 03: Stage-Gate Process](../03-stage-gate-process.md)
- [Report 15: PDMA Handbook Insights](../15-pdma-handbook-insights.md)
- [Report 19: Cooper Publications 2024-2026](../19-cooper-publications-2024-2026.md)
- [Report 31: Literature Pass, 2026-12](../31-literature-pass-2026-12.md)
- [Report 32: Builder Packet v2.2](../32-builder-packet-v2.md)
