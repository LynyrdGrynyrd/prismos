# Platform: module move, typed schemas, data safety, deploy and DB mode

This spec covers everything outside the feature modules: `platform/` (auth, runtime and env checks, browser storage), `composition/` (store, DAL, data import and export, demo seeding, providers, shell), `shared/` (tokens, shadcn ui, generic helpers), `db/` and `drizzle/`, and the build and deploy setup (Next config, proxy, CI, Docker). It opens with the module move (X-01), which every spec waits for. Then come the tier-1 items for the public localStorage demo: types from schemas, data safety, deploy config, startup cost and the destructive token. X-03 sets the DAL and column pattern that the gates and strategy specs build on. It ends with DB mode made deployable (catch-up columns, auth flows, invites, hardening, Docker). Evidence cites current paths (file:line). Every "where it lives" uses the ADR 0001 target layout.

Sources: "Cooper C1-C18" are the feature candidates and N1-N36 the source inventory of the 2026-12-09 Cooper research, which P-12 commits as `docs/research/30-cooper-ai-era-2024-2026.md`. "UI" ids (C1, S3, K7, D2, ...), SM-, PERF- and F ids are findings in the 2026-12-09 review, in git history (`git show 80889d4:docs/architecture/review-2026-12-09/README.md`). Item ids: G- gates, P- PRISM and AI, S- strategy, X- platform, U- UX and showcase. "PLAN" ids (7A, 7C.4, Open issues, ...) name sections of the maintainer's working plan, which is not in the repo; each item restates what it needs. File paths and line numbers are as of commit 582e2ec, before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` gives each file's new path.

## Items

### X-01. Module move (ADR 0001)
- Tier: 0
- Source: ADR 0001 (adr-0001-modular-monolith.md:70-91, rules :50-60); owner decision 2026-12-09 (layout); PERF-2 (ADR fix 1).
- Today: flat layout. The map (adr-0001-module-map.tsv) has 314 rows, all tracked. Checking it against the ADR rules found gaps that the twelve fixes (:74-83) miss:
  - Fixed in the map on 2026-12-09, after this spec was drafted: four collisions (`lib/X.ts` and `types/X.ts` mapped to one file for fuzzy-payoff, monte-carlo, newness-matrix and rd-metrics; each types file now maps to `<name>-schema.ts`), and 8 tests mapped by folder away from their sources (each now sits beside its source).
  - `components/dashboard/PrismDashboard.tsx:10` imports DemoDataBanner, a module ui → composition edge.
  - Model order: `types/prism-project.ts:13-16` imports the PrismEvaluationModel and GateDecisionModel schemas (projects → prism, gates); `types/prism-evaluation.ts:9-10` imports PsModelTypeSchema (prism → portfolio); `lib/prism-calculator.ts:21` and `data/constants.ts:18` import PsModelConfig (`types/prism-portfolio.ts:50-75`); `lib/financial-calculator.ts:17` imports ProjectFinancials from prism-project, the root cause of the ADR's monte-carlo row.
  - shared → module: `lib/format-utils.ts:1`, for END_MARKET_LABELS (:117) and SUSTAINABILITY_LABELS (:128).
  - state → state and state → composition (rule :57 forbids both): 6 slices import `store/prism-project-write.ts` (which imports the DAL type, :7); 7 state files import `store/dal-provider.ts`.
  - platform → db: `lib/auth.ts:7-8`, `lib/runtime-health.ts:1-2` (also `@/package.json`). db/seed.ts imports dal-server and demo-portfolio. The ADR has no rule for db/.
  - Tests: 52 edges break rules, mostly through `components/prism/__tests__/fixtures/canvas-fixtures.ts` (21 test files across modules) and `lib/__tests__/fixtures/phase2-projects.ts`; `lib/__tests__/dal-contract.test.ts` imports app/api routes.
  - Path strings outside imports: the package.json `lint` script (:12); components.json aliases (@/components, @/lib/utils, @/components/ui, @/lib, @/hooks); start.js:10,14,18; eslint.config.mjs :7 (message names data/constants.ts), :36-49 (lib purity), :50-59 (slice localStorage); eslint.config.test.ts virtual paths (lib/example.ts, store/example-slice.ts, components/example.tsx); chart-colors.test.ts:10,23 (scans `components`, `app`); CitationLink.drift.test.ts:21-27 (reads `lib/*.ts`); 57 comment mentions.
  - scripts/check-doc-paths.mjs:35,51 takes its roots from disk, so after the move a doc naming `lib/x.ts` passes silently. Current docs with old paths: AGENTS.md 15, GLOSSARY.md 10, architecture-map 36, prism-formulas 5, self-hosting 3, dependency-audit 2, two wiki pages 2 each.
  - Checked, no change: vitest.config.ts (alias, setupFiles :10), tsconfig.json, next.config.ts, drizzle.config.ts (db/ stays, ADR :32), ci.yml (npm scripts only), e2e/ (imports only `./demo-data`), the other scripts/, WORKFLOW.md, agent-harness.md, symphony.md, globals.css (no `@source`).
- Change (worker plan; one branch, no feature work meanwhile):
  0. Baseline on main, pasted into the PR: vitest count; `npx playwright test --list | tail -1`; the ADR screenshot sweep; sha256 of `.next/static/css/*.css`; First Load JS per route; `git log --follow --oneline -- <path> | wc -l` per map row.
  1. Docs commit: correct the map and amend the ADR.
     - (a) and (b), the collisions and the 8 tests, are done. (c) `app/(app)/dashboard/page.tsx` renders DemoDataBanner above PrismDashboard.
     - (d) Model order (Q1 default):
       - `types/prism-evaluation.ts` → `modules/projects/model/prism-evaluation.ts`, taking PsModelTypeSchema (prism-portfolio.ts:50-51) with it.
       - `types/gate.ts` → `modules/projects/model/gate-decision.ts`. Its only importers are prism-project.ts and schema-validation.test.ts; G-01 deletes it later.
       - ProjectFinancialsSchema and its interface (prism-project.ts:233, :367) → `modules/financials/model/project-financials.ts`.
       - PsModelConfig (prism-portfolio.ts:52-75) and psModelLabel (settings-constants.ts:13-17) → `modules/prism/model/ps-model.ts`.
       - The two label maps → `modules/projects/model/project-labels.ts`.
     - (e) `git mv data/constants.ts modules/prism/model/ps-model.ts`, so history follows DEFAULT_PS_MODEL (:61) and DEBATE_ZONE_THRESHOLD (:99).
       - The PRISM_CRITERIA re-export (:8-16) goes.
       - Per the SPLIT row, TRL_LABELS → projects/model/trl.ts, GATE_ECV_FORMULA_DESCRIPTIONS → financials/model/ecv-formula-text.ts and NPVI_BENCHMARK_* → portfolio/model/npvi.ts. (TRL_LABELS and the ecv-formula-text file were deleted on 2026-12-13: nothing called them.)
     - (f) Fixtures → `composition/testing/fixtures/`. dal-contract.test → `app/api/dal/__tests__/`.
     - (g) Rule amendments, written into the ADR:
       - state may import the `state/index.ts` of earlier modules.
       - `getDAL`/`tryGetDAL` (composition/store/dal-provider) and `import type` from composition/data/dal become a sanctioned upward import.
       - platform may import db/. db/ may import shared/, platform/ and module models; db/seed.ts is an entry point, like app/.
       - Tests may import their layer's set plus any module index, composition/** and the fixtures.
       - Cycles count value imports only. store/index ↔ slices is type-only. Cross-module ui → ui is allowed, so no module-level cycle check across layers.
  2. Commit 1 `refactor: move files per ADR 0001`: only `git mv`, one per row of the corrected TSV. A split file moves to the target that keeps its largest part. The tree does not build here; the merge message says so for bisect.
  3. Commit 2 `refactor: rewrite imports per ADR 0001`: `scripts/rewrite-imports.mjs` (deleted in the last commit; uses the installed `typescript` API).
     - Inputs: the TSV plus a symbol table `{symbol, from, to}` for 1(d)-1(e).
     - It parses every .ts, .tsx, .mts and .mjs file in app, modules, composition, platform, shared, db, e2e, scripts and the root configs.
     - It rewrites every specifier: static and `export … from`, `import()`, `typeof import()`, `require`, and `vi.mock`, `doMock`, `importActual`, `importMock` and `unmock`. It resolves each against the importer's old path, then maps it to the new one.
     - Output rules:
       - Same folder → `./x`, else `@/…`.
       - A cross-module model/ or state/ import goes through that module's `index.ts`, and the script adds the export there (193 such imports today).
       - `vi.mock` keeps file paths, since mocking an index mocks the whole module.
     - It exits non-zero on an unresolved specifier. A second run is a no-op.
     - It also rewrites the path strings listed in Today. chart-colors.test then scans app, modules, composition and shared; the drift test reads `modules/*/model/**/*.ts`.
  4. Commit 3 `refactor: ADR 0001 fixes`: the ADR's 8 rows (12 edges) plus 1(c)-1(e). Monte Carlo and financial-calculator take `ProjectFinancials`. Seeding moves to composition; X-12 makes it lazy.
  5. Commit 4 `build: enforce module rules`.
     - eslint.config.mjs generates one block per module and layer from one module list (ADR :37-46). Each block uses `@typescript-eslint/no-restricted-imports` with regex `patterns` that ban: deep imports into another module; later models; `composition/**` from modules; `../` outside `__tests__`.
     - `allowTypeImports` applies only to the root store type. Each block repeats the base banned-packages list, because a later block replaces the rule.
     - The purity and localStorage blocks move to `modules/*/model/**` and `modules/*/state/**`.
     - `scripts/check-module-graph.mjs` (typescript AST) fails on a later-model import, on any rule edge (cross-checking lint), and on a file-level value cycle. It runs as `npm run lint:graph` in `verify:fast`.
  6. Commit 5 `docs: architecture for ADR 0001`.
     - Rewrite AGENTS.md, architecture-map.md, GLOSSARY.md, prism-formulas.md, self-hosting.md, dependency-audit.md and the two wiki pages.
     - check-doc-paths.mjs gains a REMOVED set (lib, store, types, components, hooks, data) that always counts as a path root in CURRENT_DOCS (:16-28).
  7. Merge with a merge commit, never a squash, which would fold renames into edits and lose the splits. No file has 30% or more import lines, so rename detection holds through commit 2. Then add `.git-blame-ignore-revs` with commit 2 and document `git config blame.ignoreRevsFile .git-blame-ignore-revs` in AGENTS.md.
- Data: none; records, localStorage keys and the export format are unchanged.
- UI: none.
- Checks:
  - The ADR's five proofs (:87-91).
  - Same vitest count; identical CSS sha256; First Load JS within ±2%.
  - `git grep -nE "@/(lib|store|types|components|hooks|data)/" -- ':!docs/plans' ':!docs/architecture'` → 0.
  - Every row's `--follow` count is above the baseline.
  - Red first: one eslint.config.test.ts case per rule (deep model import, financials → projects, ui → composition, slice → localStorage); a check-module-graph test on a fixture with a later-model edge and a value cycle; a check-doc-paths test on a doc naming `lib/x.ts`.
- Depends on: none. Every X-, G-, P-, S- and U- item follows it.
- Effort: L

### X-02. Types derived from Zod schemas; exactOptionalPropertyTypes on
- Tier: 0. Owner order 2026-12-09: the module move, then types from schemas, then features. The argument as written:
  - For: the tier-1 items in G- (Conditional Go conditions), P- ("n of 7 scored") and S- (objectives) add stored fields. With hand-written interfaces each field is two edits that drift, and that drift is what blocks the flag today.
  - Converting each module right after X-01, before features touch it, costs one pass. Later costs a second pass over the new fields.
  - Against: a visitor sees none of it. It can drop to tier 2 only if field-adding items then wait for it, module by module.
- Source: owner decision 2026-12-09 ("Do it"); Decisions log 5.5 ("56 of its 69 errors are one mismatch": `.optional()` gives `?: T | undefined` against the interfaces' `?: T`); ADR :97.
- Today:
  - 26 hand-written `export interface` sit beside their schemas in types/ (ecv 2, gate 3, idea 1, newness 1, prism-criteria 2, prism-evaluation 6, prism-portfolio 5, prism-project 6). Nothing checks that they match.
  - `tsc --noEmit --incremental false --exactOptionalPropertyTypes` gives 107 errors (59 source, 48 tests): ProjectDetailView 21, cascading from react-hook-form defaultValues (:274, :300); dal-client 6; import-export 3; dal-server 3 (rowTo* write `?? undefined`); props of ThemeProvider (nonce), ui/sonner and ui/dropdown-menu.
  - The DAL `update` takes `Partial<T>` (lib/dal.ts:18-49), but callers pass whole records: gate-review-slice:89, post-launch-review-slice:122, prism-project-slice:187, prism-project-write:146, scenario-slice:99.
- Change, one commit per module in model order (composition and platform last):
  - Each interface becomes `type X = z.output<typeof XSchema>`, plus `XInput` where the input type differs.
  - Stored-record schemas use `.exactOptional()` (Zod 4.6.7). Writes use conditional spreads; a cleared field uses `delete` in the Immer producer or a rest destructure; rowTo* omit null columns.
  - DAL `update(id, record: T)`. Forms get a form-values schema and one converter to the record. Third-party props are passed only when defined.
  - The last commit turns on the flag in tsconfig.json. Stored JSON never holds an explicit `undefined`, so parsing stored data is unchanged.
- Data: no stored-format change. Schemas become the only source of record types.
- UI: none.
- Checks:
  - A vitest AST test fails when a file exports both `interface X` and `XSchema` (red: 26).
  - `PrismProjectSchema.safeParse({ ...valid, sponsor: undefined })` fails (red: `.optional()` accepts it).
  - The flagged tsc run goes from 107 errors to 0.
- Depends on: X-01. Field-adding G-, P- and S- items follow their module's conversion.
- Effort: L

### X-03. DAL entity recipe, DB codec and a column ratchet
- Tier: 0 (G-01, S-04 and S-09 add stored fields and entities on top of it).
- Source: owner decision 2026-12-09 (per-field columns, one migration per new field); pre-launch D3 (invalid rows dropped); S-09 (client cascade gap, flagged for X-); G-07.
- Today:
  - Each entity is wired by hand in four places:
    - the `DataAccessLayer` interface (lib/dal.ts:18-49);
    - the localStorage DAL (lib/dal-client.ts);
    - the Drizzle DAL, whose rowTo*, create and update lists are hand-written (lib/dal-server.ts:56-84, :193-251);
    - the fetch DAL (lib/dal-api.ts) and the routes, e.g. app/api/dal/gate-reviews/route.ts:12-30, guarded by `requireAuth` and `requirePermission` (app/api/dal/_helpers.ts:5-16).
  - One contract suite runs on the localStorage, Drizzle and API adapters (dal-contract.test.ts:340-360, :373).
  - Nothing fails when a schema field has no column, so 39 existing fields are dropped in DB mode (X-04). `rowToProject` hard-codes `sponsor: ''` (lib/dal-server.ts:69), and list() drops rows that fail parse without a log (:181).
  - The client `projects.delete` removes only the project (dal-client.ts:400-401). The DB cascades gate reviews (db/schema.ts:154), scenario links (:181-184) and post-launch reviews (:195).
- Change:
  - Codec: one field map per entity in `composition/data/db-codec/<entity>.ts`, from schema key to column and encoding (JSON text for arrays and objects, 0/1 for booleans, ISO text for dates). rowTo*, create and update use only the map.
  - Ratchet: a parity test compares every key of each entity's Zod shape with its codec.
    - A key without a column is allowed only in a frozen list: today's 39, which X-04 empties. The list may shrink, never grow.
    - A new field therefore ships in one PR with its column, its own migration (`npx drizzle-kit generate --name add_<table>_<field>`, nullable, so no table rebuild) and its codec entry.
  - New-entity recipe, written into architecture-map.md and used by S-04 (objectives, key results) and S-09 (scorecards):
    - a Zod schema in the owning module's model, and its localStorage key in `PRISMOS_KEYS` (X-08);
    - `DataAccessLayer` methods (`list`, `listByProject` when it has a projectId, `get`, `create`, `update`, `delete`) in all three adapters;
    - `app/api/dal/<entity>/route.ts` and `[id]/route.ts` with `parseBody` (X-06) and a permission check;
    - one migration per table;
    - a contract case;
    - entries in the replace-all snapshot (X-08) and in the export envelope (X-09).
  - Client cascade: the localStorage `projects.delete` also deletes what the DB cascades: gate reviews, post-launch reviews, scenario links, and scorecards once S-09 adds them. G-07 keeps the store side (state, idea links).
  - list() logs each dropped row server-side with entity, id and Zod issue paths, never values.
- Data:
  - Column owners for new fields, each under this recipe:
    - G-01: the gateReviews snapshot columns and the `gateDecisions` copy;
    - G-06: `reviewType`; G-11: `gateReviewRequestedAt`; G-12: `supplyCheck`; G-13: `ecoCheck` and `lcaStatus`;
    - S-04: the objectives and keyResults tables; S-07: `keyResultIds`; S-09: the scorecard tables.
  - Existing fields, `killedAt`, `completedAt` and `okrIds` among them, are X-04's.
- UI: none.
- Checks:
  - The parity test fails on a scratch field added to PrismProjectSchema with no column (red today: nothing catches it).
  - A test lists the `DataAccessLayer` keys and fails on any entity without a contract case.
  - In every adapter, deleting a project leaves no gate review, post-launch review or scenario link with its id (red for localStorage).
- Depends on: X-01, X-02.
- Effort: M

### X-04. DB mode: columns for the 39 existing fields
- Tier: 3 (`killedAt`, `completedAt` and `okrIds` first: G-05 and S-04 read them).
- Source: owner decision 2026-12-09 (per-field columns, one migration per field); PLAN 7C fields.
- Today:
  - `db/schema.ts:100-126`: projects has 19 columns; teamMembers is stored as `team`.
  - 23 PrismProject fields (prism-project.ts:470-560) have no column: sponsor, lead, stakeholders, vocEvidenceNotes, technologyNewness, marketNewness, archivedAt, killedAt, completedAt, stageChangedAt, nextGateDate, targetLaunchDate, actualLaunchDate, projectedGateDates, hitRateMet, postLaunchReviewComplete, charter, customerQualifications, mrl, scaleUpStage, endMarkets, sustainability, okrIds.
  - create (lib/dal-server.ts:193-217) and update (the hand list from :233) drop them, so in DB mode a kill, a launch or a qualification log is lost on reload.
  - Also missing: ideas lack score, declineReason, prismEvaluationId, reviewNotes, reviewedAt, reviewedBy, createdAt and updatedAt (rowToIdea sets createdAt to now, :98); gateReviews lack minutesSummary and updatedAt; postLaunchReviews lack retrospectiveNotes, teamDeliveredAsPromised, gateApprovedEcv, gateApprovedAt and updatedAt (renamed mappings :146-166); scenarios lack updatedAt.
- Change:
  - 39 nullable columns (projects 23, ideas 8, gateReviews 2, postLaunchReviews 5, scenarios 1; 38 if G-05 has already removed `archivedAt`). Each gets its own migration and codec entry, and leaves X-03's frozen list.
  - SQLite cannot default an added column to CURRENT_TIMESTAMP, so the `ideas.created_at` migration also runs `UPDATE ideas SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE created_at IS NULL`.
  - `team` stays and the codec maps it, because a rename forces a table rebuild.
- Data: 39 columns and 39 migrations (Q3). Import and export unchanged.
- UI: none.
- Checks (vitest on a temp libsql file with every migration applied):
  - The frozen list is empty.
  - A fully populated fixture per entity survives create then get with `toStrictEqual` (red).
  - Killing a project through `editProject` and reloading keeps stage and `killedAt` (red).
  - Upgrade: apply 0000-0001, insert rows, apply the rest; old rows parse and ideas have a createdAt (AGENTS DB rule).
- Depends on: X-03; X-07 (DB-mode e2e job).
- Effort: L
- Status: done (wave B30). 35 fields were left, not 39: G-05 removed `archivedAt`, `okrIds` and `keyResultIds` had their columns (S-04, S-07), and gate reviews were complete. Migrations 0017 to 0051 add one nullable column each (projects 21, ideas 8, postLaunchReviews 5, scenarios 1), killedAt and completedAt first; dates stay text as written, and the new createdAt and updatedAt are epoch-ms integers like every other table's. Existing rows get stable timestamps: an idea's createdAt from its submittedAt (both now when it has none) and its updatedAt from that; a post-launch review's and a scenario's createdAt now when missing, their updatedAt from it, and a review's missing reviewDate from its createdAt. Before, each read made them up. The codec parity test has no frozen list: a key with no column must be stored outside its row. Contract cases round-trip a fully populated project, idea, post-launch review and scenario with `toStrictEqual` on all three adapters (red on the Drizzle and API DALs), a kill through the store survives a reload (`composition/data/__tests__/db-mode-project-reload.test.ts`), and an older database migrates (`added-columns-migration.test.ts`). CI's new `db-e2e` job builds with auth on, starts on an empty database and runs `e2e/db-mode.spec.ts`: sign up, add a project, discontinue it, reload; sponsor, lead and end market stay (red with the old codec: "Sponsor: " empty).

### X-05. Auth flows: MFA enable, TOTP sign-in, sign-up, invites
- Tier: 3
- Source: owner decision 2026-12-09 (invites); pre-launch D2; PLAN 0.2.
- Today:
  - `components/auth/MfaSetupDialog.tsx:43` sends `twoFactor.enable({ password: '' })`.
  - `lib/auth-client.ts:7-9` sets no `onTwoFactorRedirect`, so a 2FA account cannot finish signing in.
  - `SignUpForm.tsx` keeps `inviteToken` (:25,45,56), pushes `/` (:62), and shows an Invite Token field with helper text (:116-125).
  - `app/api/invites/route.ts:15`: POST answers 501, GET answers []. The `inviteTokens` table exists (id, token, role, createdBy, usedBy, expiresAt, createdAt). Roles are director, evaluator and viewer.
- Change (`platform/auth/`):
  - The MFA dialog asks for the current password and passes it.
  - `twoFactorClient({ onTwoFactorRedirect })` → a new `/sign-in/two-factor` page (TOTP code, or a backup code), then `safeCallbackUrl` (X-06).
  - Sign-up lands on `/dashboard`. The Invite Token field and its helper text go. The token comes only from the link `/sign-up?token=…`; a bad token shows "This invite is not valid." and no form.
  - Settings › Team (composition/settings, director only): create an invite (role; expires in 7 days, PrismOS convention), list open invites, revoke. Served by POST, GET and DELETE `/api/invites`. The link is shown once; the token is 32 random bytes (base64url), and only its SHA-256 is stored.
  - Redemption: the client sends the token in an `x-prismos-invite` header. The existing `databaseHooks.user.create.before` (lib/auth.ts:26-31) checks it in one transaction (unused, unexpired), sets the role and marks it used. With no valid token it throws `APIError('FORBIDDEN')`, except for the first account (X-06).
- Data: `inviteTokens.token` holds the hash (the table is empty today, since invites answer 501); a nullable `revoked_at` column (one migration). Not exported.
- UI: Settings › Team; a password field in the MFA dialog; the two-factor page.
- Checks:
  - Unit (auth hooks on libsql), after the first user: no token → 403 (red: open sign-up); a valid token sets the role and marks it used; reuse → 403; expired → 403.
  - Component (vitest-axe): the MFA dialog sends the typed password (red: ''); SignUpForm has no Invite Token field (red).
  - e2e (DB job): a director invites, a second browser signs up via the link and lands on /dashboard as evaluator; TOTP enable, sign out, sign in with a code reaches /dashboard (red).
- Depends on: X-03, X-06, X-07.
- Effort: L
- Status: done (wave B33). The invite routes stay where the old one lived: GET and POST `/api/dal/invites`, DELETE `/api/dal/invites/[id]`, director only. Two nullable columns, not one: `usedAt` as well as `revokedAt` (`drizzle/0053_add_inviteTokens_usedAt.sql`, `0054_add_inviteTokens_revokedAt.sql`), because the before hook runs before the user exists; `claimInvite` (`platform/auth/invites.ts`) sets `usedAt` in one conditional update that returns the row, so two sign-ups on one link cannot both claim it, and the after hook fills `usedBy`. Better Auth inserts the user outside any transaction, so a claim with no user is a one-minute lease: a sign-up that fails after claiming leaves the invite open again a minute later, and a failure to record the user is reported, not thrown, so the account keeps its password. The header name lives in `platform/auth/invite-header.ts` so the client can import it. The sign-up page reads the token (`findOpenInvite`) before it shows the form. No `onTwoFactorRedirect`: Next's lint rejects `location.assign` to an app page, so `SignInForm` sends a `twoFactorRedirect` answer to `/sign-in/two-factor`, keeping `callbackUrl`, and `proxy.ts` lets that page through without a session (red: it bounced to sign-in). The DB-mode e2e found an X-06 regression: the proxy reads `get-session` for every page and prefetch, and Better Auth's default limit (100 in 10 s) answered 429, which read as signed out; `customRules: { '/get-session': false }` exempts it (red in `auth-rate-limit.test.ts`). The Team tab's buttons wait for a request to finish, and revoking the invite just created takes its link off the screen. The setup dialog shows the backup codes `twoFactor.enable` returns (verifying returns none, so before it never showed any), and the code page sends the user back to sign in when Better Auth has ended the challenge (too many tries, or 10 minutes). The auth cards' titles use `PageHeader`, and the heading test now reads `app/(public)` and `platform/*/ui`. CI's `db-e2e` now also runs `e2e/auth.spec.ts`, whose auth-page checks had never run in CI and still expected the Invite Token field.

### X-06. DB-mode hardening: first account, write bodies, redirect, rate limit, auth URL
- Tier: 3
- Source: pre-launch D1, D3, D4, D6.
- Today:
  - D1: the first sign-up becomes director, counted without a lock (lib/auth.ts:26-31).
  - D3: 12 `await req.json()` sites in app/api/dal pass bodies unparsed (e.g. projects/route.ts:25-26), and bad JSON gives a 500. `SignInForm.tsx:53-54,69-70` calls `router.push(callbackUrl)` with any URL.
  - D4: lib/auth.ts sets no `rateLimit` and no `advanced.ipAddress`, so limits are per instance and in memory.
  - D6: a missing BETTER_AUTH_URL makes rpID `'localhost'` (lib/auth.ts:12,47), and env-check runs only from the broken start.js.
- Change:
  - D1: new env `PRISMOS_OWNER_EMAIL` (in env.d.ts). While no user exists, only that email can sign up, and it becomes director; the unique email index closes the race. While the user table is empty, DB mode refuses to start without it (X-07 env check).
  - D3 bodies: `parseBody(req, Schema)` in `composition/data/api/`, at all 12 sites: bad JSON → 400; Zod failure → 400 with issue paths. dal-server create also parses.
  - D3 redirect: `safeCallbackUrl` (platform/auth) accepts only a path starting with `/`, not `//` or `/\`; anything else goes to `/dashboard`.
  - D4: `rateLimit: { enabled: true, storage: 'database' }`, with the `rateLimit` table from Better Auth's schema generator in its own migration. `advanced.ipAddress.ipAddressHeaders` comes from `PRISMOS_TRUSTED_IP_HEADER`, set only behind a proxy that overwrites the header (Caddy in compose). Email verification stays out (no mail server); self-hosting.md says so.
  - D6: lib/auth.ts throws at load when PRISMOS_DB is set and BETTER_AUTH_URL is missing, or is not https outside localhost. rpID is the URL's hostname, with no fallback.
- Data: the rateLimit table (one migration).
- UI: none.
- Checks:
  - Unit, each red today: the first sign-up with another email → 403; POST `/api/dal/projects` with `{}` → 400, and with `not json` → 400; `safeCallbackUrl` rejects `https://evil.example`, `//evil` and `/\evil` and keeps `/pipeline`; the auth config with PRISMOS_DB set and no URL throws.
  - Integration: 4 sign-ins in 10 s from one IP across two auth instances on one DB file → the 4th gets 429 (red: memory store).
- Depends on: X-03, X-05, X-07.
- Effort: M
- Status: done (wave B32), before X-05: nothing here needed it. D3: `parseBody` (`composition/data/api/parse-body.ts`) at all 17 DAL write routes, not 12 (objectives, scorecards and replace-all parsed already, but bad JSON gave a 500); 400 bodies are "The request body is not JSON." or "The request body is not a valid record." with the failing paths. `safeCallbackUrl` (`platform/auth/safe-callback-url.ts`) resolves the value as a browser does, so tabs and line breaks cannot turn "/" into "//host"; the default is `/dashboard`, not `/`. The five PATCH routes without one now refuse a record whose id differs from the URL, as objectives and scorecards did. Parsing made the first DB-mode boot's copy of localStorage refuse records it used to insert unchecked, so `migrateLocalStorageToDb` reads each entity through the localStorage DAL, copies record by record, skips those already stored, reports failures, and marks the migration done only when none failed. D1: the user-create hook takes the first account only from `PRISMOS_OWNER_EMAIL` (case-insensitive), and `prepareDbMode` exits on an empty user table without it, after migrating; `npm run setup` writes `owner@example.com`. D4: `rateLimit: { enabled: true, storage: 'database' }` with the `rateLimit` table (`drizzle/0052_add_rateLimit.sql`); Better Auth's own rule limits sign-in, sign-up and password changes to 3 in 10 s. `ipAddressHeaders` is `[PRISMOS_TRUSTED_IP_HEADER]` when set; unset, Better Auth's default reads a single-address `x-forwarded-for`, as before (an empty list would share one count per path, which anyone could use to lock every sign-in out); compose sets `x-forwarded-for` behind Caddy. Rate limits skip `auth.api` calls, so the test drives `auth.handler`. D6: `readAuthUrl` (`platform/runtime/env-check.ts`) requires the URL, https outside localhost, 127.0.0.1 and [::1], both at start and when `platform/auth/auth.ts` loads; `baseURL` is its origin and `rpID` its host.

### X-07. A working Docker image, health check and backups
- Tier: 3
- Source: owner decision 2026-12-09 (working Docker image); pre-launch D5, D7.
- Today:
  - Dockerfile:1-4: the alpine deps stage runs `npm ci --omit=dev` without `.npmrc` (`legacy-peer-deps=true`), though the build needs dev deps.
  - Dockerfile:6,12: an alpine (musl) builder feeds a node:22-slim (glibc) runner, so @libsql's native binary mismatches.
  - Dockerfile:20,25: it runs start.js, which requires .ts files and the wrong server path (start.js:10,14,18).
  - There is no .dockerignore, so `.env*` enter the build context (D7).
  - docker-compose.yml:27 sets NEXT_PUBLIC_AUTH_ENABLED at run time, though Next inlines it at build. :19 runs the health check with wget, which slim lacks.
  - There are no backup docs (D5).
- Change:
  - Add `.dockerignore`: `.env*`, .git, node_modules, .next, docs/research/sources, coverage, test-results, playwright-report.
  - Every stage uses `node:22-slim`. The deps stage copies `.npmrc` and runs `npm ci`.
  - The builder takes `ARG NEXT_PUBLIC_AUTH_ENABLED` and `ARG PRISMOS_SITE_URL`, passed from compose `build.args`.
  - The runner copies standalone, static, public and drizzle, then sets `USER node` and `ENV HOSTNAME=0.0.0.0 PORT=3000`, and runs `CMD ["node","server.js"]`.
  - start.js is deleted. The env check and migrations move to `instrumentation.ts` `register()`. Next awaits register before serving (node_modules/next/dist/docs/app/api-reference/file-conventions/instrumentation.md:18). It runs only under `NEXT_RUNTIME === 'nodejs'` and only when PRISMOS_DB is set.
  - The health check becomes `node -e "fetch('http://127.0.0.1:3000/api/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"`.
  - The build needs network for next/font/google; self-hosting.md documents this.
  - D5 (self-hosting.md): a daily `sqlite3 /data/prismos.db "VACUUM INTO '/backup/prismos-$(date +%F).db'"`; Turso point-in-time restore; a restore drill (copy, start, check `/api/ready`).
  - Needs a Docker daemon (none here), so CI only:
    - `docker-smoke`: build; `compose up`; wait for healthy; `/api/ready`; sign up the owner; create a project; `compose restart`; the project is still there.
    - `db-e2e`: Playwright against the DB-mode build, for X-04 to X-06.
- Data: none.
- UI: none.
- Checks: docker-smoke (red on today's Dockerfile); a unit test that `register()` with PRISMOS_DB set and no secret throws (red: no file); `npm run lint:docs`.
- Depends on: X-01, X-10 (auth flag), X-11 (standalone start).
- Status: done (wave B29). Every stage is `node:22-slim`; the runner runs `node server.js` as `node`. `register()` imports `platform/runtime/db-startup.ts` only under the Node runtime (the Edge build rejects `process.exit`). It reads `PRISMOS_DB` itself, so localStorage mode never loads libsql; in DB mode it runs `validateEnv`, which now throws, then the migrations, retried once because Drizzle reads the last applied migration outside its batch and two instances on one database can race. Next only logs a failed `register()` and answers every request with a 500, so a failed check or migration logs the reason and exits 1. `next dev`, `npm start` and Vercel migrate the same way: `next.config.ts` traces the migration SQL and journal into every server trace, since nothing imports them. Both compose services restart unless stopped. `PRISMOS_SITE_URL` stays a run-time variable (it is read per request), so compose passes it as `environment`, not a build argument. Caddy now receives `DOMAIN`. `.dockerignore` also leaves out `data/`, `PLAN.md` and `docs/`. CI's `docker-smoke` runs `scripts/docker-smoke.mjs` inside the container, and it also requires `authEnabled` from `/api/ready` (red: an image built without the build argument). `db-e2e` waits for X-04, when there are DB-mode e2e tests to run.
- Effort: M

### X-08. One replace-all path with confirm and rollback
- Tier: 1
- Source: pre-launch F1, F12, F13, F18; UI S1, S4, S5 (the settings rule is S-05's); owner decision 2026-12-09 (confirm before data-replacing imports); ADR fix 2.
- Today:
  - `lib/shared-data-client.ts:27-56` deletes everything, then writes, with no rollback (F1).
  - `DataManagementTab.tsx` calls it from Import JSON (:90), Import CSV (:131), Load Demo (:153) and Clear All (:169). Only Clear All has an AlertDialog (:282-304) (F18).
  - `DemoDataBanner.tsx` Start Fresh replaces without a confirm and reloads (:27-40). Its imports replace at :64 and :86. Explore Demo Data only dismisses (EmptyStateActions.tsx:53-57) (S1).
  - Two keys survive Clear All (F13): `prismos-reviewer-name` (useIdeaReviewDraft.ts:7, PostLaunchReviewForm.tsx:62) and `prismos-portfolio-analytics` (prism-portfolio-slice.ts:24). client-storage.ts:1-9 lists only 7 keys.
  - readArray returns [] on bad JSON and skips invalid items with a console.warn (dal-client.ts:55-76) (S4).
- Change:
  - `replaceAll(snapshot)` in `composition/data/replace-all.ts` replaces `replaceSharedData` (ADR fix 2):
    - The snapshot holds every entity: projects, ideas, portfolio and settings, gate reviews (G-01), post-launch reviews, scenarios, objectives (S-04), scorecards (S-09) and analytics. Each entity added under X-03 joins it.
    - It parses the whole snapshot first; on failure nothing changes.
    - Client mode copies every PrismOS key's raw string, writes, then re-reads and parses. On any error it writes the copies back and rethrows.
    - DB mode makes one `POST /api/dal/replace-all` (director only), which runs a single libsql transaction.
  - Every path calls it: Import JSON, Import CSV, Load Demo, Start Fresh, Clear All and the banner import.
  - One `ReplaceAllDialog` (composition/data/ui) comes before every call and replaces the Clear All dialog.
    - Its title names action and source ("Replace all data with portfolio.json?").
    - Its body lists the counts removed and added: projects, ideas, gate reviews, post-launch reviews, scenarios, objectives, scorecards.
    - Cancel has focus.
  - After success, the store reloads from the DAL (no `window.location.reload()`), and a toast gives the counts.
  - Clear All and Start Fresh pass empty objectives and scorecards, apply S-05's settings rule (OKRs out; buckets and gate templates kept) and remove the reviewer name and analytics keys (S5, F13). client-storage.ts holds one `PRISMOS_KEYS` list.
  - S1: Explore Demo Data loads the demo through replaceAll, with no dialog only when every count is 0. Placement is U-18's.
  - S4: the DAL returns `{ items, failures }`, and a failure sets `storageError`.
    - Writes to that key are blocked until the user picks "Download raw data" or "Reset this data" in a `StorageErrorBanner` (composition/data/ui, every page).
    - The raw value is never overwritten before that.
  - F12: call `navigator.storage.persist()` once after the first write. The notice sentence is in U-18.
- Data: no record change; new route `app/api/dal/replace-all/route.ts`.
- UI: ReplaceAllDialog; StorageErrorBanner.
- Checks:
  - Unit, each red today: a snapshot that fails parse leaves every key byte-identical; writeArray throwing on the third key restores all keys; Clear All removes the reviewer name; every `localStorage` key literal in the source is in PRISMOS_KEYS.
  - Component (vitest-axe): each of the 6 actions opens the dialog, and Cancel changes nothing (red for 5).
  - e2e: fresh context → Start Fresh → confirm → Explore Demo Data shows 10 projects (red: 0); a corrupt `prismos-prism-projects` shows the banner, and the raw value is unchanged after navigating (red).
- Depends on: X-01, X-03; lands with X-09 (its size check runs first). It ships with the entities that exist today; G-01's fields, S-04 objectives and S-09 scorecards join the snapshot when they land (X-03 recipe). S-05 sets the settings rule; U-18 places the strip actions.
- Effort: M

### X-09. Import limit, complete export, CSV byte-order mark and round trip
- Tier: 1
- Source: pre-launch item 9 and F11 (H4); owner decision 2026-12-09 (CSV byte-order mark); PLAN 7C.6.
- Today:
  - The file inputs filter only by `accept` (DataManagementTab.tsx:212,220); there is no size check.
  - The envelope (`lib/import-export.ts:28-37`, v1.0.0) holds projects, ideas and portfolio. It leaves out gate reviews, scenarios, post-launch reviews, the settings key (dal-client.ts:45) and analytics (F11).
  - The CSV downloads (PipelinePageContent.tsx:27-28, DataManagementTab.tsx:59-60) have no byte-order mark, so Excel on Windows garbles non-ASCII.
  - `lib/csv-import.ts` reads positional columns (:41-60), splits per line with no `""` or quoted newlines (:18-33), and keeps a byte-order mark.
  - It also sets `cashFlows: []` (:168) and `pv: expected_revenue` (:175). calculateAllFinancials re-derives PV (financial-calculator.ts:503), and `calculatePV([])` is 0 (:37-45), so every CSV-imported project gets PV 0 and a wrong ECV.
  - The 32-column export (import-export.ts:149+) has no financial inputs.
- Change:
  - A 4 MB limit (PrismOS convention), checked on `file.size` before reading in every import path. The error names the limit.
  - Envelope 1.1.0, the only bump: it adds gateReviews (F11), postLaunchReviews, scenarios, objectives (S-04), scorecards (S-09), settings and analytics.
  - Import accepts 1.0.0: missing parts become empty; legacy `project.gateDecisions` pass through G-01's `fromLegacyGateDecision`, and `portfolio.settings.okrs` through S-04's converter, before the 1.1.0 parse. X-09 owns the envelope, the version and that order; G-01 and S-04 own the converters.
  - `downloadCsv(name, text)` (shared/lib), used at both download sites, prepends `\uFEFF` and sets `text/csv;charset=utf-8`. Import strips a leading byte-order mark.
  - CSV import goes by header, parsed per RFC 4180:
    - The template's 19 headers are required, in any order.
    - The `'` that the export's formula guard adds (:110-117) is stripped before `= + - @`, tab or CR.
  - PV fix: `cashFlows: [{ year: 0, amount: expected_revenue }]`. Year 0 is undiscounted, so PV = S.
  - An export CSV fed to import (it has `id` and `ecv` headers) is refused: "This is an export file. Use Import JSON to restore." (Q2).
- Data: envelope 1.1.0; no record change.
- UI: import errors appear as toasts.
- Checks:
  - Unit, each red today: a file of 4 MB + 1 byte is rejected before `text()`; a 1.1.0 envelope with every entity type round-trips to an identical store; a 1.0.0 fixture with `gateDecisions` and `okrs` imports as gate reviews and objectives; both CSV downloads start with EF BB BF; the template imports with PV = `expected_revenue` and ECV = `calculateAllFinancials` on its inputs; reordered headers, a quoted comma and `""` all import correctly.
  - e2e: csv-export.spec.ts strips the byte-order mark before parsing; a new spec imports the template, exports CSV, and checks name, stage, gate, TRL and ECV per row.
- Depends on: X-01; lands with X-08. 1.1.0 stays the only bump: keys for entities that land later (objectives, scorecards) are optional in it, defaulting to empty, and G-01 and S-04 add their converters when they land.
- Effort: M

### X-10. Public demo runtime config: auth flag, headers, Zod jitless, auth pages
- Tier: 1
- Source: pre-launch F4, F5, F6, F7.
- Today:
  - F4: six truthiness checks of NEXT_PUBLIC_AUTH_ENABLED (proxy.ts:59, lib/dal-factory.ts:20, store/dal-provider.ts:37, StoreProvider.tsx:42, Sidebar.tsx:94, UserMenu.tsx:29), so "false" turns auth on. Only runtime-health.ts:22 uses `=== 'true'`. `.env.example:5` and `:14` are uncommented, so pasting the file into a host switches the demo to DB mode.
  - F5: next.config.ts:7-17 sends no HSTS and leaves `poweredByHeader` on; proxy.ts:40 echoes the nonce in a response header.
  - F6: Zod's eval probe (node_modules/zod/v4/core/util.js:218) runs when an object schema is built (core/schemas.js:1194-1196). That is a CSP eval violation on every app page. 23 files import 'zod'.
  - F7: /sign-in, /sign-up and /auth/mfa-setup answer 200 with auth off, and submitting them fails with 503.
- Change:
  - `platform/runtime/auth-flag.ts`: `export const AUTH_ENABLED = process.env.NEXT_PUBLIC_AUTH_ENABLED === 'true'` (dot form, so Next inlines it). All seven sites use it. Lint (`no-restricted-syntax`) bans reading the variable anywhere else.
  - .env.example: lines 5 and 14 commented out, so the file as shipped yields the localStorage demo.
  - next.config.ts: `poweredByHeader: false`, plus `Strict-Transport-Security: max-age=63072000; includeSubDomains`.
  - proxy.ts: stop echoing the nonce in the response (the layout reads the request header); update proxy.test.ts:28.
  - `shared/lib/zod.ts` runs `z.config({ jitless: true })` and re-exports `z`. Every file imports `z` from it, and lint bans `from 'zod'` elsewhere. The config therefore runs before any schema is built, on server and client.
  - The three auth pages call `notFound()` when `!AUTH_ENABLED` (sign-in and sign-up are server pages; mfa-setup gets a server wrapper around its client component).
- Data: none.
- UI: none visible in the demo; the auth pages become 404.
- Checks:
  - Unit: with the env set to "false", `AUTH_ENABLED` is false and `proxy()` passes /dashboard through without a session (red: it redirects).
  - Unit: a module that builds a `z.object` after importing shared/lib/zod never calls `Function` (spy on `globalThis.Function`) (red with plain zod).
  - e2e with auth off: /sign-in, /sign-up and /auth/mfa-setup answer 404 (red: 200); response headers carry HSTS and no `x-powered-by` or `x-nonce` (red); /dashboard fires no `securitypolicyviolation` event (red: 1).
- Depends on: X-01.
- Effort: M

### X-11. Public demo build and hosting: errors, images, licences, indexing, hygiene, start
- Tier: 1
- Source: pre-launch F8, F9, F10, F14, F16, F17; the `next start` with standalone warning.
- Today:
  - F8: app/error.tsx:13 only logs to the console. There is no global-error and no instrumentation.
  - F9: the image optimizer is live (`/_next/image?url=%2Ficon-512.png` answers 200), and next/image is unused: the only reference is next-env.d.ts:2.
  - F10: the standalone output ships `@img/sharp-libvips-*` (LGPL-3.0) and `@img/sharp-wasm32` (static LGPL); caniuse-lite (CC-BY-4.0) is not in dependency-audit.md.
  - F14: no robots or sitemap; app/layout.tsx:30 hard-codes `openGraph.url` with no `metadataBase`; :33 sets `summary_large_image` with no image; `/methodology/<unknown>` is a soft 404.
  - F16: `.observer.lock` is tracked.
  - F17: no dependabot.yml and no audit step; .github/workflows/ci.yml runs harness, verify and e2e.
  - Start: package.json:11 `"start": "next start"` and playwright.config.ts:24 `npx next start --port 3015` both run `next start` against `output: 'standalone'` (next.config.ts:6), which Next warns against.
- Change:
  - F8: `app/global-error.tsx` (light, its own html and body, a Reload button, console.error). `instrumentation.ts` `onRequestError` logs one JSON line (route, digest, message; never headers, cookies or body). self-hosting.md and the U-35 checklist name an external uptime check on `/api/health` that alerts unless it gets 200 with mode localStorage.
  - F9 and F10: `images: { unoptimized: true }`; `outputFileTracingExcludes: { '/*': ['node_modules/@img/**', 'node_modules/sharp/**'], 'next-server': ['node_modules/@img/**', 'node_modules/sharp/**'] }`. dependency-audit.md logs libvips (LGPL, excluded from the output, never bundled) and caniuse-lite (CC-BY-4.0 data, build-time only, attribution kept). The spend cap and firewall rule are owner steps in U-35.
  - F14: `metadataBase` comes from new env `PRISMOS_SITE_URL` (env.d.ts; defaults to `http://localhost:3000`). `openGraph.url` becomes `/` and the card `summary`. `app/robots.ts` allows `/` and `/methodology` and disallows the per-browser app routes; `app/sitemap.ts` lists `/` and the methodology pages. `export const dynamicParams = false` in methodology/[frameworkId]/page.tsx, so an unknown id is a real 404 (U-13 owns the view).
  - F16: `git rm --cached .observer.lock` and add it to .gitignore.
  - F17: `.github/dependabot.yml` (npm weekly, github-actions monthly) and a CI step `npm audit --omit=dev --audit-level=high`.
  - Pre-launch map for U-35: F1, F12, F13, F18 → X-08; F11 → X-09; F4-F7 → X-10; F8-F10, F14, F16, F17 → X-11; PERF-2 → X-12. F2 (logos stay, owner decision), F3 and F15 (history rewrite, repo visibility, commit emails) are owner steps outside X-.
  - Start: `scripts/standalone-assets.mjs` (postbuild) copies `.next/static` and `public` into `.next/standalone`; `"start": "node .next/standalone/server.js"`; Playwright's webServer runs `npm run build && PORT=3015 npm start`.
- Data: none.
- UI: global-error view only.
- Checks:
  - Build and e2e, each red today: `find .next/standalone -path '*@img*'` is empty (3 dirs); `/_next/image?url=%2Ficon-512.png&w=640&q=75` → 400; `/robots.txt` → 200; `/methodology/nope` → 404; `og:url` is absolute; `npm start` prints no standalone warning.
  - Component (vitest-axe): global-error renders a Reload button (red: no file). Repo: `git ls-files .observer.lock` is empty; CI runs the audit step.
- Built (wave 5), where it differs from the above:
  - Owner decision: `app/robots.ts` disallows every path and there is no sitemap until the owner signs off the public demo.
  - `/methodology/<unknown>` was already a 404 (`notFound()`), so `dynamicParams` is unchanged; e2e guards it.
  - With the optimizer off, `/_next/image` answers 404, not 400.
  - Reload calls `location.reload()`, which keeps the query string; without JavaScript it submits a form, as Next's built-in global error does.
  - A `PRISMOS_SITE_URL` that is not an http(s) URL is logged and replaced by localhost (`platform/runtime/site-url.ts`), so a typo cannot fail every page.
  - `npm start` runs the copy (`scripts/standalone-assets.mjs`) instead of a postbuild, so the Netlify build is unchanged.
- Depends on: X-01, X-10. U-35's checklist ticks its items; U-13 refines the not-found view later.
- Effort: M

### X-12. Startup: static headers outside the hydration gate, auth and demo code on demand
- Tier: 1 (every route a first-time visitor opens shows only a skeleton until all startup work ends).
- Source: performance PERF-2; ADR fix 1 (demo seeding into composition).
- Today:
  - app/(app)/layout.tsx wraps every page in StoreProvider, which returns `<HydrationSkeleton />` until `isHydrated` (StoreProvider.tsx:77-78). The server HTML of /dashboard has no `<h1>`, and the h1 is the LCP: 780 ms against an FCP of 144 (performance.md:304).
  - Sidebar.tsx:5 imports UserMenu statically, which loads lib/auth-client.ts with its plugins (16.7 KiB, 8.6 ms init, performance.md:313), yet it renders only when auth is on (:94-96).
  - prism-project-slice.ts:21 imports DEMO_SETS statically (30.7 ms of module init), used only for seeding (:103-106).
  - DemoDataBanner imports `findDemoSet`; create-prism-project-from-idea imports DEMO_PORTFOLIO_ID (demo-portfolio.ts:26). The demo sources are about 100 KB (demo-portfolio 59 KB, demo-materials 42 KB).
- Change:
  - StoreProvider no longer gates the tree. A `HydrationGate` (composition/providers) wraps only data-driven content. Each app page's server component renders its static page header (its current h1, or U-22's PageHeader once that lands) outside the gate. Detail pages, whose h1 is the project name, keep it inside.
  - Sidebar renders `{AUTH_ENABLED && <UserMenu />}`, where UserMenu comes from `next/dynamic(() => import('@/platform/auth/ui/UserMenu'))`.
  - Seeding lives in `composition/demo/seed.ts`. StoreProvider calls it only on a first visit (the DAL reports no projects key). It does `await import('@/composition/demo/demo-sets')` and writes the whole set (projects, ideas, gate reviews per G-01, objectives per S-05) through `replaceAll` (X-08) without a dialog.
  - `composition/demo/demo-set-index.ts` holds only ids and names for DemoDataBanner. DEMO_PORTFOLIO_ID moves to modules/portfolio/model (ADR fix 5).
- Data: none.
- UI: page titles paint with the first HTML; skeletons only below them.
- Checks:
  - e2e: the raw HTML (`request.get`) of /dashboard, /pipeline, /ideas, /portfolio, /scenarios and /settings contains its `<h1>` (red: 0).
  - Unit: with storage pre-filled and `vi.mock('@/composition/demo/demo-sets', () => { throw new Error('loaded') })`, StoreProvider hydrates (red: static import).
  - Unit: with auth off and a throwing mock of `@/platform/auth/auth-client`, Sidebar renders (red).
  - e2e: a fresh context still seeds 10 demo projects.
  - Re-run the PERF-2 measurement; record before and after in the PR (not gating).
- Depends on: X-01, X-10 (AUTH_ENABLED). U-22's PageHeader replaces the moved headers when it lands.
- Effort: M

### X-13. Delete unused code after a zero-caller proof
- Tier: 2
- Source: owner decision 2026-12-09.
- Today and proof (run each command after X-01; the results below are from HEAD):
  - `filterType` props: `git grep -n "filterType="` gives 0 callers. `git grep -c filterType` lists only the definitions: InnovationTypePieChart.tsx:30,35,47,57; PortfolioBubbleChart.tsx:146,151,159-164; PortfolioKpiCards.tsx:15,31-43; PrismStageFunnelChart.tsx:52,57,67,99.
  - KpiCard `indigo` tone: `git grep -n "indigo" -- '*.tsx' '*.ts'` gives KpiCard.tsx:14,24 and KpiCard.test.tsx:11 only. format-utils.ts:92 is an unrelated Tailwind class.
  - `-ink` tokens: `git grep -nE "\.ink\b|-ink\)" -- '*.ts' '*.tsx' '*.css'` gives only the definitions, chart-colors.ts:17-20 and globals.css:177-185, 236-242.
  - Bubble hex colors: the `color` field of `generateBubbleChartData` (portfolio-analytics.ts:338,343,368) is never read. PortfolioBubbleChart.tsx:191-193 spreads it and fills from `statusFill`. `git grep -n "\.color\b" -- '*Bubble*'` gives 0. Its test is portfolio-analytics.test.ts:669-676.
  - `hitRate` in value-realization (value-realization.ts:78,82,120): `git grep -ln "calculatePortfolioRealization" -- '*.tsx'` lists ValueRealizationDashboard.tsx, and `grep -n hitRate` on it gives 0. rd-metrics `hitRate` (Phase2KpiCards.tsx:57) is live and stays.
  - `@radix-ui/react-avatar` and `cmdk`: `git grep -nE "react-avatar|cmdk" -- ':!package-lock.json'` gives only package.json:33,50; `npm ls` shows both at the top level only.
  - `generatePortfolioAnalysisPrompt` (prompt-generator.ts:438) and `generateGateReviewPrompt` (:564): `git grep -nE "generatePortfolioAnalysisPrompt|generateGateReviewPrompt" -- ':!docs'` gives only the definitions and prompt-generator.test.ts (:19-20, :204-360, :416-417), as P-06 notes. Deleting the second also removes the "Go with conditions" text at :650 that G-10 lists.
  - RP_CANVAS_GATE3 is not unused. CANVAS_BY_KIND reads it (canvas-fixtures.ts:73), and it is the regression case at canvas-validation.test.ts:243-249. Only its `export` goes.
- Change: delete each item and its test cases; `npm uninstall @radix-ui/react-avatar cmdk`. AGENTS.md's "a label inside a fill uses its `-ink`" becomes "add an `-ink` token when a label sits inside a fill". Also zero callers but not on the owner's list, so kept for the next list: stageColor (format-utils.ts:82), priorityColor (:109), TRL_LABELS, GATE_ECV_FORMULA_DESCRIPTIONS, NPVI_BENCHMARK_LOW/HIGH (Phase2KpiCards.tsx:163,173 hard-code "25-32%"). (2026-12-13: all but NPVI_BENCHMARK_LOW/HIGH, which wait on the NPVI band decision, are deleted; `docs/knots.md`.)
- Data: none.
- UI: none; the screenshot sweep is identical.
- Checks: each proof command, run in the PR before and after; verify and e2e green; screenshots unchanged.
- Built (backlog wave B2), where it differs from the above:
  - The funnel keeps `filterType`: PrismDashboard.tsx passes it, and it builds the bars' `?stage=&type=` links (U-26). The other three charts lose it.
  - value-realization `hitRate` was already gone.
  - With the gate review prompt gone, `formatProjectContext` (prompt-generator.ts) has one caller, which always passes `forAiScoring: true`. Its other branch is kept for the next list, with `recomputeRdMetrics` and `rdMetrics` in prism-portfolio-slice.ts (no callers). (2026-12-13: the option, its other branch, `rdMetrics` and `recomputeRdMetrics` are gone; every prompt is byte-identical.)
- Depends on: X-01.
- Effort: S

### X-14. Darker destructive token
- Tier: 1
- Source: owner decision 2026-12-09; UI C7 (validation text 4.45 light and 4.35 dark; Clear All 4.37 dark).
- Today: globals.css:166 light `--destructive: 347 77% 50%` and :224 dark `0 72% 55%`, both with white foreground (:167, :225). Computed (WCAG 2.x):
  - Light: text on card 4.67, on background 4.46, on a 5% tint 4.32.
  - Dark: text on card 3.99, on background 4.34; white on fill 4.38.
  - badge.tsx:16 hovers at `/80`.
  - Users: button.tsx:13-14, badge.tsx:15-16, alert.tsx:12-13, IdeaDeclinePanel.tsx:20-21, IdeaReviewDialog.tsx:261.
- Change:
  - Light `347 77% 44%` (#c71a3f): text on card 5.78, on background 5.52, on tint 5.32, white on fill 5.78, hover /90 5.08.
  - Dark: one token cannot carry both red text (needs luminance ≥ 0.221) and white text on a red fill (needs ≤ 0.183), so dark uses `0 72% 64%` (#e56161) with `--destructive-foreground: 220 30% 7%`. Results: text on card 5.18, on background 5.64, on tint 4.92; dark ink on fill 5.64, on hover /90 4.81; fill against card 5.18.
  - The badge hover goes from `/80` (4.07 dark, 4.33 light) to `/90`.
- Data: none.
- UI: every destructive button, badge, alert and form message.
- Checks:
  - A unit test computes contrast from the globals.css values: text ≥ 4.5 on card, background and tint; foreground on fill and on hover ≥ 4.5 (red today: 3.99 dark).
  - e2e axe in dark on Settings › Data with the dialog open, and on a form with errors: 0 color-contrast violations (red).
  - The dataviz validator in both themes.
- Depends on: X-01; U-06 (GateReviewForm switches to the token).
- Effort: S

### X-15. Hygiene: Vitest config, Node engines, calendar dates
- Tier: 2
- Source: owner hygiene list; PLAN 7C.3 (UTC date shift).
- Today:
  - vitest.config.ts uses `__dirname` (:15). tsconfig.json includes no `**/*.mts`. The lint script names vitest.config.ts (package.json:12).
  - No `engines` field. jsdom 31 (package.json:84) needs Node ^22.22.2, ^24.15 or >=26; CI uses Node 22 (ci.yml:15,28).
  - `formatDate` (format-utils.ts:47-59) parses `'2026-03-01'` as UTC midnight, so west of UTC it shows Feb 28. That affects 8 callers, `new Date(project.nextGateDate)` (ProjectDetailView.tsx:922,928) and GateReviewHistory.tsx:19. A local fix exists for trials only (CustomerQualificationCard.tsx:50).
- Change:
  - Rename to `vitest.config.mts`, with `fileURLToPath(new URL('.', import.meta.url))`; add `**/*.mts` to tsconfig and the lint script.
  - `"engines": { "node": "^22.22.2 || ^24.15.0 || >=26" }`; CI pins 22.22.2 or later.
  - `parseCalendarDate` in shared/lib/dates.ts reads `YYYY-MM-DD` as local midnight. formatDate uses it for date-only strings, all date-only sites use it, and `trialDate` is replaced.
- Data: none.
- UI: dates show the stored day.
- Checks: a vitest file run with `TZ=America/Los_Angeles` gets `formatDate('2026-03-01') === 'Mar 1, 2026'` (red: Feb 28); `npx vitest run` loads the .mts config; `npm pkg get engines` is set.
- Built (backlog wave B2), where it differs from the above:
  - The date shift was fixed in the wave 3 follow-ups: `formatDate` reads a date-only string as local midnight, and its test runs at `TZ=America/New_York` (red with UTC parsing: Dec 9 for Dec 10). `parseCalendarDate` would have had one caller, so it is not added; `trialDate` is replaced by `formatDate`.
  - The alias is `path.dirname(fileURLToPath(import.meta.url))`: `new URL('.', …)` keeps a trailing slash, so `@/x` would resolve to `…//x`. The rename clears Vite's warning about ESM syntax in a file loaded as CommonJS.
  - CI asks setup-node for `'^22.22.2'`, which takes the runner's cached Node 22 when it is new enough and downloads one when it is not.
- Depends on: X-01.
- Effort: S

## Open questions for the owner

1. Model order: the project record embeds a PRISM evaluation and a gate decision (prism-project.ts:13-16), so projects (2) imports prism (3) and gates (4).
   - Default (A): move the stored-record schemas (prism-evaluation, gate-decision, the PsModelType enum) into `modules/projects/model`. prism keeps its calculators, criteria, Ps model and prompts, and the ADR order stays.
   - Alternative (B): put prism before projects, and move prompt-generator and weight-recalibration (which read projects) into projects or portfolio.
2. CSV import of an exported CSV. The export has no S, cost or probability columns, and CSV import replaces all data, so its ideas, reviews and evaluations would be lost.
   - Default: refuse export files and point to Import JSON.
   - Alternative: append the template's 13 input columns to the export and import the known columns.
3. Catch-up migrations for the 39 existing fields.
   - Default: one migration per field, as decided, generated in one PR, with the upgrade test run once over all of them.
   - Alternative: one migration per table for this catch-up only, then one per field from then on.
