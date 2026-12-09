# PrismOS agent guide

PrismOS is an open-source (MIT) portfolio tool built on Bob Cooper's published frameworks: PRISM scoring, gate-specific ECV, the stage-gate process and strategic buckets. Next.js 16 App Router, React 19, TypeScript strict, Zustand + Immer, Zod 4, Tailwind 4 with shadcn/ui, Vitest, Playwright. This file is the one guide for every agent; `CLAUDE.md` imports it.

## Read next

- `GLOSSARY.md`: Ps vs Pc, gates vs stages, ECV, PI and the rest.
- `docs/reference/architecture-map.md`: which component each route renders, and how data loads and saves.
- `docs/reference/prism-formulas.md`: every formula, with the Robo-Picker worked check.
- `docs/research/index.md`: read it first for any research question. Reports are reference material (append cross-references only); the wiki pages in `docs/research/wiki/` are kept current. To ingest new research: save the source to `docs/research/sources/` (PDFs are gitignored: list them in `docs/research/sources/pdfs/INVENTORY.md`), write or update the report, add cross-references, update the wiki pages, update `index.md`, and append to `docs/research/log.md`.
- History, not instructions: `docs/plans/` and the dated audits in `docs/architecture/`. They may name files that no longer exist.

## Verify ladder

Climb only as far as the change needs, and read the output yourself.

1. `npx vitest run <path>`: the tests next to your change.
2. `npm run verify:fast`: lint (with the house rules below), the docs path check, typecheck, all unit tests.
3. `npm run verify`: adds the production build.
4. `npm run test:e2e`: Playwright against a production build. Required when routes, UI flows, persistence or auth change.
5. UI work: open the page in a production build and try to break it (empty input, double submit, refresh). A console error is a failure.

A new test must fail without your change: break the code once and watch it go red.

## Numbers that must be right

These rules protect financial results. A mistake here is a wrong ECV shown to a user.

- **ECV depends on the gate.** Call `calculateAllFinancials(financials, gateNumber)`; it dispatches through `calculateEcvForGate` (`lib/financial-calculator.ts`). There is no single "standard ECV".

  | Gate | ECV |
  |-|-|
  | 5 | `S × Pc − C` |
  | 4 | `S × Pc × Pv − C × Pv − V` |
  | 3 | `S × Ps − C × Pt − V × Pd − D` |
  | 2 | `S × Ps × Pf − C × Pt × Pf − V × Pd × Pf − D × Pf − F` |
  | 1 | `null`: too early, the PRISM scorecard stands alone |

  `Pt = Pd × Pv` and `Ps = Pc × Pt`. `ecv` is `number | null`, so handle the null and never show $0 for Gate 1.
- **Pc is not Ps.** Pc (`probabilityCommercialSuccess`) is an ECV input. Ps (`probabilityOverallSuccess`) is derived. Putting PRISM's Ps where Pc belongs doubles the error in ECV.
- **PI = ECV / `resourcesRemaining`**, the investment still to be made. Never divide by the total budget.
- **Ps from PRISM is an approximation.** The default model is the lookup table `DEFAULT_PS_MODEL` (`data/constants.ts`). Show this disclaimer near any Ps: "Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed." The old AI-PRISM coefficients are deprecated (lint rejects them).
- **Cite Cooper.** Every function that implements a Cooper formula carries a JSDoc `@see` naming the source paper.
- **Robo-Picker is the regression guard.** The Gate 3 fixture ($1,112,500) in `lib/__tests__/financial-calculator.test.ts` must stay, and every ECV function needs a case that matches it.
- **Derived values are never edited by hand.** Stored PV, ECV and PI are re-derived on load and after every edit.

## Architecture rules

- **One way to save.** Slices load and save only through the DAL (`lib/dal.ts`). A project changes only through `updateProject` or `editProject` (`store/prism-project-write.ts`), which apply `settleProject` (`lib/project-lifecycle.ts`). Other records go through `persist()`. Lint stops slices from touching localStorage.
- **`lib/` is pure.** No side effects, and no imports from `store/` or `components/` (lint-enforced; `lib/shared-data-client.ts` is the one exception). Feature-local helpers live with the feature, as `components/prism/canvas-validation.ts` does.
- **Types and schemas together.** Every interface in `types/` has a Zod schema in the same file. Parse unknown data once, at the DAL boundary, and pass typed values inward.
- **Store.** One slice per file in `store/`. Mutate only inside Immer producers. Select with `useShallow` when a selector returns a new object or array.
- **CSP.** `proxy.ts` (Next 16's name for middleware) sends a nonce CSP, which needs every page rendered per request. `app/layout.tsx` reads the nonce for that reason, so keep it.
- **DB mode** (Drizzle + libsql, Better Auth) is experimental; `docs/self-hosting.md` lists what works. localStorage mode is the default and the one to keep working. A schema change needs a migration in `drizzle/` (`npx drizzle-kit generate`), applied with `npm run db:migrate`. When drizzle-kit rebuilds a SQLite table, its `INSERT ... SELECT` reads the new column names from the old table: check it by migrating a copy of an older database (`drizzle/0001_better_auth_1_7.sql` shows the fix). Better Auth answers 500 on the first auth request when its tables don't match.

## UI rules

- **No sliders** for 1-10 judgments: use a discrete button group (report 13; lint rejects `Slider` and range inputs).
- **Never color alone.** Every status needs a color and an icon. Run `vitest-axe` in component tests; WCAG AA is the floor.
- **Charts start gray** and use color to highlight what matters, with at most 4-5 hues. Check amber (#F59E0B) contrast on light and dark backgrounds.
- **No taglines, helper text or secondary labels.** If a screen needs them to make sense, fix the layout.
- **Tailwind 4 `space-y`** puts `margin-bottom` on every child but the last. An inline child loses its gap, a child's own `mt-*` adds to it, its `mb-*` replaces it, and a hidden last child leaves a gap below. For new layouts use `flex`/`grid` with `gap`. Theme tokens live in `app/globals.css` (there is no `tailwind.config`).

## Code rules

- TypeScript strict. No `as any`, no `@ts-ignore`, and `@ts-expect-error` only in tests (lint-enforced).
- `npm run typecheck` runs TypeScript 7 (`@typescript/native`). The `typescript` package is an alias for the TypeScript 6 API, which typescript-eslint and `next build` still need; don't replace it with `typescript@7`.
- A new environment variable goes in `env.d.ts` before the code reads it; TypeScript rejects undeclared `process.env.NAME`. Write `process.env.NAME`, not brackets: it is the form Next documents as inlined for `NEXT_PUBLIC_*`.
- Smallest change that works. Reuse what exists; don't add an abstraction until two live callers need it.
- `try`/`catch` only where you can handle or report the error. Never silence one to make it go away.
- Fix bugs at the cause. Reproduce the bug first, then rerun the same steps after the fix.

## Dependencies

Bundled code must be MIT-compatible: MIT, ISC, BSD, Apache-2.0, Unlicense or CC0. GPL, AGPL, statically linked LGPL and CC-BY-NC are out. Check with `npm view <pkg> license`, and log each decision in `docs/architecture/dependency-audit.md`. Known rejections: shepherd.js (AGPL, so the tour uses driver.js), glpk.js (GPL, so the optimizer uses yalps), and jest-axe (the project uses vitest-axe). Lint rejects them.

## Must never happen

- **Report 09 is never committed.** It is gitignored. Before every commit, run `git status --short | grep 09-competitive` and expect no output.
- **Trademarks.** "Stage-Gate" is a registered trademark: write "stage-gate process" in lowercase, and keep it out of product names. ITONICS sells "ITONICS Prism"; never imply any link to it.
- **Secrets** (`.env*`, auth secrets, database URLs) stay out of the repo and out of logs.

## Key fields

| Field | Meaning | Common mistake |
|-|-|-|
| `gateNumber` | Current gate, 1-5; picks the ECV formula | Using the stage instead |
| `probabilityCommercialSuccess` | Pc | Confusing it with Ps |
| `probabilityOverallSuccess` | Ps = Pc × Pt, derived | Setting it directly |
| `resourcesRemaining` | Investment still to be made | Using the total budget |
| `processVariant` | full, lite, xpress or td | Omitting it: gate criteria differ |
| `trackType` | commercial or technology-development | Forgetting TD gates differ |
| `trl` | Technology Readiness Level, 1-9 | Storing it as a string |

## Workflow

- Conventional commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`), on a feature branch off `main`.
- When a change alters behavior, ownership or a rule here, update this file or the linked doc in the same change. `npm run lint:docs` fails when a current doc names a path that doesn't exist.
- Tracker-driven runs (Symphony and Linear): `WORKFLOW.md`, `docs/agent-harness.md`, `docs/symphony.md`. Run `npm run harness:workflow` after editing them, and `npm run harness:doctor` to check the local tools.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
