# PrismOS — AI Agent Guide

> Free, open-source innovation portfolio management platform based on Bob Cooper's published NPD frameworks.
> Fork of `pic-innovationos`. MIT license.

---

## Project Overview

PrismOS is a Next.js 15 App Router application implementing Cooper's PRISM, ECV, Stage-Gate, and related portfolio frameworks as interactive, interconnected tools. The immediate goal is a polished demo for Bob Cooper and LinkedIn; the long-term goal is the definitive open-source innovation portfolio platform.

**Workflow guide**: `AGENTS.md` defines agent workflow, scope control, delegation, and documentation-update rules. This file remains the source of truth for architecture, domain, and coding constraints.

**Codebase**: Fork of `pic-innovationos` — structure, patterns, and conventions from that project apply here unless this file says otherwise.

**Docs**: `docs/plans/spec-v3.md` is the authoritative spec (Phase 3). See also spec-v2.md (Phase 2). `docs/plans/work_journal_v2.md` has key decisions. Phase 1 journal archived to docs/plans/archive/. `docs/plans/prompt_plan.md` is the 18-prompt implementation plan.

**Research Knowledge Base**: `docs/research/index.md` is the entry point — read it FIRST when answering research questions. 29 reports, 11 wiki entity pages, ~82 source files (treat `index.md` as canonical for current counts). See "Research Knowledge Base" section below for navigation rules.

---

## Tech Stack

| Layer | Technology | Notes |
|-|-|-|
| Framework | Next.js 15 (App Router) | SSR + file-based routing |
| Language | TypeScript 5.8+ strict | `"strict": true` in tsconfig — no exceptions |
| State | Zustand 5 + Immer | Slice pattern, shallow selectors |
| UI | shadcn/ui (Radix base) + Tailwind 3.x | Tailwind v3 — v4 migration deferred |
| Charts | Recharts 3 (all charts) | visx deferred to Phase 3 for advanced zoom/pan |
| URL State | nuqs | Filter state in URL for bookmark/share |
| Tour | driver.js (NOT shepherd.js — AGPL license conflict) | Opt-in guided tour, not auto-launch |
| Validation | Zod 4 | Moved off 3.x because 3.x has an unfixed high-severity advisory |
| Forms | React Hook Form + @hookform/resolvers | Standard across all forms |
| Icons | Lucide React | Only icon library |
| Notifications | Sonner | Toast notifications |
| Testing | Vitest + React Testing Library + vitest-axe | vitest-axe for WCAG AA verification (NOT jest-axe — project uses Vitest) |
| Persistence (default) | localStorage | Zero-infrastructure, works offline |
| Persistence (opt-in) | Drizzle ORM + `@libsql/client` | SQLite file or Turso; DAL abstraction with API route intermediaries |
| Auth (opt-in) | Better Auth + `@better-auth/passkey` | Self-hosted, passkeys, TOTP 2FA, invite-only sign-up |
| Deployment | Vercel | Free tier, zero-config |

---

## Architecture Conventions

### Data Access Layer

```
Component → Zustand slice → persist() → DAL → (localStorage | API route → Drizzle)
```

The data-access layer (DAL, interface in `lib/dal.ts`) is the only way PrismOS slices save or load data. Slices call `persist()` from `store/prism-project-write.ts` and never touch localStorage themselves. A slice changes a stored project only through `updateProject` (or `editProject` inside its own producer) from the same file. Both apply `settleProject` from `lib/project-lifecycle.ts`: a stage change moves the gate, financials are re-derived, and `updatedAt` is stamped. Implementations: `dal-client.ts` (localStorage, the default and the only code that writes the shared keys), `dal-api.ts` (API route proxy for DB mode), `dal-server.ts` (Drizzle/libsql). `StoreProvider` installs one with `setDAL()` before any load. The `@libsql/client` cannot run in the browser, so DB-mode client code calls Next.js API routes (`app/api/dal/`) which wrap the server DAL.

### Zustand Slice Pattern

- One file per slice in `store/`
- All mutations go through Immer producers — never mutate state directly
- Selectors use `shallow` from `zustand/shallow` to prevent unnecessary re-renders
- Slice files export both the slice creator and typed selectors

```typescript
// Good
const projects = useProjectStore(s => s.projects, shallow);

// Bad — creates new array reference on every render
const projects = useProjectStore(s => [...s.projects]);
```

### Pure Calculation Functions

All financial formulas and scoring math live in `lib/` as pure functions:
- No side effects, no imports of store or DAL
- Every function that implements a Cooper formula must cite the source paper in JSDoc
- Fully unit-testable without DOM setup

### Zod Schemas

Every TypeScript interface in `types/` must have a corresponding Zod schema in the same file. Pattern:

```typescript
export interface Project { ... }
export const ProjectSchema = z.object({ ... });
export type ProjectInput = z.infer<typeof ProjectSchema>;
```

Schemas are used at the DAL boundary: `safeParse` on every localStorage load and database read. Lazy evaluation (`z.lazy()`) for recursive types.

---

## File Organization

```
types/        TypeScript interfaces + Zod schemas (co-located)
lib/          Pure calculation functions + DAL implementations
store/        Zustand slices + DAL provider
db/           Drizzle schema, client, migrations, seed
components/
  auth/       Sign-in, sign-up, MFA, passkey, user menu, auth guard
  ui/         shadcn/ui primitives (generated, minimal custom edits)
  shared/     AppShell, Header, Sidebar
  dashboard/  Portfolio dashboard widgets
  pipeline/   Kanban, Grid, project cards
  prism/      PRISM evaluation drawer
  portfolio/  Bubble chart, strategic buckets, rankings
  gates/      GateReviewForm (record decisions) + GateReviewHistory; gate-health metrics live in lib/portfolio-analytics.ts (no dashboard component)
  ideas/      Ideas pipeline
  methodology/ Interactive methodology hub
  settings/   Settings tabs
  ...         (+ financials, post-launch, scenarios, project-detail, etc.)
data/         Demo data (Cooper case studies), constants (PRISM_CRITERIA, DEFAULT_PS_MODEL)
hooks/        Custom React hooks
app/          Next.js App Router pages + API routes
public/       Next.js static assets (logos, favicons, OG images)
scripts/      Setup and utility scripts
drizzle/      Generated migration SQL (committed to VCS)
e2e/          Playwright E2E tests
docs/
  research/
    index.md    READ THIS FIRST — catalog of all reports, wiki pages, and sources
    log.md      Append-only ingest chronology
    01-23       23 research reports (cross-referenced)
    wiki/       7 synthesized entity/concept pages (PRISM, ECV, Stage-Gate, etc.)
    sources/    45 individual source summaries backing the reports
  plans/        Specs, phase plans, prompt plans
  architecture/ ADRs, data model, persistence strategy
  reference/    Source code guide, UI patterns, formulas, seed map
  screenshots/  App screenshots for README/docs
```

---

## Research Knowledge Base

The `docs/research/` directory follows the [Karpathy LLM Wiki pattern](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) — a structured markdown knowledge base optimized for LLM navigation without vector databases.

### How to Navigate (agents MUST follow this)

1. **Start with `docs/research/index.md`** — scannable catalog of all reports, wiki pages, and sources organized by topic
2. **Check wiki pages first** for synthesized answers — `docs/research/wiki/` has 7 entity pages that combine findings from multiple reports
3. **Follow cross-references** — every report has a `## Related Reports` section linking to related topics
4. **Check `docs/research/log.md`** for ingest history if you need to know when research was added

### Structure

| Layer | Path | Purpose |
|-|-|-|
| Index | `research/index.md` | Entry point — read first to find relevant reports |
| Log | `research/log.md` | Append-only ingest chronology |
| Wiki | `research/wiki/*.md` | 7 synthesized entity pages (PRISM, ECV, Stage-Gate, portfolio optimization, competitive landscape, ISO compliance, auth security) |
| Reports | `research/01-23` | 23 detailed research reports with cross-references |
| Sources | `research/sources/*.md` | 45 individual source summaries backing the reports |

### Rules

- **Reports are reference material** — do not modify report content. You may append cross-references.
- **Wiki pages are living documents** — update them when new research is ingested or findings change.
- **When ingesting new research**: (1) save source to `sources/`, (2) write or update report, (3) add cross-references, (4) update relevant wiki pages, (5) update `index.md`, (6) append to `log.md`.
- **Report 09 must never be committed** — it is gitignored. Verify before every push.

---

## Coding Standards

### Code Philosophy

#### Locality of Behavior

- Keep related code close together rather than over-abstracting
- Code that relates to a process should be near that process
- Functions that serve as interfaces to data structures should live with those structures

#### Solve Today's Problems

- Deal with local problems that exist today
- Avoid excessive abstraction for hypothetical future problems

#### Minimal Abstraction

- Prefer simple function calls over complex inheritance hierarchies
- Just calling a function is cleaner than complex inheritance scenarios

#### Readability > Cleverness

- Code should be obvious and easy to follow
- Same structure in every file reduces cognitive load

### Scoring UI: No Sliders

Research (report 13) confirms sliders degrade scoring accuracy for precise 1-10 judgments. All scoring inputs must use **discrete button groups**:

```tsx
// Required pattern for any 1-10 score input
<ButtonGroup>
  {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
    <Button key={n} variant={score === n ? 'default' : 'outline'} onClick={() => setScore(n)}>
      {n}
    </Button>
  ))}
</ButtonGroup>
```

Never use `<Slider>` or `<input type="range">` for PRISM sub-factor scoring, gate criteria scoring, or any 1-10 judgment input.

### TypeScript

- No `as any` — ever
- No `@ts-ignore` — fix the type, do not suppress
- No `@ts-expect-error` except in test files where the test is explicitly checking invalid input
- `"strict": true` in tsconfig; all strict checks must pass

### Financial Formulas: Citation Required

Every function implementing a Cooper formula must have a JSDoc `@see` citing the source:

```typescript
/**
 * Expected Commercial Value at Gate 3.
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function calculateEcvGate3(s: number, ps: number, pc: number, pt: number, pd: number, c: number, v: number, d: number): number {
  // ECV = S × Ps - C × Pt - V × Pd - D
  return s * ps - c * pt - v * pd - d;
}
```

### Ps Model: Lookup Table Default

The default Ps model is the **lookup table** built from 11 directly-observed score/probability pairs in Cooper's published examples (RTM 2025), plus 2 extrapolated anchors (a 5% floor and a 95% ceiling) for edge clamping. It is defined in `data/constants.ts` as `DEFAULT_PS_MODEL`.

**Never use these deprecated linear coefficients**: `slope: 1.29, intercept: -27.61`. The correct OLS-fitted linear fallback is `slope: 1.2255, intercept: -22.56` (R²=0.9969), but both are superseded by the lookup table. See `docs/research/14-ps-reconstruction.md` for the full analysis.

The lookup model is a calibration approximation. The UI must always display this disclaimer near any Ps output:

> "Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed."

### Pc vs. Ps: Never Confuse These

This is the most dangerous data model error — it causes a 2× ECV error:

- **Ps** = overall probability of success = `Pc × Pt` = output of PRISM scoring
- **Pc** (also `Pcs`) = probability of commercial success *given* technical success — a separate input to ECV formulas

Never plug `prismCalculations.ps` into a field that expects `Pc`. The `ProjectFinancials` type has separate fields: `probabilityCommercialSuccess` (Pc) and `probabilityOverallSuccess` (Ps, derived).

### Gate-Specific ECV: Always Check `gateNumber`

The ECV formula changes at each gate. Before computing ECV, always dispatch on `project.gateNumber`:

| Gate | Formula |
|-|-|
| 5 | `ECV = S × Pc - C` |
| 4 | `ECV = S × Pc × Pv - C × Pv - V` |
| 3 | `ECV = S × Ps - C × Pt - V × Pd - D` |
| 2 | `ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F` |
| 1 | Too early — return null, display scorecard only |

Where: `Pt = Pd × Pv`, `Ps = Pc × Pt`

A single "standard ECV" calculation is wrong for this codebase. Use `calculateEcvForGate(project.gateNumber, financials)`.

### Accessibility: Color + Icon

Never encode status using color alone. Every status indicator requires both a color and an icon:

```tsx
// Required
<Badge className="bg-green-100 text-green-800">
  <CheckCircle className="h-3 w-3 mr-1" />
  On Track
</Badge>

// Forbidden — color only
<div className="w-3 h-3 rounded-full bg-green-500" />
```

Use `vitest-axe` in component tests to catch violations. WCAG AA minimum.

### Chart Design: Gray-First (Schwabish Principle)

From report 06: start with all series in gray, then use color to highlight the one series that matters. Applied to portfolio charts:

- Default state: gray or muted palette
- Hover/selection: full color highlight on the selected project
- Never use more than 4-5 distinct hues in a single chart
- Amber (#F59E0B) is the primary accent — verify it meets WCAG AA contrast on both white and dark backgrounds before use

### Productivity Index: Resources Remaining, Not Total

`PI = ECV / resourcesRemaining` — Cooper specifies investment *yet to be made*, not total budget. The `ProjectFinancials` interface has `resourcesRemaining` and `resourcesRemainingUnit` for exactly this reason. Never divide ECV by total dev cost.

---

## Testing Requirements

Coverage is non-negotiable for the math layer:

| Target | Minimum Coverage | Notes |
|-|-|-|
| `lib/` (calculators) | 100% | No exceptions — these are financial tools |
| `store/` (Zustand slices) | 85% | All mutation paths |
| `components/` | 70% | Interaction flows |
| Accessibility | vitest-axe | Every component with status encoding |

### Mandatory Test Fixture: Robo-Picker ECV

The "Robo-Picker" project from Cooper's published case data is the canonical ECV fixture. Any ECV calculator function must have a test case matching the Robo-Picker numbers. Do not delete or modify this fixture.

```typescript
// lib/__tests__/ecv.test.ts
describe('Robo-Picker ECV fixture (Cooper, 2025)', () => {
  it('matches published Gate 3 ECV', () => {
    // Populate from spec §5.2 calibration data
    // This test is the regression guard for all formula changes
  });
});
```

---

## Important Warnings

### Report 09 Must Never Be Committed

`docs/reviews/09-competitive-landscape.md` contains competitive intelligence that must not appear in the public repository. It is in `.gitignore`. Verify before every push:

```bash
git status --short | grep 09-competitive
```

If it appears, remove it immediately. Do not add it to any commit.

### "Stage-Gate" Trademark

"Stage-Gate" is a registered trademark of Stage-Gate International (Robert Cooper's company). Use it carefully in UI copy. Prefer "stage-gate process" (lowercase) in descriptive text, and avoid using it as a product name or in prominent marketing copy without legal review.

### ITONICS Prism Naming

ITONICS has a product called "ITONICS Prism." This is an established commercial product. Be aware of this in any marketing copy, README text, or naming decisions. PrismOS is differentiated by being open-source and Cooper-framework-specific, but do not imply any affiliation or confusion with ITONICS.

### Cooper's Ps Algorithm is Undisclosed

Cooper has not published the exact Ps conversion algorithm. The lookup table in `DEFAULT_PS_MODEL` is an approximation built from 11 directly-observed calibration data points plus 2 extrapolated edge anchors. This must always be clearly labeled in the UI and any documentation. Never present Ps as exact or as directly implementing Cooper's proprietary calculation.

---

## Key Data Model Fields

Fields that agents commonly get wrong:

| Field | Location | Meaning | Common Mistake |
|-|-|-|-|
| `gateNumber` | `Project` | Current gate (1-5); controls ECV formula | Using stage name instead; forgetting to check before ECV calc |
| `probabilityCommercialSuccess` | `ProjectFinancials` | Pc — market success given tech success | Confusing with `probabilityOverallSuccess` (Ps) |
| `probabilityOverallSuccess` | `ProjectFinancials` | Ps = Pc × Pt — derived, not input | Setting this directly instead of deriving it |
| `resourcesRemaining` | `ProjectFinancials` | Investment yet to be made | Using total budget for PI calculation |
| `processVariant` | `Project` | 'full' \| 'lite' \| 'xpress' \| 'td' | Omitting this field; gates/criteria differ per variant |
| `trackType` | `Project` | 'commercial' \| 'technology-development' | TD track has different gate criteria |
| `trl` | `Project` | Technology Readiness Level 1-9 | Storing as string instead of number |

---

## Naming Conventions

- **Components**: PascalCase, one per file (`ProjectCard.tsx`)
- **Store slices**: kebab-case (`project-slice.ts`)
- **Types**: PascalCase in `types/` (`Project.ts`)
- **Lib functions**: camelCase (`calculateEcvForGate.ts`)
- **Hooks**: `use` prefix (`useProjects.ts`)
- **Routes**: kebab-case (`/app/project-detail`)

---

## Dependency policy

PrismOS is MIT-licensed. Anything we link or bundle must be MIT-compatible: MIT, ISC, BSD-2/3, Apache-2.0, Unlicense, CC0. **Disallowed in the bundle**: GPL (any version), LGPL (when statically linked), AGPL, CC-BY-NC, source-available-not-OSI.

Before adding any new dependency, check `npm view <pkg> license`. If the answer surprises you, log it (and the rejection-or-adoption decision) in `docs/architecture/dependency-audit.md` so a future agent doesn't repeat the evaluation. Hard-won rejections like `shepherd.js` (AGPL) → `driver.js` (MIT) and `glpk.js` (GPL-3.0) → `yalps` (MIT) live in that ledger.

## Development Workflow

- Conventional commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`
- `npm run build` before pushing — zero TypeScript errors policy
- `npm run test` — Vitest; all tests must pass
- Feature branches off `main`
- Gitignore `docs/reviews/09-competitive-landscape.md` — verify before every PR

---

## PRISM Criteria Reference

7 criteria, 20 sub-factors total (Cooper, 2025). These are constants in `data/constants.ts`:

Sub-factor labels below mirror `types/prism-criteria.ts` exactly (the UI's source of truth). If a label needs to change, update the type file and this table together — research wiki pages also reference these names.

| ID | Criterion | Weight | Sub-factors (canonical names from types/prism-criteria.ts) |
|-|-|-|-|
| PA | Product Advantage | 2.8 | PA1 Unique superior product (4.0), PA2 Meets customer needs better (3.0), PA3 Offers value for money (3.0) |
| MA | Market Attractiveness | 1.8 | MA1 Large market potential (3.5), MA2 Growing market (3.5), MA3 Weak competition (3.0) |
| LMS | Leverages Marketing Strengths | 1.4 | LMS1 Distribution & sales force fit (4.0), LMS2 Brand & reputation leverage (3.0), LMS3 Customer relationship leverage (3.0) |
| LTS | Leverages Technological Strengths | 1.4 | LTS1 Technology & expertise fit (4.0), LTS2 Manufacturing/ops synergy (3.0), LTS3 IP & know-how leverage (3.0) |
| CNL | Customer Need Level | 1.4 | CNL1 Compelling unmet need (4.0), CNL2 Customer willingness to pay (3.0), CNL3 Urgency of need (3.0) |
| TF | Technical Feasibility | 0.8 | TF1 Technical gap is small (4.0), TF2 Proof of concept exists (3.0), TF3 Resources available (3.0) |
| EF | Environmental Factors | 0.4 | EF1 Regulatory/sustainability fit (5.0), EF2 Macro trend alignment (5.0) — **PrismOS scope extension over Cooper's narrower regulatory-only EF**; see types/prism-criteria.ts JSDoc |

The previous AI-PRISM codebase had 18 sub-factors across 6 criteria. PrismOS uses 20 sub-factors across 7 — reconcile any imported code accordingly.

---

## Shipped Features

### Phase 1+2

- **PRISM scoring** — 7 criteria, 20 sub-factors, individual + group mode
- **ECV** — gate-specific, 5 formulas (Gates 1–5)
- **Productivity Index**
- **Strategic Buckets** — target vs actual allocation
- **NPVI**
- **Ideas pipeline** — with promote-to-project
- **AI-PRISM workflow** — Canvas, Prompt Generator, AI Rater, Group Scoring, Debate Zones
- **Project editing** — edit mode toggle, status workflow, stage-gate linking, team editing, delete
- **Interactive methodology calculators** — PRISM, ECV Standard, ECV Gate, PI, NPVI
- **KaTeX formula rendering**
- **Dashboard filter pills**
- **Export** — CSV pipeline, PNG bubble chart
- **CSV/JSON import** with template
- **Playfair Display + Inter** font pairing
- **Dark mode**
- **Accessibility** — skip-to-content, focus management, color+icon encoding

### Phase 3: Valuation Models (v0.3.x)

- **Fuzzy Pay-Off per-project** — FPOM tab in financial modeling view with triangle viz, ROV, success factor, possibilistic mean, uncertainty flags. Data persisted on `ProjectFinancials.fuzzyPayoff`.
- **Monte Carlo ECV simulation** — MC tab with distribution config (triangular/uniform) per probability input, 10K-iteration simulation, histogram with P10/P50/P90 reference lines, summary stats. Stored as `ProjectFinancials.monteCarlo`.
- **Scenario planning sandbox** — `/scenarios` page with project checklist, greedy-by-PI optimizer (with fill pass), live KPI cards, innovation balance chart, delta badges vs baseline. Saved scenarios persist.
- **Post-launch value realization** — review form for post-launch projects comparing projected vs actual revenue/cost/timeline, variance cards, reviewer name, lessons learned. Portfolio-level value realization dashboard with hit rate and average variances.
- **57 new unit tests** — 100% coverage on `lib/monte-carlo.ts`, `lib/scenario-engine.ts`, `lib/value-realization.ts`

### Phase 2 — Batch B-1: Stage-Gated Canvas Validation (2026-04-25)

- **Stage-gated canvas warnings** — non-blocking AlertCircle/CheckCircle indicators on `ProjectCanvas` for missing required fields per current gate. Pre-decision warning banner on `GateReviewForm`. Ambient "Brief incomplete (X/Y)" / "Brief complete" badge on `ProjectDetailView` near `GateReviewsSection`.
- **Validator location**: `components/prism/canvas-validation.ts` (feature-local per AGENTS.md). NOT in `lib/` — `lib/` is reserved for Cooper formulas with citations. Future feature-local validators should follow this convention.
- **Scope** (post-B-1.5): All 4 supported `(track, variant)` combos: `commercial-full` (5 gates), `commercial-lite` (3 gates compressed), `commercial-xpress` (1 gate minimal), `td` (4 tech-first gates). Invalid combos (e.g. `commercial+td`, `technology-development+full`) return `scope: 'unsupported'` and render no warnings. Variant gate tables are PrismOS interpretations of Cooper's Stage-Gate compression scheme — Cooper has not published definitive per-variant requirement tables.
- **Validator signature**: `getCanvasCompletionStatus(project: PrismProject, gateNumber: number)` — takes the whole project (NOT just `project.canvas`) because Gate 1's required fields (`name` + `description`) live on PrismProject. Pass `project.gateNumber` explicitly so warnings track the *current* gate, not max-reached (downgrade case).
- **45 new tests** — 32 validator unit tests, 7 ProjectCanvas component tests, 6 GateReviewForm tests, 3 ProjectDetailView tests. All vitest-axe-clean.
