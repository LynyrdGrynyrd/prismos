# Stage-Gate Process: 5th Generation Framework

## Summary

Stage-Gate is the dominant new-product development (NPD) process framework used in industry, now in its 5th generation. Originally conceived by Robert Cooper in the 1980s as a linear "tollgate" system, it has evolved into a flexible, scalable, and iterative framework that accommodates Agile methods, parallel processing, digital tools, and lean principles. The 5th generation addresses the most persistent criticisms of earlier versions: inflexibility for small projects, lack of iteration within stages, and gates that function as rubber stamps rather than genuine investment decisions.

The core architecture remains: alternating Stages (work phases where teams execute activities) and Gates (decision points where gatekeepers make Go/Kill/Hold/Recycle decisions with committed resources). What has changed is the scalability of the process (three variants for different risk levels), the hybrid integration with Agile sprints, the formalization of "gates with teeth" as genuine investment decisions, and the addition of a Technology Development (TD) track that feeds platform technologies into the commercial NPD process.

For AI-PRISM, Stage-Gate defines the structural context for PRISM scoring and ECV calculation. Each gate is a decision node where the scorecard and financial model are applied. Understanding which gate the project is at determines which ECV formula to use, which PRISM sub-questions are answerable, and what deliverables are expected.

---

## Stage-Gate Architecture: The Full Model

The standard 5th generation Stage-Gate Full process has five stages, five gates, and a post-launch review:

```
Idea → Gate 1 → Stage 1 → Gate 2 → Stage 2 → Gate 3 → Stage 3 → Gate 4 → Stage 4 → Gate 5 → Stage 5 → PLR
        Idea     Scoping   Business  Feasibil. Develop.  Testing & Go to   Launch   Post-
        Screen            Case                           Validation Launch          Launch
                                                                                    Review
```

### Stage Descriptions

| Stage | Name | Key Activities | Team | Duration |
|-|-|-|-|-|
| Stage 1 | Scoping | Quick desktop research: market size, competitive scan, technical feasibility sketch | Small, core | 2–6 weeks |
| Stage 2 | Build Business Case | VoC research, competitive analysis, technical assessment, detailed business case, financial projections | Cross-functional | 2–6 months |
| Stage 3 | Development | Full product development, prototype builds, iterative build-test-feedback-revise loops | Full project team | 6–24 months |
| Stage 4 | Testing & Validation | In-house testing, customer field trials, pilot production, market testing | Full team + Operations | 2–6 months |
| Stage 5 | Launch | Full commercialization, manufacturing scale-up, market rollout | Full team + Sales/Marketing | Ongoing |
| PLR | Post-Launch Review | Audit of actual vs. predicted performance; capture lessons | Core team + Management | 6–12 months post-launch |

### Gate Descriptions and Criteria

Gates are **investment decision points**, not milestone reviews. A Go decision at a gate requires that resources (people and funds) be explicitly committed to the next stage. A Go without resource commitment is a "hollow Go" — which leads directly to pipeline gridlock.

| Gate | Name | Question Answered | Key Deliverables | Decision Criteria |
|-|-|-|-|-|
| Gate 1 | Idea Screen | Is this worth a Scoping effort? | Idea brief, initial alignment check | Strategic fit, no obvious fatal flaws; use scorecard |
| Gate 2 | Second Screen | Is this worth building a full Business Case? | Scoping results, preliminary market data | Technical feasibility, market attractiveness, strategic alignment |
| Gate 3 | Go to Development | Is the Business Case sound? Commit to full development? | Full business case, VoC, financial model (ECV) | ECV positive, PRISM score, resource availability |
| Gate 4 | Go to Testing | Is the developed product ready for validation? | Working prototype, test plan | Product meets spec, test plan credible |
| Gate 5 | Go to Launch | Is the validated product ready for market? | Test results, launch plan, operations sign-off | Market acceptance demonstrated, launch plan funded |

---

## Gates with Teeth

"Gates with teeth" is the operationalization of genuine Go/Kill decision authority. Cooper (2021) identifies the absence of real kill decisions as the primary cause of pipeline gridlock.

**The problem:** After initial Go at Gate 1, subsequent gates often function as milestone check-ins. Management does not know how to say "no." Projects acquire momentum ("a life of their own"), sustained by sunk cost reasoning, executive sponsorship, and enthusiasm — not merit.

**The solution — three requirements for gates with teeth:**

1. **Resource commitment at the gate:** If the decision is Go, the people and funds for the next stage must be formally committed at the meeting. The PMO or Process Manager records which person-days are committed to which project. An automatic cap on total approvals emerges from the total resource supply.

2. **Visible Go/Kill criteria (scorecard):** Gates must use explicit, pre-defined criteria — not just financial data but qualitative strategic and market criteria. Cooper's 7-factor gate scorecard (Figure 3 in Cooper 2021) includes: Strategic Alignment, Product Competitive Advantage, Market Attractiveness, Leverages Core Competencies, Technical Feasibility, Potential for Reward, and Acceptable Risk. Each gatekeeper scores the project 0–10 on each factor independently. Scores are displayed on the meeting room screen; differences promote debate. A combined score of ~65/100 is typically a pass threshold.

3. **Real-time monitoring with Red Flags:** Projects in trouble between gates do not wait for the next gate. The project leader throws a "red flag" — triggering an immediate meeting with the PMO/Process Manager and, if serious, an emergency gate review. Red flag triggers include: significant decrease in expected sales or NPV, going over budget, missed milestones, technical roadblocks, or loss of key product features.

**Resource allocation tracking:** The PMO maintains a resource spreadsheet: people across the top, projects down the left, person-days per month in each cell. Overloaded people (>100% allocated) and under-resourced projects (<0.5 FTE) are immediately visible. Cooper's Figure 2 example showed three people overloaded (145%, 182%, 118%) and three projects under-resourced — both visible in a single monthly view.

---

## Scalable Stage-Gate Variants

5th generation Stage-Gate provides three scalable versions calibrated to project risk and scope. This addresses the criticism that a full 5-stage process is bureaucratic overkill for minor projects.

| Variant | Projects | Stages | Gates | Process |
|-|-|-|-|-|
| Stage-Gate Full | Major innovations, new-to-world, high-risk | 5 stages | 5 gates + PLR | Complete process |
| Stage-Gate Lite | Moderate risk: product improvements, line extensions | 3 stages | 3 gates | Compressed, combined stages |
| Stage-Gate XPress | Minor improvements, product fixes, small modifications | 2 stages | 1 gate | Minimal overhead |

**Time savings from parallel processing:** Moving activities from sequential to parallel (overlapping stages, starting Stage N+1 activities before Stage N is complete) saves approximately 27.6% of total cycle time while maintaining quality, according to Cooper (2024, 5th Gen).

**Assignment rule of thumb:** If a project is classified as an Innovation or Genuine New Product (bucket: ~28% of portfolio per IRI 2020), apply Stage-Gate Full. If classified as a New Product Line or Significant Modification, apply Stage-Gate Lite. If a Minor Modification or Cost Reduction, apply Stage-Gate XPress.

---

## Stage-Gate TD: Technology Development Track

Stage-Gate for Technology Development is a separate 3-stage, 4-gate process that runs upstream of the standard NPD process. Its purpose: advance platform technologies, fundamental research, or exploratory development to the point where they are ready to feed into a commercial project at Gate 1 or Gate 2 of Stage-Gate Full.

**TD Process Structure:**
```
TD Idea → TD Gate 1 → TD Stage 1 → TD Gate 2 → TD Stage 2 → TD Gate 3 → TD Stage 3 → Applications Path Gate
                       Project        Technical    Detailed                                (feeds into NPD Gate 1)
                       Scoping        Assessment   Investigation
```

**Applications Path Gate:** The final TD gate decides whether the technology is ready to be committed to a commercial development project. It assesses: technology readiness level, potential applications identified, business case sketched, and resources available for Stage 1 Scoping.

**PRISM in TD context:** The PRISM scorecard must be adapted for TD projects. Technical Feasibility weighting increases (technology is the primary deliverable). Market Attractiveness and Customer Need are assessed at the platform level (multiple potential applications), not at a single product level. The AI-PRISM system should flag when a project is in the TD track and adjust scoring guidance accordingly.

---

## Agile-Stage-Gate Hybrid

The Agile-Stage-Gate hybrid integrates Agile software development methods into the Stage-Gate framework without replacing the gate structure. It is particularly relevant for products with significant digital or software components, or where customer requirements are expected to evolve during development.

**Integration model (Cooper 2024, 5th Gen):**

- **Gates remain:** Stage-Gate's go/kill decision points are preserved. Gates provide strategic oversight, resource commitment, and senior management checkpoints that Agile sprints alone cannot provide.
- **Agile operates within stages:** Stage 3 (Development) and Stage 4 (Testing) are executed as a series of sprints. Each sprint is typically 2 weeks; a stage may contain 6–12 sprints.
- **Sprint deliverables:** Each sprint ends with a working, tested increment of the product. Sprint reviews replace traditional stage-end milestone reports with demonstrable product functionality.
- **Emergent gating:** For highly uncertain projects, a more fluid "emergent gating" model (Cooper & Fürst 2020) allows go/kill decisions to be made at any point based on real-time data, not only at fixed stage boundaries.
- **Build-Test-Feedback-Revise:** The core Agile loop. Each iteration produces a prototype or product increment that is tested with real customers. Feedback is incorporated before the next build. This replaces the waterfall assumption that requirements are fully specified before development begins.

**Scrum artifacts in Stage-Gate:**
- Product Backlog → equivalent to Stage 3 activity list, but prioritized by value
- Sprint Backlog → two-week work commitment
- Sprint Review → mini-gate with customer feedback
- Definition of Done → gate deliverable specification

**When to apply the hybrid:** Projects where (a) customer needs are not fully known at Gate 3, (b) the product has significant digital/software content, (c) competitive dynamics require rapid iteration, or (d) the team is already Agile-trained.

---

## Kill Rates and Portfolio Health

Industry data shows that gate processes kill far too few projects. The PDMA estimate (Cooper 2021) is that only 1 in 4 projects that enter Development becomes a commercial success. Ideally, a healthy Stage-Gate system should achieve a much higher pre-development kill rate, catching weak projects at Gates 1–2 rather than after significant investment.

**Benchmark kill rates by gate (Cooper 2024, 5th Gen):**
- Gate 1: ~70% of ideas screened out (high kill rate appropriate — ideas are cheap)
- Gate 2: ~50% of Scoping projects proceed to Business Case
- Gate 3: ~40% of Business Case projects proceed to Development
- Beyond Gate 3: Kill rate should be <10% (if early-stage killing is working well)

**Signs of unhealthy gate process:**
- Kill rate at Gate 3+ is >25% (too many bad projects slipping through early gates)
- Projects routinely "recycled" rather than killed (false recycling as avoidance)
- All gate decisions are Go (no real kill mechanism)
- Gate decisions made without resource commitment
- Slip rate > 30% (Cooper 2024 IRI benchmark: 32.3%)

---

## Implementation Notes

**AI-PRISM integration:** Each project record should include a `currentGate` field (1–5 or TD1–TD4). This determines: which ECV formula to display, which PRISM sub-questions are unlocked (some are answerable only post-Stage-2 VoC), and which gate deliverables checklist to show.

**Gate scorecard UI:** Display each gatekeeper's score as a horizontal bar per criterion. Show mean and standard deviation. Highlight criteria with high std dev (disagreement) in amber — these are the discussion priorities, not the averages.

**Resource commitment tracking:** The system should maintain a resource ledger: for each gate Go decision, record person-days committed by person and by project. Surface overloads (>100%) and under-resourced projects (<0.5 FTE) in the portfolio dashboard.

**Variant classification:** Implement a project classifier at intake that asks three questions: (1) Is this new to the world or to the company? (2) What is the estimated development budget? (3) What is the estimated time-to-market? The answers route the project to Full/Lite/XPress and set the correct gate template.

**Stage-Gate TD flag:** Add a `trackType` field to projects: `commercial` (standard) or `technology-development` (TD). TD projects display the TD gate structure and use modified PRISM weights.

---

## Open Questions & Conflicts

**Q1: Gate 3 as the "big bet" gate.** Cooper consistently identifies Gate 3 as the most critical — the point where the largest resource commitment is made and the business case must be ironclad. AI-PRISM's PRISM scoring should be most rigorous at Gate 3. The system should enforce that a full PRISM run (all 7 factors, all sub-questions, 10-run reliability method) is completed before Gate 3 submission.

**Q2: Agile sprint duration vs. gate timing.** If sprints are 2 weeks and Gate 4 is expected after Stage 3 (Development), the gate timing may land mid-sprint. The hybrid model should define gates at sprint review boundaries, not arbitrary calendar dates.

**Q3: Kill vs. Hold vs. Recycle.** Cooper defines four gate outcomes: Go, Kill, Hold (approved but unfunded until resources free up), and Recycle (sent back for more work). AI-PRISM should model all four, not just Go/Kill. A Hold queue is essential for managing pipeline gridlock — projects on hold retain their ranking and move up when resources free up.

**Q4: Stage-Gate Lite gate criteria.** Lite's compressed 3-gate structure merges some stages. Clarify which ECV formula applies at each Lite gate, since the standard gate-specific formulas assume the Full 5-stage structure. For Lite, Gate 2 (mid-process) likely maps to Full's Gate 3 formula.

*Answered in PrismOS (2026-12-10):* variant gates keep their full-process numbers, so each gate uses the full formula of the same number. Lite holds gates 1, 3 and 5; XPress holds gates 1 and 3; TD holds gates 1 to 4. These sets are PrismOS readings of Cooper's variants. See `modules/projects/model/stage-gate-map.ts` and G-02 in `docs/specs/gates.md`.

---

## Sources Consulted

- Cooper, R.G. (2024). "The 5th Generation Stage-Gate Idea-to-Launch Process." *IEEE Engineering Management Review* 50(4): 43–55. Pages 1–14.
- Cooper, R.G. (2021). "Unlocking 'Pipeline Gridlock': Effective Portfolio Management is the Key." *Innovation Management*, Nov 8, 2021. Full paper.
- Cooper, R.G., Desai, M., Green, L., & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." *Research-Technology Management* 67:1, 55–66. Full paper.
- Cooper, R.G. & Fürst, P. (2020). "Agile development for manufacturers: The emergent gating model." *Innovation Management*, Nov 10, 2020.

---

## Related Reports

- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM scoring is applied at gates; gate criteria and scoring protocol are defined here
- [ECV Financial Models](02-ecv-financial-models.md) — gate-specific ECV formulas depend on which Stage-Gate stage the project occupies
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — 5th Generation Stage-Gate, Agile-Stage-Gate (Tetra Pak), Eco-Stage-Gate, and Stage-Gate Agentic updates
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — PDMA-recommended Stage-Gate improvements including scalable variants, front-end loading, and governance structure
- [Portfolio Management](04-portfolio-management.md) — gates with teeth and pipeline gridlock solutions require portfolio-level resource commitment tracking
- [AI in NPD](05-ai-in-npd.md) — RAPID process for AI adoption mirrors Stage-Gate structure; AI-PRISM positions at gate decision points
- [NPD Success Factors](08-npd-success-factors.md) — process quality (not mere presence) drives NPD performance; gate rigor is a top success driver
- [Framework Gap Analysis](12-framework-gap-analysis.md) — identifies Agile-Stage-Gate hybrid, TRL mapping, and Design Thinking as Stage-Gate extensions
- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — ISO 56001 Clause 8 (Operation) maps directly to Stage-Gate process requirements
- [Literature Pass, 2026-12](31-literature-pass-2026-12.md) — PDI/APQC kill rates (20.3% average of projects entering Development, 5.0% top quartile) back this report's per-gate guidance; the Portfolio page now splits kill rate where Development starts, flagging late kills above 10%
- [Builder Packet v2.2](32-builder-packet-v2.md) — corrects "Kill Rates and Portfolio Health": "1 in 4" is Cooper's own figure (*Ivey Business Journal*, 2000, p.55), and the 2021 PDMA source named there was not traced. Edgett (2011) measures 53.2% for the same quantity, success from the start of Development, so the two differ by 2.1 times
