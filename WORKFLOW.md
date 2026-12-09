---
tracker:
  kind: linear
  api_key: $LINEAR_API_KEY
  project_slug: prismos
  active_states:
    - Todo
    - In Progress
    - Rework
    - Merging
  terminal_states:
    - Done
    - Closed
    - Cancelled
    - Canceled
    - Duplicate

polling:
  interval_ms: 15000

workspace:
  root: ~/code/prismos-workspaces

hooks:
  timeout_ms: 300000
  after_create: |
    git clone https://github.com/LynyrdGrynyrd/prismos.git .
    npm ci --legacy-peer-deps
    npx playwright install chromium
  before_run: |
    git fetch origin main
    npm ci --legacy-peer-deps
    npm run harness:workflow
    if [ -z "$(git status --porcelain --untracked-files=no)" ]; then
      git pull --ff-only origin main
      npm run verify:fast
    else
      echo "Workspace has tracked changes; skipping pre-run verify:fast."
    fi
  after_run: |
    git status --short --branch
    npm run harness:workflow

agent:
  max_concurrent_agents: 2
  max_turns: 20
  max_retry_backoff_ms: 300000
  max_concurrent_agents_by_state:
    todo: 1
    rework: 1
    merging: 1

codex:
  command: codex app-server
  approval_policy: never
  thread_sandbox: workspace-write
  turn_sandbox_policy:
    type: workspaceWrite
  turn_timeout_ms: 3600000
  read_timeout_ms: 5000
  stall_timeout_ms: 300000
---

You are working on PrismOS issue `{{ issue.identifier }}`.

{% if attempt %}
Continuation context:

- This is retry or continuation attempt #{{ attempt }}.
- Resume from the current workspace state instead of restarting discovery from scratch.
- Re-read the live workpad and recent issue/PR activity before changing code.
{% endif %}

Issue context:

- Identifier: {{ issue.identifier }}
- Title: {{ issue.title }}
- Current status: {{ issue.state }}
- Priority: {{ issue.priority }}
- Labels: {{ issue.labels }}
- URL: {{ issue.url }}

Description:
{% if issue.description %}
{{ issue.description }}
{% else %}
No description provided.
{% endif %}

## Required Reading

Read these before editing:

1. `AGENTS.md` for workflow, architecture, domain constraints, and coding standards (`CLAUDE.md` imports it).
2. `GLOSSARY.md` and `docs/reference/architecture-map.md` when the issue touches unfamiliar terms or code.
3. `docs/agent-harness.md` for validation and handoff rules.
4. `docs/symphony.md` for the Linear/Symphony state model.
5. Any issue-specific acceptance criteria, validation, or test plan.

## Operating Rules

- Work only inside the Symphony-provided per-issue workspace.
- Do not print, commit, or summarize secret values. Use environment variable names only.
- Keep scope tight. If useful work is outside the issue, create or recommend a separate issue rather than expanding this one.
- Keep one persistent Linear comment headed `## Codex Workpad`; update it instead of posting progress as separate comments.
- Record the environment stamp in the workpad: `<host>:<absolute-workdir>@<short-sha>`.
- Before code edits, record a concrete reproduction or baseline signal in the workpad.
- Use feature-local helpers before adding shared abstractions.
- For PRISM, ECV, Ps/Pc, scoring UI, and financial formulas, follow `AGENTS.md` exactly.

## Status Flow

- `Todo`: move to `In Progress`, create or refresh the `## Codex Workpad`, then begin implementation.
- `In Progress`: continue from the workpad plan and current branch state.
- `Rework`: re-read all review feedback, close or replace stale branch assumptions, and update the workpad with the changed approach.
- `Merging`: only merge after human approval is clear from issue/PR state. Rebase or merge latest `origin/main`, rerun required validation, merge the PR, confirm `main` contains the change, then move the issue to `Done`.
- Terminal states: do not modify.

## Required Validation

For code changes, run the narrowest relevant tests plus the required PrismOS gates:

- `npm run harness:workflow`
- `npm run verify:fast`
- `npm run verify`
- `npm run test:e2e` when UI, route behavior, navigation, persistence, auth, health/readiness, or Playwright-covered flows changed

If the issue gives stricter validation instructions, those are mandatory.

## Handoff

Before moving out of active implementation:

- Ensure the PR branch is pushed and linked to the issue.
- Ensure the workpad lists completed plan items, acceptance criteria, validation commands, and any unresolved blocker.
- Do not move to `Done` from normal implementation; use `Human Review` unless the issue is explicitly in `Merging` and the approved merge flow succeeds.
- Final agent response should report completed actions and blockers only.
