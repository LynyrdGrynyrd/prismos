# Pippin agent guide

Pippin is an open-source (MIT) portfolio tool built on Bob Cooper's published frameworks: PRISM scoring, gate-specific ECV, the stage-gate process and strategic buckets. Next.js 16 App Router, React 19, TypeScript strict, Zustand + Immer, Zod 4, Tailwind 4 with shadcn/ui, Vitest, Playwright. This file is the one guide for every agent; `CLAUDE.md` imports it.

## Read next

- `GLOSSARY.md`: Ps vs Pc, gates vs stages, ECV, PI and the rest.
- `docs/reference/architecture-map.md`: which component each route renders, and how data loads and saves.
- `docs/reference/prism-formulas.md`: every formula, with the Robo-Picker worked check.
- `docs/reference/design-system.md`: the tokens, the components to reach for, and the type and spacing rhythm.
- `docs/research/index.md`: read it first for any research question. Reports are reference material (append cross-references only); the wiki pages in `docs/research/wiki/` are kept current. To ingest new research: save the source to `docs/research/sources/` (PDFs are gitignored: list them in `docs/research/sources/pdfs/INVENTORY.md`), write or update the report, add cross-references, update the wiki pages, update `index.md`, and append to `docs/research/log.md`.
- History, not instructions: the plans (docs/plans) and the dated audits (docs/architecture) left the repo on 2026-12-25. Specs and reports still cite them: `git show 80889d4:<path>` reads one.

## Verify ladder

Climb only as far as the change needs, and read the output yourself.

1. `npx vitest run <path>`: the tests next to your change.
2. `npm run verify:fast`: lint (with the house rules below), the docs path check, typecheck, all unit tests.
3. `npm run verify`: adds the production build.
4. `npm run test:e2e`: Playwright against a production build. Required when routes, UI flows, persistence or auth change. `npm run test:e2e:db` runs the auth and DB-mode specs as CI does: a build with auth on, an empty database. `npm run test:e2e:engines` runs the tests tagged `@engines` in Firefox and WebKit, as the engines-e2e job does; it needs both (`npx playwright install firefox webkit`). WebKit on Linux focuses a clicked button and tabs to links, and Safari does neither, so check focus by hand. In a container whose Chromium doesn't match Playwright (`npm run harness:doctor` says so), set `PLAYWRIGHT_CHROMIUM_PATH` to it.
5. UI work: open the page in a production build and try to break it (empty input, double submit, refresh). Serve the build with `npm start`: it copies the static files that `node .next/standalone/server.js` alone would miss. A console error is a failure.

A new test must fail without your change: break the code once and watch it go red.

## Numbers that must be right

These rules protect financial results. A mistake here is a wrong ECV shown to a user.

- **ECV depends on the gate.** Derive a project's numbers with `deriveFinancials(project)` (`modules/projects/model/project-lifecycle.ts`); it picks the formula with `ecvGate` and dispatches through `calculateEcvForGate` (`modules/financials/model/financial-calculator.ts`), whose inputs are named so no two can be swapped. There is no single "standard ECV".

  | Gate | ECV |
  |-|-|
  | 5 | `S × Pc − C` |
  | 4 | `S × Pc × Pv − C × Pv − V` |
  | 3 | `S × Ps − C × Pt − V × Pd − D` |
  | 2 | `S × Ps × Pf − C × Pt × Pf − V × Pd × Pf − D × Pf − F` |
  | 1 | `null`: too early, the PRISM scorecard stands alone |

  `Pt = Pd × Pv` and `Ps = Pc × Pt`. `ecv` is `number | null`: null at Gate 1, without a cash flow, once launched (Post-Launch), and for AI adoption. Say why with `noEcvReason`, and never show $0.
  Cooper prints the Gate 2 payoff term without `Pf`; Pippin applies it (owner's ruling, 2026-12-15). A screen that prints the Gate 2 formula shows `GATE_2_PAYOFF_NOTE` (`modules/financials/model/financial-calculator.ts`).
- **AI-adoption projects have no ECV.** Derive a stored project's financials with `deriveFinancials` (`modules/projects/model/project-lifecycle.ts`): for `trackType` ai-adoption it keeps PV and sets ECV null with no PI, at every gate, since Cooper publishes no RAPID formula. Say `AI_ADOPTION_NO_ECV` where the ECV would show.
- **Pc is not Ps.** Pc (`probabilityCommercialSuccess`) is an ECV input. Ps (`probabilityOverallSuccess`) is derived. Putting PRISM's Ps where Pc belongs doubles the error in ECV.
- **Only money still ahead counts.** ECV and PI use `costsAhead` (`modules/financials/model/costs-ahead.ts`): each cost the gate's formula counts, less what its stage has spent (`actualCostByStage`). `PI = ECV / resourcesRemaining`, and in dollars `resourcesRemaining` is derived from the same costs, never typed. A plan agreed at a gate compares with `beforeSpending`, or a project would look better the more it spent. A cost of 0 is blank unless `zeroCosts` names it: read one with `enteredCost`, write it with `withCost`, and say which are missing with `missingCosts` (`modules/projects/model/pi-ranking.ts`), since the ECV counts a blank one as free.
- **The formula follows the stage.** `ecvGate` is `gateNumber`, except in Testing (at least 4) and from Launch on (5), because Lite and XPress hold no gate there.
- **Dollars and person-days never add or rank together** (`countsDollars`, `rankByProductivityIndex`). `noRank` (`modules/projects/model/pi-ranking.ts`) says why a project has no rank by PI: no ECV, person-days, a cost still ahead or chances of success nobody entered, or a stage under way that has outspent its estimate. The review pack, the pipeline's PI sort and the optimizers read it, and a scenario lists such a project as "Not valued yet", never under Hold. The optimizers never fund a project with an ECV of $0 or less.
- **Ps from PRISM is an approximation.** The default model is the lookup table `DEFAULT_PS_MODEL` (`modules/prism/model/ps-model.ts`). Show this disclaimer near any Ps: "Ps approximation from examples Cooper published (2025), never checked against outcomes. The exact algorithm was not disclosed." Render it as `PS_DISCLAIMER` (`modules/prism/model/prompt-generator.ts`); a test fails on a hand-typed copy in a component. Name the PRISM Ps `PS_PRISM_LABEL` ("Ps (PRISM estimate)") and the ECV's Ps `PS_PC_PT_LABEL` ("Ps (Pc × Pt)", `modules/financials/model/financial-calculator.ts`). Show a PRISM Ps with `formatPs`, a whole percent on every screen; a test fails on one formatted by hand. A band or cut-off on it (High, Moderate, High Risk) reads that whole percent, so 59.6 shows 60% and is High. The old AI-PRISM coefficients are deprecated (lint rejects them).
- **Cite Cooper.** Every function that implements a Cooper formula carries a JSDoc `@see` naming the source paper.
- **Robo-Picker is the regression guard.** The Gate 3 fixture ($1,112,500) in `modules/financials/model/__tests__/financial-calculator.test.ts` must stay, and every ECV function needs a case that matches it.
- **Derived values are never edited by hand.** Stored PV, ECV, PI and PRISM results are re-derived on load and after every edit.
- **No PRISM total or Ps until 7 of 7.** `totalScore` and `ps` are null until every criterion has a human score on each sub-factor. Read them through `isPrismComplete` and `currentEvaluation` (`modules/projects/model/prism-evaluation.ts`); never show 0 or 5% for a partial scorecard. Once one rater's card is complete, the team's score is the mean of the complete cards.
- **The Success Screen is a screen, not an ECV input.** `modules/strategy/model/success-screen.ts` is Cooper's 1992 screening equation with his 1981 conversion (t = PS / 2.73; the 186 df are the regression's, since Cooper names none), as a calculator only: nothing is stored, and no financial screen uses it (a test holds its users to the calculator and its method page). Label it `SUCCESS_SCREEN_LABEL` and show `SUCCESS_SCREEN_DISCLAIMER` beside its probability. "NewProd", a name Cooper's firm registered, appears only in citations and one sentence on the method page.
- **"Names like this one" is a reference, never an input.** `modules/financials/model/launch-odds.ts` gives the odds, learned from US trademark filings, that a product name like a project's reached the market and was still registered 7.5 years later. It fills no field, changes no result and has no Use button (a test holds every result still). It counts names the trademark office allowed and the owner put to use (registered, with a statement of use on file), not products that met their objectives: never call it Pc, and keep PRISM's Ps out of it. A field that the trademark office rewrites after a launch, such as whether a lawyer filed, never becomes one of its questions (`scripts/launch-odds/README.md`). Its words are in `LAUNCH_REFERENCE_TEXT`, and its table loads only with what shows it (`modules/financials/model/launch-odds-data.ts`).

## Architecture rules

- **Modules.** The code is a modular monolith (`docs/architecture/adr-0001-modular-monolith.md`). Features live in `modules/<name>/` with `model/` (types, schemas, pure logic), `state/` (the slice) and `ui/`. `composition/` wires them (root store, DAL, providers, shell, demo data, settings page), `platform/` holds auth and runtime checks, `shared/` the design system and generic helpers, and `app/` the routes. A model imports only the models above it in `scripts/module-order.mjs`. Another module's model or state is imported through its `index.ts` (add the export there); UI files are imported by path. Lint and `npm run lint:graph` enforce the rules across modules, `app/` and UI `composition/` folders (`composition/connectors`, `composition/settings`, `composition/shell`, `composition/agent-changes`, `composition/data/migration`, `composition/data/ui`), and block client `db/` imports there.
- **One way to save.** Slices load and save only through the DAL (`composition/data/dal.ts`). A project changes only through `updateProject` or `editProject` (`modules/projects/state/prism-project-write.ts`), which apply `settleProject` (`modules/projects/model/project-lifecycle.ts`). A stage move across a gate, forward or back, takes a recorded gate decision (`recordGateDecision`); `editProject` refuses it otherwise, by `editRefusal` (`modules/projects/model/project-edit.ts`), and in DB mode so does the server. A CSV update settles and refuses by the same rules, and stores its list all or none with `saveProjects` (`composition/data/save-projects.ts`), each project over the version the list was made from. Other records go through a slice's `recordWriter` (`composition/store/shared-records.ts`). A refused save puts the stored copy back and says why (an open brief or charter keeps its text and says so itself, through `onProjectSaveRefused`); a success message waits for the save (`await` the action). Lint stops slices from touching localStorage.
- **A failed read is not an empty list.** Slices load through `loadShared` (`composition/store/shared-records.ts`), which puts a failed kind in the store's `loadFailures`. While it holds one, no page shows the data as empty or default, settings are not saved over it, and export and every replace refuse (`composition/data/data-problem.ts`).
- **Nobody's newer copy is written over.** An `update` of a record that is gone fails with 404, and one made from an older copy with 409 (`DalHttpError`), in the browser between tabs and in DB mode, for every record type. A project save refused so is made again on the stored copy when the two changed different things (`onTopOfTheirs`, `modules/projects/state/prism-project-write.ts`). A form saves only the fields it changed (`changesBetween`, `shared/lib/patch.ts`). In DB mode an open page takes in colleagues' changes (`composition/providers/watch-team.ts`), never while a dialog is open or something carries `data-editing`. A form outside a dialog that keeps what it opened with, or what was typed, sets it; without it, its save goes over a colleague's change unnoticed.
- **Models are pure.** No side effects, and no imports from state, UI or composition (lint-enforced). Feature-local helpers live with the feature, as `modules/methodology/ui/calculators/copy-values.ts` does; a rule another module reads belongs in a model, as `modules/prism/model/canvas-validation.ts` does.
- **Types come from schemas.** A stored record's type is `z.output<typeof XSchema>`, in the schema's file; a test fails when a file exports both `interface X` and `XSchema`. Parse unknown data once, at the DAL boundary, and pass typed values inward.
- **Absent, never undefined.** `exactOptionalPropertyTypes` is on and optional schema fields use `.exactOptional()`: a field holds a value or its key is absent. To clear one, drop the key: `delete` in an Immer producer, a rest destructure, a conditional spread, or `applyPatch` (`shared/lib/patch.ts`). The DAL's `update(id, record)` takes the whole record and replaces the stored one.
- **Store.** One slice per file in a module's `state/`; the root store is `composition/store/index.ts`. Mutate only inside Immer producers. Select with `useShallow` when a selector returns a new object or array.
- **CSP.** `proxy.ts` (Next 16's name for middleware) sends a nonce CSP, which needs every page rendered per request. `app/layout.tsx` reads the nonce for that reason, so keep it.
- **Offline.** `public/sw.js` keeps a copy of the app in the browser, in localStorage mode only (`composition/shell/OfflineSupport.tsx`). Pages come from the network whenever it answers in time, so a deploy shows at once; the copy belongs to one build, by the `data-build` id on `<html>`. A new top-level screen joins `PAGES` in `public/sw.js`. Never let it answer an API or account route.
- **The MCP server** (`composition/mcp/`, `docs/mcp.md`) answers an AI agent from an exported file. It only reads, and imports nothing that writes (lint-enforced). Its figures come from the functions the screens use, rounded as they round: a formula or a cut-off never lives there. A field added to an answer needs its reason when it can be null. `npm run build:mcp` bundles it into one file, so it imports no React, no store and no DAL. In DB mode `/api/v1` and `/api/mcp` give the same answers from the database (`composition/public-api/`), to a member's token (`platform/auth/api-tokens.ts`): the routes check it themselves, since `proxy.ts` leaves them out. An answer in v1 may gain a field and never loses one. A token made to write also adds ideas and risks and changes a project's facts, which `FACTS` (`composition/public-api/project-facts.ts`) lists: no derived figure is ever among them. It adds PRISM scores as an AI rater, which never counts in the team's score or Ps. Each change goes through `change` (`composition/public-api/agent-writes.ts`), which in one transaction reads the member's role as it is now, finds a call made before, and records what Undo takes back. A new tool that writes gets a permission, a limit on every text and an Undo; none decides at a gate, and none quotes a stored idea, which any member may write.
- **What a page ships.** The landing, case-study and method pages are server components: keep `'use client'` out of them. Load a form, a dialog or a library with `lazy` or `dynamic` when a click needs it. `sideEffects` in `package.json` names the files that act when imported; a test fails on one it misses.
- **Deploy.** Netlify deploys `main` to production (prism-os.netlify.app) on every merge, so merging a PR ships it; each PR gets a deploy preview, reported as the `prism-os` checks. Each production deploy costs the owner Netlify credits: batch work into one PR and push or merge only when the owner asks. A commit that changes only docs, markdown, tests or CI skips the build (`scripts/netlify-skip-build.sh`, the `ignore` command in `netlify.toml`). Publishing a GitHub release builds the Docker images and attaches the MCP server (`.github/workflows/release.yml`). Netlify runs `proxy.ts` as an edge function and fails the build on a native addon in its trace, so the proxy must not load Better Auth or the database (knot 3 in `docs/knots.md`).
- **DB mode** (Drizzle + libsql, Better Auth) is experimental; `docs/self-hosting.md` lists what works. localStorage mode is the default and the one to keep working. A new stored field or entity follows "Adding stored data" in `docs/reference/architecture-map.md`. A schema change needs a migration in `drizzle/` (`npx drizzle-kit generate`), applied with `npm run db:migrate` or by the server as it starts (`register()` in `instrumentation.ts`). When drizzle-kit rebuilds a SQLite table, its `INSERT ... SELECT` reads the new column names from the old table: check it by migrating a copy of an older database (`drizzle/0001_better_auth_1_7.sql` shows the fix). Better Auth answers 500 on the first auth request when its tables don't match. Before raising the version, write the database of the one that ends with `npx tsx db/__tests__/releases/dump.ts`: `db/__tests__/previous-release.test.ts` opens each with the new code. What whoever runs the server does by hand is a command of `scripts/team-admin.mjs`.

## UI rules

- **No sliders** for 1-10 judgments: use a discrete button group (report 13; lint rejects `Slider` and range inputs).
- **Never color alone.** Every status needs a color and an icon. Run `vitest-axe` in component tests; WCAG AA is the floor. A status takes its color and icon from `STATUS_TONE` (`shared/components/status-tone.ts`), built on the success, warning, info and destructive tokens; a test fails on a new raw palette class such as `text-red-600`. A project status maps to a tone through `PROJECT_STATUS_TONE` (`modules/projects/ui/status-tone.ts`), which the badges and the Portfolio Map share.
- **Empty values.** On screen, a value that is missing or does not apply shows `NO_VALUE` ("—", `shared/lib/format-utils.ts`), not "--", "N/A" or "None". "None" answers only an empty list, such as no weakness.
- **A rate says what it rests on** ("3 of 9 gates"). A usual range, such as NPVI's 25-32%, is named and never colored. A rate gets a color verdict only from `MIN_CASES` cases on (`modules/portfolio/model/rd-metrics.ts`), against a mark with a source in `docs/research/`. The stage record (`modules/gates/model/stage-record.ts`) shows counts and ranges, never a percent or a verdict. Shares of a whole come from `wholePercents` (`shared/lib/whole-percents.ts`), so they add to 100.
- **"High risk" means one thing per screen, and says which**: on Portfolio, newness (the matrix). A low Ps is "Ps under 40%", and a register risk has a band.
- **On a phone.** A dialog's height and scroll come from the primitive (`shared/ui/dialog.tsx`, `alert-dialog.tsx`): never write `vh` in one, and give a list inside one `dvh`. A field's text is 16px below `md`, or an iPhone zooms into it: ask for smaller with `md:text-xs`. A test fails on either.
- **Dates.** A date-only string (`YYYY-MM-DD`: review, due, gate and launch dates) is a day on the user's calendar. A form refuses one without `hasLikelyYear`: "27" in a date field is the year 27. Show it with `formatDate` and take today from `todayIso` (`shared/lib/format-utils.ts`). `new Date('2026-02-24')` is UTC midnight, the day before west of UTC.
- **Define a term where it is met.** `Term` opens a one-sentence definition from the word, `TermText` finds the abbreviations in a text, and `KpiCard` defines the one in its title (`shared/components/Term.tsx`). The sentences are in `GLOSSARY.md` and `shared/lib/terms.ts`; a test keeps them alike.
- **One name per screen.** The sidebar, the h1, the breadcrumb and the browser tab say the title in `composition/shell/nav.ts`.
- **High contrast.** The `forced-colors` rules in `app/globals.css` repaint bars, selection and focus in system colors. A bar drawn as a background is an empty element whose inline `background` is a `--viz-*` token.
- **No taglines, helper text or secondary labels.** If a screen needs them to make sense, fix the layout.
- **One heading rhythm.** A page's h1 is `PageHeader` and a section title is `SectionHeader` (`shared/components/`), print documents included; a test fails on an h2 styled by hand in module UI or an h1 in an app or auth page.
- **Print is always light.** The `dark` variant and the dark tokens apply on screen only (`app/globals.css`). A color that must print as a background, such as an HTML bar, needs `[print-color-adjust:exact]`; screen-only controls take `print:hidden`. A page-long grid takes `print:block`: Chromium prints a grid row that crosses a page over the next one.
- **Tailwind 4 `space-y`** puts `margin-bottom` on every child but the last. An inline child loses its gap, a child's own `mt-*` adds to it, its `mb-*` replaces it, and a hidden last child leaves a gap below. For new layouts use `flex`/`grid` with `gap`. Theme tokens live in `app/globals.css` (there is no `tailwind.config`).

## Charts

Urban Institute and Jonathan Schwabish practice. Bar lists (`BarList`, `shared/components/charts/BarList.tsx`), histograms and the Portfolio Map are plain HTML or SVG, drawn with the page, with scales and round ticks from `shared/components/charts/scale.ts`; other charts use Recharts 3.

- **Frame every chart** in `ChartFrame` (`shared/components/ChartFrame.tsx`). The title states the finding and is computed from the data ("8 Open, 3 in Development", not "Stage Funnel"). Units go in the subtitle or an axis title. Notes only carry method, exclusions or disclaimers. Pass `table` with the chart's numbers. Pass the title as the Recharts root's `aria-label` too: Recharts makes the chart a Tab stop. An HTML or SVG chart takes it the same way, on its list, its `role="img"` or, when it holds links, its `role="group"`. With nothing to plot, render the frame with its title and notes: no empty axes or export, and a table only of numbers that exist (the bucket chart still lists its targets).
- **Start gray, color the point.** Context marks use `--viz-context`; what the title talks about uses `--viz-emphasis`. Status marks use `--viz-warning` or `--viz-critical` and always carry a label. Innovation type uses the one ordinal ramp `INNOVATION_TYPE_COLOR` (`modules/projects/ui/chart-colors.ts`); a test fails on a per-chart color map.
- **Tokens, not theme switches.** Colors come from the `--viz-*` tokens in `app/globals.css`, which define light and dark. Text uses text tokens (`var(--color-foreground)`, `var(--color-muted-foreground)`), never a series color; add an `-ink` token when a label sits inside a fill.
- **Honest scales.** Bars start at zero. One y-axis, never two. Bubble area, not radius, tracks the value. Ticks are round numbers with units.
- **Label directly.** Name up to four series at the marks; a legend lists only the series on screen.
- **Check colors** with the dataviz validator in both themes: marks 3:1 on the card, text 4.5:1.
- **Recharts 3:** a `ReferenceLine` at a value needs a numeric axis (a category axis drops it). `Customized` gets no scales; render a child that calls `useXAxisScale()` and `useYAxisScale()`. A `Bar` drops a zero-size bar together with its label; pass `shape` (a `Rectangle`) to keep the "0" label. Axis tick labels render in `.recharts-xAxis-tick-labels`, apart from the tick lines.

## Code rules

- TypeScript strict. No `as any`, no `@ts-ignore`, and `@ts-expect-error` only in tests (lint-enforced).
- `npm run typecheck` runs TypeScript 7 (`@typescript/native`). The `typescript` package is an alias for the TypeScript 6 API, which typescript-eslint and `next build` still need; don't replace it with `typescript@7`.
- Auth is on only when `isAuthEnabled()` (`platform/runtime/auth-flag.ts`) says so: `NEXT_PUBLIC_AUTH_ENABLED` must be exactly `true`. Lint stops any other read of the variable.
- Write `import * as z from '@/shared/lib/zod'`, never `from 'zod'` (lint-enforced): it sets `jitless` so Zod's eval probe never trips the CSP, and the namespace import leaves Zod's language packs out of the page (57 KB gzip).
- A new environment variable goes in `env.d.ts` before the code reads it; TypeScript rejects undeclared `process.env.NAME`. Write `process.env.NAME`, not brackets: it is the form Next documents as inlined for `NEXT_PUBLIC_*`.
- Smallest change that works. Reuse what exists; don't add an abstraction until two live callers need it.
- A comment says why, in words. It never cites a ticket, plan or audit id.
- `try`/`catch` only where you can handle or report the error. Never silence one to make it go away.
- Fix bugs at the cause. Reproduce the bug first, then rerun the same steps after the fix.

## Dependencies

Bundled code must be MIT-compatible: MIT, ISC, BSD, Apache-2.0, Unlicense or CC0. GPL, AGPL, statically linked LGPL and CC-BY-NC are out. Check with `npm view <pkg> license`, and log each decision in `docs/architecture/dependency-audit.md`. Known rejections: shepherd.js (AGPL, so the tour uses driver.js), glpk.js (GPL, so the optimizer uses yalps), and jest-axe (the project uses vitest-axe). Lint rejects them. A GitHub action is pinned to a commit, with its version in a comment, since a tag can be moved to other code; Dependabot raises both. Bump the `@radix-ui/*` primitives together: mixed versions ship two copies of their shared internals, and a Select inside a dialog stops working from the keyboard.

## Must never happen

- **Report 09 is never committed.** It is gitignored. Before every commit, run `git status --short | grep 09-competitive` and expect no output.
- **The first name stays in stored data.** The app was called PrismOS until 0.9.0. The browser's storage keys, the marks `prismos-demo-seeded` and `prismos-migration-done`, and the `_type` in a backup file keep that name for good, or people would lose sight of their portfolios. `composition/data/__tests__/first-name.test.ts` holds them.
- **Trademarks.** "Stage-Gate" is a registered trademark: write "stage-gate process" in lowercase, and keep it out of product names. ITONICS sells "ITONICS Prism"; never imply any link to it.
- **Secrets** (`.env*`, auth secrets, database URLs) stay out of the repo and out of logs.

## Key fields

| Field | Meaning | Common mistake |
|-|-|-|
| `gateNumber` | Last gate passed, the one that opened the current stage (`modules/projects/model/stage-gate-map.ts`); 1-5. `ecvGate` picks the ECV formula | Reading it as the next gate, or using the stage instead |
| `probabilityCommercialSuccess` | Pc | Confusing it with Ps |
| `probabilityOverallSuccess` | Ps = Pc × Pt, derived | Setting it directly |
| `resourcesRemaining` | Investment still to be made; derived in dollars, entered in person-days | Using the total budget, or setting it in dollars |
| `processVariant` | full (gates 1-5), lite (1, 3, 5), xpress (1, 3), td (1-4) or rapid (1-4) | Omitting it: gates and criteria differ |
| `trackType` | commercial, technology-development or ai-adoption (exactly when the variant is rapid) | Forgetting TD gates differ; counting an AI-adoption project in a product chart |
| `trl` | Technology Readiness Level, 1-9; absent until someone sets it | Storing it as a string; defaulting it to 1, which reads as a claim. Show it with `readinessText` (`modules/projects/model/trl.ts`) |
| `killReason` | Why a killed project was killed, or where it went: licensed out or spun out. Kept only while it is killed; absent when nobody said | Counting every killed project as a kill (`wentElsewhere`, `modules/projects/model/project-lifecycle.ts`), or adding a status or a decision for licensing, which breaks strict clients of the API |
| `assumptions` | What must be true, each tested by a gate and answered held up or proved wrong (`modules/projects/model/assumptions.ts`) | Counting one as a risk, or letting it block a Go or change a number |
| `launchReference` | The answers behind "Names like this one", with the odds as they stood when saved; absent until someone answers | Taking its odds for a chance of success, or for today's: the card works those out from the answers (`launchOdds`) |
| `startDate` | The day work began; absent counts from `createdAt` | Reading `createdAt` for time to market: call `projectStart` (`modules/projects/model/time-to-market.ts`) |

## Workflow

- Conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`), on a feature branch off `main`.
- When a change alters behavior, ownership or a rule here, update this file or the linked doc in the same change. `npm run lint:docs` fails when a current doc names a path that doesn't exist.
- `git config blame.ignoreRevsFile .git-blame-ignore-revs` keeps the module move's import rewrite out of `git blame`.
- Open work, bugs and ideas are issues in Kaneo, project `PRISMOS` (private; an agent reaches it through the owner's Kaneo MCP server). Move an issue to In Progress when you start and to In Review with its pull request, and file what you find but don't fix. The issues other people open on GitHub stay there.
- `npm run harness:doctor` checks the local tools: Node, git, gh and Playwright's Chromium.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
