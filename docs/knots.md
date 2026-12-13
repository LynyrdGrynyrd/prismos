# Knots

Where the code fights itself, and what has been done about it. A run maps the knots from the import graph, untangles the worst one at a time on a branch, runs `npm run verify` after each, and rolls back any that fail. The next run starts from the rolled-back knots, then the left-out list below, worst first.

## Run of 2026-12-13 (branch `claude/untangle-1797166085`, off main 005d34a)

24 knots found; the 10 worst untangled. Behavior is unchanged: no public interface (API routes, page URLs, the export format, localStorage keys, the database schema, environment variables) and no stored data was touched.

### Fixed

1. Monte Carlo kept its own copy of the gate ECV formulas. It now calls `calculateEcvForGate` (`modules/financials/model/monte-carlo.ts`); tests pin every gate's samples to it and Gate 3 to the Robo-Picker $1,112,500.
2. One rater's 7-of-7, total and Ps were worked out in 5 places. `scoredCriteria` and `raterResult` (`modules/prism/model/prism-calculator.ts`) do it once.
3. The proxy checked the session over HTTP against its own server. Next 16 runs `proxy.ts` on Node, so it calls `getAuthenticatedUser` (`platform/auth/auth-session.ts`) on demand; the middleware copy is gone.
4. Replace-all snapshots were built by hand in 4 places. `demoSnapshot`, `emptySnapshot`, `csvSnapshot` and `jsonSnapshot` live in `composition/data/replace-all-snapshot.ts`.
5. localStorage key strings were typed in 4 places. `STORAGE_KEYS` (`platform/storage/client-storage.ts`) names each once.
6. 16 DAL routes repeated `getDal()`, and `requireAuth` only forwarded. `routeDal()` (`app/api/dal/_route-dal.ts`) builds the server DAL; reads ask `requirePermission(req, 'view:all')`.
7. The clipboard helper, a DOM side effect, sat in a PRISM model. It is `shared/lib/clipboard.ts`, used by its 4 callers, the MFA dialog and the Team tab.
8. Pt and Ps were derived again in the UI. `derivedSuccess` (`modules/financials/model/financial-calculator.ts`) gives both.
9. The AI run's length caps were retyped in the UI. `AI_RUN_PASTE_MAX`, `AI_MODEL_NAME_MAX` and `PROMPT_RECORD_MAX` sit beside the schema in `modules/projects/model/prism-evaluation.ts`.
10. Dead code: the ECV formula text file, three cash-flow store actions, `TRL_LABELS` and `usePortfolioBudgetHealth`. No production code called them.

### Rolled back

None: every knot passed `npm run verify` on the first run. Knots 3 and 6 also passed the DB-mode e2e; 4, 5 and 7 the e2e specs for their flows.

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
