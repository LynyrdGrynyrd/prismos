# Research: Project Canvas Methodologies & Innovation Tools

**Date**: 2026-03-26
**Sources**:
- Project Canvas (projectcanvas.dk) — visual template
- Project Canvas Explanatory Manual (2014)
- The Collaborative Innovation Canvas (HYPE, Tim Woods)
- Pyykkonen et al. (2023) — "Human Factors in Managing Strategic Funnels of Innovation", AHFE Vol. 97

---

## 1. Project Canvas Methodology vs. PrismOS Current Canvas

### What Project Canvas (projectcanvas.dk) Covers

Project Canvas is a 12-element project communication and overview tool built on PRINCE2, PMI, and Scrum. Elements are grouped into four categories:

| Category | Elements |
|-|-|
| Goal-setting | Purpose, Scope, Success Criteria, Outcome |
| Timeframe | Actions, Milestones |
| People | Team, Stakeholders, Users |
| Environment | Resources, Constraints, Risks |

**Key philosophy**: The canvas is a shared communication artifact — its primary value is aligning everyone on the same page, not generating content for AI analysis. It is used at project kickstart, for status briefing, and as a lightweight PM tool.

### PrismOS Current Canvas (5 fields)

| PrismOS Field | Project Canvas Equivalent |
|-|-|
| Product Description | Outcome (partial) |
| Target Market | Users (partial) |
| Value Proposition | Purpose (partial) |
| Technical Approach | Actions/Scope (partial) |
| Competitive Landscape | (no equivalent — business context) |

### Critical Gaps

PrismOS canvas is missing the following Project Canvas elements that are directly relevant to Stage-Gate NPD:

1. **Purpose / Strategic Intent** — "Why are we doing this?" distinct from the product description. Feeds AI-PRISM strategic fit scoring.
2. **Success Criteria** — Measurable, time-bound criteria for project success. Currently absent; critical for gate review go/kill decisions.
3. **Scope** — What is in and out of scope. Prevents scope creep and clarifies what the AI is evaluating.
4. **Constraints** — Known limitations (time, budget, regulatory, physical). Directly relevant to PRISM feasibility dimension.
5. **Risks** — Known risks and mitigation approach. Directly relevant to PRISM risk scoring.
6. **Stakeholders** — Who has interest/influence on the project. Missing entirely; relevant to gate approval context.
7. **Milestones / Timeline** — Not captured in any structured way.

**Assessment**: PrismOS covers the "what and who" (product, market, value) but is missing the "why, how constrained, and how measured" dimensions that make a canvas useful for gate decisions. The AI-PRISM prompt is being asked to score projects on feasibility, risk, and strategic fit without the fields that capture those inputs.

---

## 2. What the Collaborative Innovation Canvas Adds

The HYPE Collaborative Innovation Canvas (Tim Woods) operates at the **innovation program level**, not the individual project level. It is structured around three pillars with eight sections:

| Pillar | Sections |
|-|-|
| Alignment | Strategy, Resources |
| People | Stakeholders, Audience, Communications |
| Process | Decision Making, Execution, Measurements |

### Key Additions Relevant to PrismOS

**Strategy alignment**: Each project should explicitly state how it connects to company-level innovation strategy goals. PrismOS currently has no "strategic alignment" field — the AI infers this from Value Proposition + Competitive Landscape, which is indirect.

**Decision Making**: The canvas explicitly captures how go/kill decisions are made, who is involved, and what criteria they use. PrismOS's Stage-Gate UI should surface the decision-making framework (gate criteria, reviewer roles) as part of the project record, not just the AI score.

**Measurements**: Distinct from success criteria — this is about how the innovation program tracks portfolio health over time. Relevant to PrismOS dashboard / portfolio view.

**Communications**: How the project team creates momentum and builds credibility. Less directly applicable to PrismOS per-project canvas, but relevant to the idea-submission UX (how submitters "pitch" the project).

**Key insight from HYPE**: Innovation at an early stage needs a fast-track process with flexibility — "New fresh ideas do not comply with complex processes and tend to be killed from the start." This argues against adding too many required canvas fields for early-stage (Discovery/Scoping) gates. Field requirements should scale with gate stage.

---

## 3. Human Factors in Strategic Funnels — Applicability to PrismOS Stage-Gate UI

Pyykkonen et al. (2023) introduces a systemic framework for managing multiple innovation projects through funnels simultaneously. Key findings:

### Innovation Funnel Stages (directly mappable to Stage-Gate)

| Funnel Phase | Stage-Gate Equivalent | Key Human Factors |
|-|-|-|
| Impulses | Discovery / Ideation | Domain expertise identification, opportunity sensing |
| Observations | Scoping | Scenario building, team formation |
| Innovations | Business Case / Development | Self-organizing teams, idea selection, domain specialist involvement |
| Implementation | Launch / Post-Launch | Roadmap, business model, team cohesion |

### Human Factor Findings Applicable to PrismOS UI

1. **Team composition matters at every gate**: The paper emphasizes "team cohesion between various aspects of personal competence." PrismOS Stage-Gate UI should capture who is on the project team and their functional roles — not just the project champion. This is missing from the current canvas.

2. **Value-based approach + clear innovation strategy**: Successful funnel management requires a shared innovation strategy that all projects are evaluated against. PrismOS PRISM scoring should include an explicit "strategic alignment" dimension with a visible, shared definition.

3. **Self-organizing teams and commitment**: The paper stresses that team commitment and multidisciplinary engagement drive funnel success. Gate reviewers in PrismOS should be able to flag team readiness, not just technical/financial metrics.

4. **Knowledge management across stages**: "How to manage knowledge in the innovation process" is a core research question. PrismOS stage transitions should carry forward and preserve canvas data from prior gates rather than requiring re-entry.

5. **Maturity-level gating**: Projects at different maturity levels require different information. Early gates (Impulses/Discovery) should have lighter canvas requirements; later gates (Implementation) require full Business Model Canvas elements. PrismOS should enforce stage-appropriate required fields.

6. **Domain specificity**: Innovation content is "extremely domain specific." PrismOS AI-PRISM scoring should have domain context — the same technical approach scores differently in a regulated vs. unregulated market.

---

## 4. Recommendation: Should PrismOS Restructure Its Canvas?

### Verdict: Yes — but with stage-gated field requirements

The current 5-field flat canvas is insufficient for driving AI scoring quality and gate decision support. A restructured canvas should:

#### Recommended Canvas Structure

**Core (required at all gates)**
- Project Name + Owner
- Strategic Purpose — Why are we doing this? (1-2 sentences, distinct from product description)
- Product / Solution Description — What is being built?
- Target Market / Users — Who benefits?
- Value Proposition — Why will they choose this?

**Gate 1+ (Scoping and beyond)**
- Scope — What is in/out of scope?
- Success Criteria — Measurable outcomes with timeframe
- Competitive Landscape — Market alternatives and differentiation

**Gate 2+ (Business Case and beyond)**
- Technical Approach — How will it be built?
- Constraints — Budget, time, regulatory, resource limits
- Risks — Known risks and mitigation plans
- Team — Members and functional roles
- Stakeholders — Key sponsors, gatekeepers, influencers

**Gate 3+ (Development and beyond)**
- Milestones — Key dates and measurable checkpoints
- Resources Required — Budget, headcount, equipment
- Decision-Making Criteria — Gate-specific go/kill criteria

#### Changes to AI-PRISM Prompt

With structured canvas fields, the AI-PRISM prompt can be more precise:
- Use **Strategic Purpose** (not Value Proposition) for strategic fit scoring
- Use **Constraints + Risks** directly for feasibility and risk dimensions
- Use **Success Criteria** for measurability assessment
- Use **Team** for resource/execution readiness scoring

#### What NOT to adopt from Project Canvas

Project Canvas is primarily a **team communication tool** (offline, post-it based). Its Milestones and Actions elements are project management artifacts that belong in a project plan, not a gate review canvas. PrismOS should keep its canvas focused on strategic and innovation assessment inputs, not project execution tracking.

#### What NOT to adopt from Collaborative Innovation Canvas

The HYPE canvas operates at program level (how you run your innovation program) rather than project level. PrismOS's **portfolio dashboard** could incorporate the program-level sections (Measurements, Decision Making governance), but these do not belong in per-project canvas fields.

---

## Summary Table

| Gap | Source | PrismOS Impact | Priority |
|-|-|-|-|
| Strategic Purpose field | Project Canvas | Cleaner PRISM strategic fit scoring | High |
| Success Criteria field | Project Canvas | Gate go/kill decision support | High |
| Constraints field | Project Canvas | PRISM feasibility scoring | High |
| Risks field | Project Canvas | PRISM risk scoring | High |
| Stage-gated required fields | Pyykkonen + HYPE | Reduce friction at early gates | High |
| Team / Stakeholders fields | Project Canvas + Pyykkonen | Execution readiness scoring | Medium |
| Scope field | Project Canvas | AI context quality | Medium |
| Strategic alignment dimension in PRISM | HYPE CIC | Program-level coherence | Medium |
| Milestones field | Project Canvas | Not recommended for canvas | Low |
| Program-level measurements | HYPE CIC | Portfolio dashboard, not canvas | Low |

---

## Related Reports

- [UI/UX Patterns](13-ui-ux-patterns.md) — scoring interface patterns and progressive disclosure principles for the canvas-driven project detail views
- [PRISM Scoring Model](01-prism-scoring-model.md) — canvas fields (Strategic Purpose, Constraints, Risks) feed directly into PRISM criterion scoring
- [AI in NPD](05-ai-in-npd.md) — AI-PRISM prompt quality depends on structured canvas inputs for feasibility and risk dimensions
- [Framework Gap Analysis](12-framework-gap-analysis.md) — Design Thinking and JTBD produce the VoC evidence that canvas fields should capture
- [Stage-Gate Process](03-stage-gate-process.md) — stage-gated field requirements align with Stage-Gate deliverable expectations at each gate
- [NPD Success Factors](08-npd-success-factors.md) — sharp product definition (success driver #2) is operationalized through canvas scope and success criteria fields
