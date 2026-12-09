# Review, 2026-12-09: UI/UX, pre-launch, state machine, performance

> Dated audit (history, not instructions). Four report-only reviews of the production build of `claude/phase7-showcase` in localStorage mode, run in parallel on 2026-12-09. Nothing was fixed during the reviews. Fixes are planned in `docs/ROADMAP.md` and the specs it links.

| Report | Method | Findings | Critical | High | Medium | Low |
|-|-|-|-|-|-|-|
| [UI/UX](ui-ux.md) | Senior-designer audit at 375, 768 and 1440 px, light and dark, axe, keyboard-only flows, zoom, print | 46 | 0 | 4 | 18 | 24 |
| [Pre-launch](pre-launch.md) | 25 behind-the-page checks for a public localStorage demo, plus DB mode by code reading | 25 | 0 | 1 | 3 | 21 |
| [State machine](state-machine.md) | Stage, gate, status, idea and qualification transitions, traced in code and reproduced in the store and the browser | 17 | 0 | 1 | 7 | 9 |
| [Performance](performance.md) | The 5 slowest spots, profiled at 4x CPU throttle, cold and warm loads, ablations | 5 | 0 | 1 | 2 | 2 |
| **Total** | | **93** | **0** | **7** | **30** | **56** |

## The seven high findings

| ID | Finding | Checked how |
|-|-|-|
| SM-01 | A recorded gate decision (go, kill, hold, recycle) changes nothing on the project: a Kill leaves it Active | Code: `GateReviewForm` calls only `addGateReview`, which appends a record |
| UI C1 | Keyboard focus on the sidebar links is invisible in the light theme | Code: `--sidebar-ring` 213 53% 25% on `--sidebar-background` 222 47% 24% |
| UI C2 | Sorting the pipeline table is mouse-only | Reviewer's keyboard run; not re-run |
| UI S1 | Start Fresh deletes the demo with no confirm, and Explore Demo Data cannot bring it back | Code: `handleStartFresh` calls `replaceSharedData` directly |
| UI K1 | The guided tour names dashboard tiles that do not exist and calls the map's x-axis the PRISM score (it is Ps) | Code: `GuidedTour.tsx` step text |
| PERF-1 | Recharts adds about 0.5-0.7 s to every chart route's first load | Reviewer's ablation (charts blocked); not re-run |
| Pre-launch F3 | Research PDFs in git history | Resolved the same day (below) |

Also checked in code: pre-launch F1 (`replaceSharedData` deletes everything before it writes and never restores), F2 (48 logos tracked, served, unreferenced), PERF-2 (`StoreProvider` returns a skeleton until hydrated; `Sidebar` imports `UserMenu` and the auth client statically), PERF-3 (two nested `dynamic()` imports on the Monte Carlo path).

## Resolved since the run

- **F3:** git history was rewritten to remove the 71 research PDFs (233 MiB to 4.4 MiB, final tree unchanged).
- **F15:** commit identities were rewritten to the owner's GitHub no-reply address.
- **F2:** the owner keeps the logos.

## Themes across the four reports

1. **Data safety.** Replace-all actions run with no confirm and no rollback: import (F1, F18), Start Fresh (S1), demo OKRs that survive a clear (S5), corrupt storage read as empty (S4). One replace path with a confirm and a rollback covers all of them.
2. **Gate lifecycle.** Decisions are inert (SM-01). The stage select jumps any number of stages at any status (SM-02, SM-03). Mark Complete is offered at discovery (SM-04). The launch date never reaches the project (SM-05). There are two gate-decision models, and the analytics read the unwritten one (SM-17).
3. **Keyboard and focus.** C1-C6, C8 and C13: invisible focus, mouse-only sorting, focus lost after dialogs and saves, radio roles without arrow keys.
4. **First visit.** Tour copy (K1), empty states that show numbers (S2, S3), the dashboard print (P1), the flagship demo project's gaps (K7), a skeleton until hydration (PERF-2), late charts (PERF-1).
5. **Chart library cost.** PERF-1, PERF-3 and PERF-4 point at Recharts on small charts. AGENTS.md chooses Recharts 3, so replacing small charts with plain SVG is an owner decision.
6. **Deploy configuration.** `NEXT_PUBLIC_AUTH_ENABLED=false` turns auth on (F4), missing HSTS and `X-Powered-By` (F5), auth pages live in the no-auth demo (F7), no robots or share image (F14).

## Owner decisions taken on 2026-12-09

- Confirm before every data-replacing import: yes. Darker destructive token: yes. CSV byte-order mark: yes.
- Stage-to-gate mapping becomes variant-aware; the demo data stays (SM-08).
- DB mode becomes deployable, keeping per-field columns (D1-D7 follow from that).

## Open owner decisions raised here

- PERF-1: replace small Recharts charts with plain SVG, which changes the AGENTS.md chart rule.
- SM-05: should a post-launch review also mark the project completed?
- UI L3 proposals: a project sub-navigation, removing ECV Two-Factor from project financials, one named Ps per project, one brand mark with amber as accent only, one map instead of two.
