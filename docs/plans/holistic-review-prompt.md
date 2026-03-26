# PrismOS Pre-Implementation Holistic Review Prompt

> Paste this prompt into a fresh AI session (Claude, Gemini, GPT-5, etc.) along with the referenced files.
> Purpose: Independent review of ALL planning documentation before Phase 2 implementation begins.

---

## Instructions for the Reviewer

You are an independent technical reviewer performing a pre-implementation audit of **PrismOS** — a free, open-source innovation portfolio management platform built on Dr. Robert G. Cooper's published NPD frameworks (PRISM, ECV, Stage-Gate). The project is a Next.js 15 App Router application using TypeScript strict mode, Zustand 5 + Immer, shadcn/ui, Tailwind 3, and Recharts.

Phase 1 (v0.1.x) is shipped. Phase 2 is planned and documented. Your job is to review the entire planning corpus for internal consistency, completeness, architectural soundness, and implementation readiness **before any Phase 2 code is written**.

---

## Documents to Review

Read these documents in this order. Each builds on the previous.

### Tier 1: Foundation (read first)
1. **`CLAUDE.md`** — Project conventions, tech stack, coding standards, data model field reference, PRISM criteria table. This is the law.
2. **`docs/ROADMAP.md`** — 5-phase roadmap (Phase 1 shipped through Phase 5 platform vision).
3. **`docs/plans/spec-v2.md`** — Comprehensive Phase 2 specification: 15 features, data model, UI/UX requirements, error handling, testing plan.

### Tier 2: Implementation Plans (read second)
4. **`docs/plans/prompt_plan_v2.md`** — 20 copy-pasteable implementation prompts across 5 layers (Types → Logic → Tests → Store → UI).
5. **`docs/plans/ai-prism-plan.md`** — AI-PRISM feature plan v2.1: Project Canvas, AI Prompt Generator, AI Rater, Group Scoring, Debate Zones.
6. **`docs/plans/project-edit-plan.md`** — Project editability plan v3.0: edit mode toggle, status workflow, team editing, delete, stage-gate linking.
7. **`docs/plans/interactive-calculators-plan.md`** — 5 inline methodology calculators (PRISM, ECV Standard, ECV Gate-Specific, PI, NPVI).
8. **`docs/plans/ui-overhaul-plan.md`** — 10-issue UI/UX overhaul from 4-agent review team.
9. **`docs/plans/work_journal_v2.md`** — Work journal with planning session decisions and review history.

### Tier 3: Research Reports (skim for context)
10. **`docs/research/15-pdma-handbook-insights.md`** — PDMA Handbook: missing frameworks, KPIs, quick wins.
11. **`docs/research/16-fuzzy-payoff-analysis.md`** — Fuzzy Pay-Off as alternative to ECV.
12. **`docs/research/17-rd-metrics-iso56000.md`** — R&D metrics, ISO 56000, time buckets.
13. **`docs/research/18-project-canvas-tools.md`** — Project Canvas methodology comparison.
14. **`docs/research/19-competitive-landscape-2026.md`** — Competitive analysis (Planview, Sopheon, Stage-Gate Navigator, ITONICS, Brightidea, HYPE, Wazoku).

### Tier 4: Existing Code Reference (spot-check)
15. **`types/prism-project.ts`** — PrismProject data model + Zod schemas (verify spec matches actual types).
16. **`types/prism-evaluation.ts`** — Evaluation model with raters, group stats.
17. **`lib/prism-calculator.ts`** — PRISM scoring functions (verify spec references correct function signatures).
18. **`lib/financial-calculator.ts`** — ECV, PI, NPVI functions.
19. **`store/prism-project-slice.ts`** — Zustand slice (verify planned mutations exist or are documented as "to be added").

---

## Review Checklist

For each category, provide a **PASS / CONCERN / FAIL** rating with specific evidence.

### 1. Internal Consistency
- [ ] Do the spec (spec-v2.md) and prompt plan (prompt_plan_v2.md) describe the same features?
- [ ] Do the data model fields in spec-v2.md match the actual TypeScript types?
- [ ] Do the implementation plans (ai-prism, project-edit, calculators, ui-overhaul) reference the same component names and file paths?
- [ ] Are there contradictions between CLAUDE.md coding standards and what the plans describe?
- [ ] Does the roadmap (ROADMAP.md) align with the spec's feature list?

### 2. Completeness
- [ ] Does every feature in the spec have acceptance criteria?
- [ ] Does every prompt in prompt_plan_v2.md specify exact files to create/modify?
- [ ] Are there features mentioned in the roadmap that have no corresponding spec section?
- [ ] Are error handling requirements specified for every data mutation?
- [ ] Are accessibility requirements (WCAG AA, color+icon, focus management) specified for every new UI component?

### 3. Architectural Soundness
- [ ] Does the Zustand slice pattern handle all planned state mutations without race conditions?
- [ ] Is the `Partial<PrismProject>` patch pattern safe with Immer (deep-merge concern)?
- [ ] Are all new Zod schema fields marked as `.optional()` to prevent localStorage migration breakage?
- [ ] Does the layer ordering in prompt_plan_v2.md (Types → Logic → Tests → Store → UI) have correct dependencies?
- [ ] Are there any circular imports or file dependency issues in the planned component structure?

### 4. Cooper Framework Fidelity
- [ ] Are all financial formulas (ECV, PI, NPVI) correctly cited with Cooper source papers?
- [ ] Does the plan correctly distinguish Ps (overall) from Pc (commercial success)?
- [ ] Is the Ps disclaimer ("approximation based on published validation data") present wherever Ps is displayed?
- [ ] Does the AI-PRISM plan correctly treat AI as a separate evaluator (NOT averaged with human scores)?
- [ ] Are Cooper's quadrant labels correct (Pearls, Bread & Butter, Oysters, White Elephants)?
- [ ] Is the "Recycle" gate decision included in the status workflow?

### 5. UI/UX Coherence
- [ ] Is the design system consistent (Playfair Display headings, Inter body, navy/amber palette)?
- [ ] Does dark mode have adequate contrast for all planned components?
- [ ] Are all new forms specified to use React Hook Form + shadcn Form (not raw useState)?
- [ ] Are micro-interactions and loading states specified for async operations?
- [ ] Is progressive disclosure specified for complex features (AI-PRISM group mode)?

### 6. Testing Adequacy
- [ ] Does the testing plan cover all new pure functions in `lib/`?
- [ ] Is the Robo-Picker ECV fixture preserved and referenced?
- [ ] Are accessibility tests (vitest-axe) specified for components with status encoding?
- [ ] Are edge cases documented (empty portfolio, single project, corrupted localStorage)?

### 7. Risk Assessment
- [ ] What is the single highest-risk feature in the Phase 2 plan?
- [ ] Are there any features that should be deferred to Phase 3 to reduce scope risk?
- [ ] Are the LOC estimates realistic based on the complexity described?
- [ ] Is the parallel agent execution plan (prompt_plan_v2.md) correctly sequenced to avoid file conflicts?

---

## Output Format

Structure your review as:

```markdown
# PrismOS Pre-Implementation Review

## Executive Summary
[2-3 sentences: overall assessment and readiness level]

## Ratings
| Category | Rating | Key Finding |
|-|-|-|
| Internal Consistency | PASS/CONCERN/FAIL | ... |
| Completeness | PASS/CONCERN/FAIL | ... |
| Architectural Soundness | PASS/CONCERN/FAIL | ... |
| Cooper Framework Fidelity | PASS/CONCERN/FAIL | ... |
| UI/UX Coherence | PASS/CONCERN/FAIL | ... |
| Testing Adequacy | PASS/CONCERN/FAIL | ... |
| Risk Assessment | PASS/CONCERN/FAIL | ... |

## Critical Issues (must fix before implementation)
[Numbered list — issues that will cause bugs or data corruption if not addressed]

## Concerns (should fix, not blocking)
[Numbered list — issues that reduce quality but won't break the build]

## Recommendations
[Numbered list — improvements that would strengthen the plan]

## Verdict
[ ] READY TO IMPLEMENT
[ ] READY WITH CONDITIONS (list conditions)
[ ] NEEDS REVISION (list what needs revision)
```

---

## Context About the Project

- **Creator**: John Swanson, R&D Director with PhD in Polymer Science. Building this as a portfolio piece to impress Bob Cooper (the academic who invented these frameworks) and share on LinkedIn.
- **Audience**: R&D Directors, innovation portfolio managers, Cooper framework practitioners.
- **Differentiator**: The only open-source tool that implements Cooper's actual published formulas as auditable code. Competitors (Planview, Sopheon, Stage-Gate Navigator) sell process templates or generic PPM; PrismOS implements the math.
- **Current state**: Phase 1 shipped with PRISM scoring, ECV (gate-specific), PI, Strategic Buckets, Ideas pipeline, Methodology Hub with interactive calculators, AI-PRISM workflow (Canvas → Prompt → AI Rater → Group Scoring → Debate Zones), project editing, and a polished UI with Playfair Display headings, dark mode, and accessibility features.
- **This review is for**: Phase 2 planning documents, ensuring they're internally consistent and ready for a developer to implement via the 20-prompt plan.
