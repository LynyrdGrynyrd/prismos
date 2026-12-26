# Knots

Where the code fights itself, and what has been done about it. A run maps the knots from the import graph, untangles the worst one at a time on a branch, runs `npm run verify` after each, and rolls back any that fail. The next run starts from the rolled-back knots, then the left-out list below, worst first.

## Lost changes in team mode, checked 2026-12-25

Two rare ways a change can still get lost were found, tested and left alone. Look again only if someone reports one.

### Kept, with the reason

- A save that waits behind another save of the same record is not sent when the page closes (`versionedSaves`, `composition/data/dal-api.ts`). The browser asks first, so it takes the user choosing to leave, or a phone whose browser never asks. Sending it anyway would touch the order of every save in team mode.
- A removed rater can come back (`mergeOwnScores`, `composition/data/api/own-scores.ts`). It takes a director's own score and the removal in one save, within 750 ms, from a copy older than the rater's last score. The server cannot tell that from an old copy that lacks the rater, so it keeps the scores: that is the safer mistake. The rater shows again within half a minute, and removing them again works. Never let the server guess from times, since a wrong guess deletes a colleague's scores.

## Run 3 of 2026-12-13: the fixes held for the owner (branch `claude/fixes-1797184011`, off main 5d97a77)

The owner said to do all of it with the defaults proposed. Each fix has a test that failed without it.

### Fixed

- Load Sample Data counts objectives and scorecards as data to lose. It and the replace-all dialog count reviews and scenarios from storage (`storedPageLoadedCounts`, `composition/data/ui/ReplaceAllDialog.tsx`) instead of reloading the store, so an edit still saving is kept and a failed earlier load cannot hide records; storage that cannot be read makes Load Sample Data ask.
- A passkey the server refuses to delete stays listed, with an error (`platform/auth/ui/PasskeyEnrollDialog.tsx`).
- The storage error banner names objectives and scorecards; a shared key without a name fails the typecheck.
- The post-launch review form's errors use the theme's error color, and the review date has an error line.
- Every page title ends " | PrismOS", and every page but the landing page names itself; sign-in, two-factor, sign-up and security settings had none (`app/__tests__/page-titles.test.ts`).
- NPVI: the methodology calculator called over 40% best-in-class (3M's target, report 08); the dashboard and report 04 use 25-32%. Both band with `npviBand` (`modules/portfolio/model/npvi.ts`) on the percent shown: best-in-class from 25%, average from 20%, under-performing below. The NPVI methodology text says the same, and each band has its own icon.
- Test-only props are gone: `ProjectGridView`'s filters and store fallback (the page filters; its filter tests moved to `PipelinePageContent.test.tsx`), `PortfolioKpiCards`' projects and ideas (`kpis` is required), `Phase2KpiCards`' metrics (its tests mock `calculateRdMetrics`).
- `Checklist` and `ProjectTagsCard` share `radioArrowIndex` (`shared/lib/radio-arrow.ts`). `ScoreButtonGroup` is a toolbar whose arrows move focus only, so it keeps its own keys.
- `toggleTheme` is deleted: next-themes switches the theme.

### Kept, with the reason

- `buildEcvTimeSeries`: the gates spec (G-01, done) names it as code that reads gate reviews. `calculateGateHealth` was removed on 2026-12-15: its ">20% of gate decisions" kill rate competed with the split kill rate (report 31).
- `calculateRiskReturnAgile` and `calculateTechProbability`: cited Cooper formulas that report 12 counts as covered.
- `assertWeightIntegrity` runs in its unit test on every CI run. The weights are constants, so a startup call would add nothing; its doc now says so.
- The store's `theme` field duplicates next-themes but is part of the saved UI settings (stored data): the owner's call.
- The VBS, SPARK and gate review tests take at most 1.5 s on an idle machine. They neared 5 s only when six worktree copies ran at once; skipping user-event's keystroke pause saved about 25% and was not kept.

### Still open

- Knot 3 (below): a session check in the proxy that loads no database driver.

## Run 2 of 2026-12-13: the whole codebase (branch `claude/simplify-1797170780`, on top of run 1)

The owner asked for a simplification pass over every production file. Five workers each took one area, each in its own worktree: prism and strategy; projects, gates and qualification; financials, portfolio, scenarios and ideas; the data layer, API routes and runtime; pages, auth, shared code, methodology and onboarding. Each batch was merged on its own, and `npm run verify` passed after every merge, so nothing was rolled back. The same rules as run 1 held: no behavior, user-visible text, public interface or stored data changed. AGENTS.md won where the pasted brief disagreed: no import extensions, and no repo-wide return types or arrow-to-function rewrites.

### Fixed (the left-out list of run 1)

- 11. The localStorage DAL works directly; its dead members are gone.
- 12. The API DAL builds its requests with shared helpers. Every method's requests and results were compared before and after.
- 13. One role schema in `platform/auth/auth-user.ts`; the rest derive from it.
- 14. One DB-mode check (`platform/runtime/env-check.ts`) that loads no libsql; `isDbModeEnabled` and the unused DAL flags are gone.
- 15. The project save queue takes the id from the project; `flushQueuedPrismProjectWrites` is the real flush.
- 16. `monteCarloAtGate()` holds the G-09 rule for the Monte Carlo tab and the optimizer.
- 17. The prompt context's unreachable branch is gone; all 95 demo prompts are byte-identical.
- 19. VBS and SPARK forwarders only tests used, and the dead R&D metrics state, are deleted.
- 20. The dead newness-grid lookup and the portfolio-on-a-page filter are gone; the matrix uses the model's grid.
- 21. One shell for the public auth pages; `/auth/mfa-setup` has one `<main>`.
- 22. `extractSecret` loses its try/catch.
- 23. `formatSigned`, `formatCurrencyCompact`, `formatCurrency` and `formatPercent` replace their local copies; the output is byte-identical.

Also: one confirm dialog for Discontinue and Mark Complete; one `daysBetween`; value realization uses `calculateRevenueVariance`; one `EcvResult` for the two ECV calculators; z.ZodType in place of three duck-typed schemas; the charter download leaves the projects model; nested ternaries flattened; `bulkCreate`, `calculatePortfolioBudgetHealth`, `stageColor`, `priorityColor`, `parseFormattedNumber`, evaluation actions and other code nothing called are deleted with their tests.

### Kept on purpose

- 18. The criterion accordion: the two copies render different markup.
- 22. The MFA dialog's "No backup codes were returned" branch: harmless, and removing it would leave an empty box.
- The methodology ECV calculator's own Pt, the five calculators' clipboard code, PasskeyEnrollDialog's date format and PrismIdeaCard's dates: switching them changes what users see.
- `vbsDisagreements` and `sparkDisagreements`: a demo test uses them.
- The repeated permission, `routeDal()` and 503 preamble in the 16 DAL routes, and the debounced autosave in two PRISM cards: a shared piece would need more than it saves.

### Your call

- Test-only code that a spec or report names: `buildEcvTimeSeries` (`docs/specs/gates.md`), `calculateRiskReturnAgile` and `calculateTechProbability` (report 12), and `assertWeightIntegrity`, whose doc says to call it at startup.
- `NPVI_BENCHMARK_LOW/HIGH` wait on the NPVI band decision.
- The dead `toggleTheme` store action: a U-39 test uses it to trigger a save.
- Under heavy load, the VBS and SPARK scorecard tests and two GateReviewForm tests come close to Vitest's 5-second limit.

### Left for the next run

- KPI cards and ProjectGridView take props production never passes, and only tests use them.
- Checklist and ProjectTagsCard repeat the arrow-key logic of ScoreButtonGroup.
- The post-launch review form's error lines stay inline (their color is your call).

## Run of 2026-12-13 (branch `claude/untangle-1797166085`, off main 005d34a)

24 knots found; the 10 worst tried: 9 untangled, 1 rolled back. Behavior is unchanged: no public interface (API routes, page URLs, the export format, localStorage keys, the database schema, environment variables) and no stored data was touched.

### Fixed

1. Monte Carlo kept its own copy of the gate ECV formulas. It now calls `calculateEcvForGate` (`modules/financials/model/monte-carlo.ts`); tests pin every gate's samples to it and Gate 3 to the Robo-Picker $1,112,500.
2. One rater's 7-of-7, total and Ps were worked out in 5 places. `scoredCriteria` and `raterResult` (`modules/prism/model/prism-calculator.ts`) do it once.
4. Replace-all snapshots were built by hand in 4 places. `demoSnapshot`, `emptySnapshot`, `csvSnapshot` and `jsonSnapshot` live in `composition/data/replace-all-snapshot.ts`.
5. localStorage key strings were typed in 4 places. `STORAGE_KEYS` (`platform/storage/client-storage.ts`) names each once.
6. 16 DAL routes repeated `getDal()`, and `requireAuth` only forwarded. `routeDal()` (`app/api/dal/_route-dal.ts`) builds the server DAL; reads ask `requirePermission(req, 'view:all')`.
7. The clipboard helper, a DOM side effect, sat in a PRISM model. It is `shared/lib/clipboard.ts`, used by its 4 callers, the MFA dialog and the Team tab.
8. Pt and Ps were derived again in the UI. `derivedSuccess` (`modules/financials/model/financial-calculator.ts`) gives both.
9. The AI run's length caps were retyped in the UI. `AI_RUN_PASTE_MAX`, `AI_MODEL_NAME_MAX` and `PROMPT_RECORD_MAX` sit beside the schema in `modules/projects/model/prism-evaluation.ts`.
10. Dead code: the ECV formula text file, three cash-flow store actions, `TRL_LABELS` and `usePortfolioBudgetHealth`. No production code called them.

### Rolled back

3. The proxy checks the session over HTTP against its own server (`platform/auth/auth-session-middleware.ts`). Calling `getAuthenticatedUser` directly passed `npm run verify` and the DB-mode e2e, but the Netlify deploy failed: Netlify bundles `proxy.ts` as an edge function, and `@netlify/plugin-nextjs` stops the build on any native addon in its traced files ("Usage of unsupported C++ Addon(s) found in Node.js Middleware"), here libsql's. Rolled back after the merge review; `proxy.ts` says why. The next try needs a session check that loads no database driver, or a host that runs the proxy on Node.

Every other knot passed `npm run verify` on the first run. Knot 6 also passed the DB-mode e2e; 4, 5 and 7 the e2e specs for their flows.

### Left in place inside fixed knots

- The methodology ECV calculator keeps its own Pt: it shows Pt before Pc is entered (knot 8).
- The 5 methodology calculators keep their own clipboard code: switching them would change what a failed copy shows (knot 7).
- `calculatePortfolioBudgetHealth` is now called only by its test (knot 10).

### Left out, for the next run (worst first)

11. The localStorage DAL: an async layer that only forwards to a sync one, with dead members (`bulkCreate`, `writeRaw`, settings upsert).
12. The API DAL: three shapes of `get`, and create, update and delete written out per record type.
13. The role union and its narrowing are copied in `platform/auth/permissions.ts`, `auth-user.ts` and `invites.ts`.
14. The DB-mode check is copied in 4 places; `isDbModeEnabled` only forwards to `isAuthEnabled`.
15. The project save path: `persistPrismProjectUpdate` and `flushQueuedPrismProjectWrites` only forward.
16. The Monte Carlo "counts only at its gate" rule is spelled out in two callers.
17. The prompt context's `forAiScoring: false` branch cannot be reached.
18. The criterion accordion was copied into the AI run modal and has diverged.
19. VBS and SPARK functions that only forward; dead R&D metrics state in the portfolio slice.
20. A dead newness-grid lookup and a dead filter in the portfolio-on-a-page view.
21. Auth page shells are copied, and `/auth/mfa-setup` nests a second `<main>`.
22. The MFA dialog's catch and no-codes message can no longer fire.
23. Formatters redone inline (`fmtUSD`, `SIGNED`, `pct`) beside `shared/lib/format-utils.ts`.

### Your call: these change behavior

- The NPVI bands disagree: the calculator says best-in-class is over 40%, the dashboard 25-32%.
- Load Sample Data replaces a portfolio that holds only objectives or scorecards without asking, and reloads the review and scenario slices without the export's guard against overwriting an edit in progress.
- The storage error banner has no label for objectives or scorecards, so it names their raw keys.
- The post-launch review form's errors are hard-coded red, without a dark variant, and its review date has no error line.
- Two page titles use "—" where the rest use " | PrismOS".
- Deleting a passkey reports success even when the server refuses it.
