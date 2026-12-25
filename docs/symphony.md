# Symphony Workflow For PrismOS

The project's issues are in Kaneo since 2026-12-25 (`AGENTS.md`, Workflow). Symphony reads Linear only, so a run described here finds no new work until someone files it in Linear.

PrismOS has a repository-owned `WORKFLOW.md` for OpenAI Symphony-style orchestration. Symphony polls Linear, creates one isolated workspace per issue, launches `codex app-server`, and gives the worker the issue prompt in that workspace.

## Required Runtime Setup

Set secrets and machine-local paths outside the repo:

```bash
export LINEAR_API_KEY=...
# Optional if you edit WORKFLOW.md to use env-backed workspace roots:
export SYMPHONY_WORKSPACE_ROOT="$HOME/code/prismos-workspaces"
```

Do not commit these values. The default workflow uses `~/code/prismos-workspaces` so a live run does not require `SYMPHONY_WORKSPACE_ROOT`.

Before live dispatch:

```bash
npm run harness:doctor
npm run harness:workflow
```

`harness:doctor` reports whether live-dispatch dependencies are present. It warns, rather than fails, when `LINEAR_API_KEY` is absent or `codex` is not on the PATH, so CI and local non-live checks can still run. When the Chromium this Playwright expects is missing but another build sits beside it, it names that one for `PLAYWRIGHT_CHROMIUM_PATH`.

## Linear Model

Default workflow states:

- Active: `Todo`, `In Progress`, `Rework`, `Merging`
- Terminal: `Done`, `Closed`, `Cancelled`, `Canceled`, `Duplicate`

Expected flow:

1. `Todo` -> agent moves issue to `In Progress`.
2. Agent creates or updates one `## Codex Workpad` comment.
3. Agent implements, validates, opens or updates a PR, links it to the issue, and moves the issue to `Human Review`.
4. Human review happens outside the active worker loop.
5. If a human moves the issue to `Merging`, the agent may run the documented landing flow.
6. After confirmed merge to `main`, the agent moves the issue to `Done`.

Replace `tracker.project_slug: prismos` in `WORKFLOW.md` with the real Linear project slug before live dispatch if Linear uses a different slug.

## Workspace Hooks

`after_create` runs only when Symphony creates a new issue workspace:

- clone `https://github.com/LynyrdGrynyrd/prismos.git`
- install dependencies with `npm ci --legacy-peer-deps`
- install Chromium for Playwright

`before_run` runs before each agent attempt:

- fetch latest `origin/main`
- refresh dependencies
- validate `WORKFLOW.md`
- run `verify:fast` only when the workspace has no tracked changes

`after_run` records workspace status and re-validates the workflow contract.

## Validation Gates

- `npm run verify:fast`: lint, typecheck, unit tests
- `npm run verify`: fast gate plus production build
- `npm run test:e2e`: Playwright suite
- `npm run verify:full`: full local gate

Agents must run issue-specific validation when it is stricter than these defaults.

## Health And Readiness

The app exposes safe, non-secret JSON diagnostics:

- `/api/health`: status, app name, version, safe git SHA, runtime mode, auth-enabled flag, node env, timestamp
- `/api/ready`: same payload with `status: ready`

These endpoints intentionally do not expose env values, database URLs, tokens, sessions, or user data.

## Deployment Notes

Symphony prepares PR-ready work; PrismOS deployment remains through the repo's existing deployment path. Keep production credentials out of Symphony workspaces except as externally provisioned environment variables.
