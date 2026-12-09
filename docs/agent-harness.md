# PrismOS Agent Harness

This repo is set up for unattended or semi-attended Codex work. The harness is the feedback loop: concise repo maps, clear ownership rules, executable checks, and reviewable handoff notes.

## Start Here

Read these in order before code edits:

1. `AGENTS.md` for workflow, domain constraints and architecture (`CLAUDE.md` imports it).
2. `GLOSSARY.md` and `docs/reference/architecture-map.md` for terms and code layout.
3. The assigned issue and any acceptance criteria.
4. Nearby docs for the touched area, especially `docs/architecture/`, `docs/reference/`, and `docs/research/index.md` when domain research matters.

## Required Gates

- `npm run harness:workflow` validates the Symphony contract.
- `npm run verify:fast` runs lint, the docs path check, typecheck, and unit tests.
- `npm run verify` adds the production build.
- `npm run test:e2e` runs Playwright.
- `npm run verify:full` runs all local gates.

Use focused tests first while developing, then run the required gates before handoff. UI, route, auth, persistence, health/readiness, navigation, and Playwright-covered flows require `npm run test:e2e`.

## Workpad Standard

For tracker-driven work, keep one persistent comment headed `## Codex Workpad`.

The workpad should include:

- environment stamp: `<host>:<absolute-workdir>@<short-sha>`
- current plan checklist
- acceptance criteria checklist
- validation commands and outcomes
- blockers, if any

Do not post separate progress comments unless the tracker tool cannot edit the workpad.

## PR Handoff

Before moving work to review:

- Push the branch and attach the PR to the issue.
- Confirm `git status --short --branch` is explainable.
- Run the required validation gates and record the outcomes in the workpad.
- Keep generated artifacts, `.env*`, screenshots, and test output out of commits unless explicitly requested.
- Move normal completed work to `Human Review`, not `Done`.

When an issue is explicitly in `Merging`, an agent may land the PR only after human approval is clear in issue or PR state. Re-sync with `origin/main`, rerun required validation, merge, confirm `main`, and then mark the issue `Done`.

## Safety Boundaries

- Never print or commit secrets.
- Use environment variable names only: `LINEAR_API_KEY`, `SYMPHONY_WORKSPACE_ROOT`, deployment tokens, database URLs, and auth secrets stay outside the repo.
- Do not broaden scope silently. File or propose a follow-up issue for out-of-scope improvements.
- Preserve Cooper formula citations and PrismOS domain rules from `AGENTS.md`.
- Keep feature-local behavior local unless multiple live call sites justify a shared abstraction.
