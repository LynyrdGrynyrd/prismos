# PrismOS — Agent Workflow Guide

> Use this file for **how agents should work in this repo**.
> Use `CLAUDE.md` for **project architecture, domain rules, and coding constraints**.

---

## Purpose

PrismOS uses agents to accelerate delivery, not to add ceremony. The goal of this guide is to keep work:

- scoped
- resumable
- reviewable
- documented
- aligned with the existing code philosophy

Agents should favor **clarity, locality, and durable context** over speed-at-all-costs.

---

## Code Philosophy

These rules apply to both implementation and planning.

### Locality of Behavior

- Keep related logic close to the workflow or data structure it serves.
- Prefer feature-local helpers over distant abstractions.
- Put interfaces to a structure near that structure unless there is already a clear shared boundary.

### Solve Today's Problems

- Fix the real problem in front of you.
- Do not invent generic infrastructure for hypothetical future work.
- Expand abstractions only when multiple live call sites already need the same thing.

### Minimal Abstraction

- Prefer direct function calls and small helpers.
- Avoid “framework within the app” patterns.
- If a workflow can be understood by reading one feature folder or one slice plus one helper, that is usually the right level.

### Readability > Cleverness

- Optimize for obvious code.
- Follow existing repo structure and naming.
- Reduce surprise: similar files should solve similar problems in similar ways.

### Context Is a Deliverable

- Important work should leave behind enough context for the next session to continue safely.
- Context is not “extra”; it is part of the implementation.

---

## Working Modes

Agents should move through work in this order:

1. **Discuss / Align**
   - Understand the request.
   - Inspect the relevant code and docs.
   - Bound the intended work before making broad changes.

2. **Implement**
   - Make the smallest complete change that solves the real problem.
   - Reuse existing helpers and boundaries before adding new ones.

3. **Verify**
   - Run the relevant existing tests, lint, or build steps for the touched area.
   - Prefer focused verification first, then broader checks when the surface area warrants it.

4. **Document**
   - Update the nearby durable guidance if the change alters behavior, boundaries, workflow, or architecture.

---

## Harness And Symphony

- `WORKFLOW.md` is the repo-owned Symphony contract for Linear-backed orchestration.
- `docs/agent-harness.md` defines validation gates, workpad structure, and PR handoff expectations.
- `docs/symphony.md` defines the Linear state model, workspace hooks, and live-run setup.
- Use `npm run harness:workflow` after editing `WORKFLOW.md`, `package.json`, or harness docs.
- Use `npm run verify:fast` for the default implementation gate, `npm run verify` before PR handoff, and `npm run test:e2e` when route, UI, auth, persistence, health/readiness, or Playwright-covered behavior changes.
- Agents may land work only when the tracker issue is explicitly in `Merging` and human approval is clear; normal completed implementation moves to `Human Review`.

---

## Scope and Todo Rules

### Work from Explicit Scope

- Before multi-file or high-risk work, define the intended scope clearly.
- Scope can live in:
  - the session `plan.md`
  - SQL todos
  - the user’s explicit request

### Keep Todos Bounded

- Todos should describe concrete, reviewable work.
- Prefer “tighten governance write boundary” over vague items like “clean up store”.

### Re-Align When Scope Changes

Stop and re-align when:

- a change requires touching a second subsystem that was not obviously in scope
- the requested fix turns out to require a product or UX decision
- the current plan is no longer the best representation of the work

Do not quietly expand a task into a larger refactor just because the opportunity exists.

---

## Context Manifest Rules

For larger tasks, cross-cutting refactors, audits, or work likely to span multiple sessions, agents should leave behind a **context manifest** in session artifacts or task notes.

The manifest should explain:

- how the current flow works
- which files or modules own the behavior
- what assumptions or gotchas matter
- what was discovered during implementation
- what the next likely seam is

In this repo, the default places for that durable context are:

- session `plan.md`
- architecture audit docs in `docs/architecture/`
- focused implementation notes already living near the work

Do **not** create extra repo markdown files for planning unless explicitly asked. Prefer existing docs and session-state artifacts.

---

## Specialized Agent Roles

These roles are worth using repeatedly in PrismOS.

### Context-Gathering Agent

Use for:

- new feature work
- large refactors
- cross-cutting audits
- resuming older tasks with unclear context

Responsibility:

- map affected files, flows, constraints, and integration points

### Context-Refinement Agent

Use for:

- long-running work
- end-of-session cleanup
- after discovering hidden dependencies or wrong assumptions

Responsibility:

- update durable context when reality diverges from the original plan

### Code-Review Agent

Use for:

- meaningful code changes
- risky store/persistence refactors
- pre-merge or pre-finish review passes

Responsibility:

- find real issues, especially:
  - duplicated scaffolding
  - broken repo patterns
  - correctness gaps
  - security or reliability issues

### Service-Documentation Agent

Use for:

- boundary changes
- architectural refactors
- changing feature ownership
- updating core workflows

Responsibility:

- keep `CLAUDE.md`, `AGENTS.md`, and relevant docs aligned with the code

---

## When to Delegate

Delegate when one of these is true:

- the task needs broad context gathering across many files
- a review pass is logically separate from implementation
- documentation updates require scanning multiple docs
- the work benefits from isolated context windows

Do **not** delegate simple file reads, obvious one-file edits, or routine focused checks.

---

## Documentation Update Rules

Update docs in the same pass when changes affect:

- architectural boundaries
- store ownership
- route ownership
- workflow expectations
- core feature behavior
- long-lived implementation guidance

Most likely targets in this repo:

- `CLAUDE.md`
- `AGENTS.md`
- `docs/architecture/refactor-performance-audit-*.md`
- session `plan.md`

Prefer updating an existing doc over creating a new one.

---

## Compaction and Resume Rules

Before ending a long session or after a meaningful milestone, leave behind:

- what landed
- what changed in architecture or ownership
- what was learned
- what remains
- the most likely next seam

At resume time:

1. Read `plan.md`.
2. Read the most relevant architecture or checkpoint docs.
3. Confirm whether the next step is still correct.
4. Only then continue implementation.

---

## Review Heuristics

When reviewing agent-written code, check for:

- reimplementation of an existing helper or pattern
- mixed ownership between route/store/component layers
- “temporary” fallback logic that quietly becomes permanent
- comments that explain movement instead of code intent
- guessed defaults or imagined product behavior
- documentation drift

Review for real risk, not style theater.

---

## Repo-Specific Biases

- Prefer tightening **ownership boundaries** over adding new abstractions.
- Prefer **prop-driven route ownership** over leaf store subscriptions when practical.
- Prefer **feature-local splits** for dense UI workflows.
- Prefer **shared write/persistence boundaries** in the store when duplication is already visible.
- Prefer **first mitigations** that reduce risk now, then iterate if the seam proves important.

---

## Default Expectation

A strong agent pass in PrismOS should usually leave behind:

- cleaner ownership
- safer continuation context
- updated docs where behavior changed
- less ambiguity for the next feature pass

That is the standard this file is meant to enforce.
