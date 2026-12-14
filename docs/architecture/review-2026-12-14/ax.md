# Agent experience, 2026-12-14

> Dated audit (history, not instructions). This pass asked whether an agent can work in PrismOS from AGENTS.md alone. It drew on two sources: a fresh clone in a new directory (`npm ci`, `npm run harness:doctor`, `npm run verify:fast`), and the review session itself, where reviewer and worker agents ran in parallel from worktrees.

| ID | Finding | Fixed in |
|-|-|-|
| AX-01 | `npm run test:e2e` could not launch in a container whose Chromium did not match Playwright ("Executable doesn't exist ... headless_shell") | #59: `PLAYWRIGHT_CHROMIUM_PATH` points the config at an installed Chromium |
| AX-02 | `harness:doctor` called the browser "available" from Playwright's install plan when no browser was on disk | #59: it checks the executable |
| AX-03 | DB-mode e2e had no local command: CI ran four inline steps | #59: `npm run test:e2e:db` (`scripts/e2e-db.sh`), which CI's db-e2e job also calls |
| AX-04 | AGENTS.md did not say that a merge to main deploys production, that the proxy must not load Better Auth or the database, or that the Radix primitives move together | #59 |
| AX-05 | An agent worktree under `.claude/worktrees` holds a copy of the repo, so typecheck and Vitest in the main checkout checked every copy: slow, and red on a worker's half-done edits | #60 |
| AX-06 | On a fresh clone, `harness:doctor` failed three checks and named no fix: two for the optional `codex` CLI, one for Chromium | #66 (below) |

AX-06 in detail:
- A missing `codex` is now a warning, and its schema is checked only when it is installed.
- A missing Playwright Chromium now names the build that is on disk, for example `set PLAYWRIGHT_CHROMIUM_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`.
- Before: 3 failures. After: 1, with that line. With the path set, exit 0.

## Fresh clone

| Step | Result |
|-|-|
| `git clone`, `npm ci` | exit 0, 24 s |
| `npm run harness:doctor` | exit 1 before #66, with 3 failures; now 1 failure with its fix, and exit 0 with `PLAYWRIGHT_CHROMIUM_PATH` set |
| `npm run verify:fast` | exit 0, 186 s, 2,864 tests at the time |

## Lessons from running agents in parallel

- **Branches meet only at integration.** Two breaks appeared only after a branch was rebased onto a sibling's merge:
  - a component newly calling `useRouter` in tests that had no router mock;
  - a key-inventory floor set before a key was removed.
  
  Rebase onto main and run `npm run verify:fast` after each merge, before opening the next PR.
- **Read the test runner's own exit code.** `npx vitest run … | grep … && git commit` takes grep's exit code, so it committed red tests twice; both were amended before push. Write the log to a file, then check `$?`.
- **Reset a test's role in `onTestFinished`.** Setting `viewerRole` back to null inside the test re-renders the component as a director before the assertions run.
- **Watch the sign-in rate limit.** Signing more users in during the DB e2e trips Better Auth's rate limit. Reuse a saved `storageState`, as the evaluator tests do.
- **Prove an e2e red with the full suite.** The DB-mode specs run in order, and each depends on the one before. A filtered run (`-g`) fails at the first missing step, not at the check under test.
