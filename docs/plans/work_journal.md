# PrismOS — Work Journal

---

## Project Goal

Build **PrismOS**, a free, open-source (MIT) innovation portfolio management platform based on Bob Cooper's published NPD frameworks — primarily PRISM, ECV, and related Stage-Gate portfolio tools. Forked from `pic-innovationos`, merging the best of `AI-PRISM` and `InnovationOS-Demo`.

**Immediate goal**: Deploy a polished demo to send to Bob Cooper and post on LinkedIn.
**Long-term goal**: Establish as the go-to open-source innovation portfolio tool.

---

## Current Status: Planning Complete

**Date**: 2026-03-24

### Completed
- [x] Iterative spec brainstorming (16 questions, all answered)
- [x] Research agent: Bob Cooper papers — PRISM details, 9 feature opportunities, math gaps identified
- [x] Research agent: Innovation/DataViz/Productivity books — Schwabish, McKinsey, ITONICS insights
- [x] Research agent: AI-PRISM codebase audit — tech stack, features, gaps documented
- [x] Research agent: pic-innovationos codebase audit — full portfolio platform, Turso, Clerk, 14 views
- [x] Research agent: InnovationOS-Demo codebase audit — 132 components, risk matrix, Gantt, CSV
- [x] Developer specification written (`spec.md` v1.1.0)
- [x] Implementation plan written (`prompt_plan.md` — 18 prompts across 5 layers + 3 phases)
- [x] 13 research reports completed (328 KB in `docs/research/`)
- [x] Spec amended with research findings (gate-specific ECV, TRL, discrete buttons, visx, shepherd.js)
- [x] Project folder strategy confirmed: fork pic-innovationos → `dyad-apps/prismos/`, move docs

### Research Library (13 reports, 328 KB)
| # | Report | KB | Key Finding |
|-|-|-|-|
| 01 | PRISM Scoring Model | 18 | 20 sub-factors confirmed; 16 calibration data points for Ps lookup table |
| 02 | ECV & Financial Models | 14 | Gate-specific ECV formulas (G2-G5); Tech Probability = 9.0 × Mean + 5.5 |
| 03 | Stage-Gate Process | 15 | 5 generations; 3 scalable versions; gates with teeth 3-layer architecture |
| 04 | Portfolio Management | 16 | IRI benchmarks; McKinsey RDP/NPM quadrants; gridlock detection algorithm |
| 05 | AI in NPD | 16 | RAPID 4-stage process; 10-run protocol; SPARK scorecard |
| 06 | DataViz Best Practices | 19 | Schwabish 5 guidelines; Recharts implementation checklist; WCAG AA |
| 07 | Innovation Frameworks | 21 | ISO 56002 clause map; 20 innovation KPIs; TRL scale |
| 08 | NPD Success Factors | 34 | 8 drivers ranked by effect size; P&G SIMPL; VoC method effectiveness |
| 09 | Competitive Landscape | 32 | 16 tools profiled; no OSS exists; $50K+ price gap; ITONICS Prism naming |
| 10 | Academic Literature | 25 | 16 seminal works; RL portfolio optimization; PDMA BoK 7 domains |
| 11 | Consulting Reports | 34 | 10 firms; BCG 100-point scale; IRI Value Pyramid; spending ≠ performance |
| 12 | Framework Gap Analysis | 19 | 12 frameworks assessed; TRL/JTBD/Design Thinking must-haves identified |
| 13 | UI/UX Patterns | 30 | Discrete buttons > sliders; visx for bubble chart; shepherd.js for tour |

### Key Decisions
| Decision | Choice | Rationale |
|-|-|-|
| Architecture | Fork pic-innovationos → `prismos/` | Strongest base: Next.js 15, Turso, Clerk, repo abstraction, tests |
| Naming | PrismOS | References Cooper's PRISM without using his name; "OS" signals platform |
| Scope | Full portfolio platform, all FOSS | No tier gating; tier architecture in code for future optionality |
| AI integration | Prompt-only (v1) | Zero API cost, BYOK on roadmap |
| Database | localStorage default, Turso opt-in | Zero-friction for demo; cloud-ready for self-hosters |
| Deployment | Vercel + localStorage | No-account experience for Cooper/LinkedIn visitors |
| Design | Warm executive | Navy/slate + amber accents; boardroom-ready aesthetic |
| License | MIT | Maximum virality and community goodwill |
| Demo data | Cooper's published case studies | Ultimate credibility when messaging Cooper |
| Ps formula | Configurable (lookup default) + transparent disclaimer | 16-point calibration table from published data |
| Onboarding | Landing page + guided tour (shepherd.js) | Landing for LinkedIn, tour for Cooper click-through |
| Scoring UI | Discrete 1-10 buttons (not sliders) | Research shows sliders degrade accuracy for precise scoring |
| Bubble chart | @visx/zoom + @visx/shape | Signature view needs D3-level zoom/pan control |
| ECV model | Gate-specific formulas (G1-G5) | Cooper 2023 specifies different formulas per gate |

### Spec Amendments Applied (v1.1.0)
1. Added `gateNumber`, `trl`, `vocEvidenceNotes` fields to Project model
2. Added `validationCost`, `feasibilityCost`, three-factor probability decomposition (Pd, Pv, Pc) to Financials
3. Added gate-specific ECV formulas (G2-G5) to Section 5.2
4. Added Section 5.9 (Complementary Frameworks) and Section 5.10 (Technical Probability Scoring)
5. Added UI amendments: discrete buttons, visx, shepherd.js, mobile bubble→list, URL filter state, dark mode rules
6. Added ITONICS Prism naming awareness note
7. Added `resourcesRemaining` + unit to Financials (PI uses remaining, not total)

### Review Board Results (8 reviews, all unanimous NEEDS WORK — all fixable)
See `docs/reviews/` for full reports. 23 issues found, all resolved:
- 5 P0 fixes applied (Gate 2 ECV formula, Ps default, Prompt 5.3 sliders→buttons, competitive report gitignore, Cooper email note)
- 18 P1 fixes applied (Phase 1 scope tightened, design tokens, Zod v3, processVariant/trackType fields, resource ledger, Pc/Ps disambiguation, visx/nuqs/shepherd.js/jest-axe added, Robo-Picker test fixture, PI naming, tour opt-in, mobile touch targets, amber accessibility)
- 5 P2 items added to Phase 2/3 roadmap (decision surface, IndexedDB, next-intl defer, CONTRIBUTING.md, OKR module)

### Next Steps (Pre-Implementation Human Actions)
- [ ] Draft Cooper outreach email (math-validation request framing)
- [ ] Run USPTO/EU IPO Class 42 trademark search for "PrismOS"
- [ ] Decide: send Cooper email before or after Phase 1 ships?

### Next Steps (Implementation)
- [x] Prompt 1.1: Fork + scaffold — COMPLETE (2026-03-24)
- [ ] Prompt 1.2: Layer 1 — Data & Types (PrismOS data model)

---

## Session Log: 2026-03-24 — Fork + Scaffold (Prompt 1.1)

**Status: Layer 1: Data & Types — In Progress**

### What Was Done

Forked `pic-innovationos` to `C:\Users\jswanson\dyad-apps\prismos\` as a clean scaffold for PrismOS. This is Prompt 1.1 of the 18-prompt implementation plan.

### What Was Removed (PIC-Specific Domains)

| Domain | Files Deleted | Reason |
|-|-|-|
| Bayh-Dole / IP disclosure | `types/ip-disclosure.ts`, `store/ip-slice.ts`, `components/ip/` (full dir), `app/ip/` | PIC federal grant compliance, not relevant to PRISM portfolio |
| Regional assets | `types/regional-asset.ts`, `store/asset-map-slice.ts`, `components/assets/` (full dir), `app/assets/` | Physical infrastructure tracking for PIC |
| Membership / Revenue | `types/membership.ts`, `store/revenue-slice.ts`, `components/revenue/` (full dir), `app/revenue/` | PIC membership governance |
| Cost-share ledger | `store/cost-share-slice.ts`, `components/cost-share/` (full dir) | EDA grant compliance specific to PIC |
| Workforce placements | `types/workforce.ts`, `store/workforce-slice.ts`, `components/workforce/` (full dir), `app/workforce/` | PIC workforce development program |
| PIC logos/branding | Removed from Header, Sidebar, HealthStrip | App renamed PrismOS |
| 6 store test files | `store/__tests__/` (ip, asset-map, cost-share, revenue, workforce slice tests) | Slices deleted |

### What Was Kept

All core architecture preserved:
- App Router structure (15 routes: dashboard, pipeline, risk, impact, governance, reports, partners, ideas, funding/pipeline, settings, sign-in/up, reference group)
- Repository abstraction: `createRepo()`, localStorage, Turso — reduced from 13 collections to 7
- Zustand slice pattern + Immer: 10 slices kept (project, portfolio, prism, ideas, filter, fundingPipeline, impact, gateDecision, governance, partner)
- Zod schema pattern throughout
- Clerk auth integration (optional)
- Vitest configuration (17 suites, 193 tests)
- All shadcn/ui components
- Recharts wrappers
- Ideas pipeline (types, components, store)
- Project lifecycle (stages, tasks, risks, milestones, gate decisions)
- PRISM evaluation drawer (6-scenario, multi-rater)
- Dashboard (KPI cards, stage funnel, sector distribution, TRL heatmap)
- Governance calendar + meeting prep
- Impact ledger
- Funding pipeline (kanban)
- Partner ecosystem

### Files Updated (Key)

| File | Change |
|-|-|
| `package.json` | name→prismos, license→MIT, author→John Swanson, next→^15.5.9 (CVE fix) |
| `.gitignore` | Added `docs/research/09-competitive-landscape.md` and `docs/reviews/` |
| `store/index.ts` | Removed 5 PIC slices from AppStore type and create() call |
| `repo/types.ts` | Removed 6 PIC collections from Repository interface |
| `repo/local-storage.ts` | Removed 6 PIC collections; renamed keys from `pic-ios-*` to `prismos-*` |
| `repo/turso-actions.ts` | Removed 6 PIC collections from TABLE_CONFIG |
| `repo/turso-repo.ts` | Removed 6 PIC collections |
| `repo/schema.sql` | 13 tables → 7 tables |
| `data/seed.ts` | Removed 6 PIC collections from SEED_DATA |
| `components/providers/StoreProvider.tsx` | Removed 6 PIC collections from hydration |
| `components/shared/Sidebar.tsx` | Removed workforce/ip/assets/revenue from nav; PIC branding → PrismOS |
| `components/shared/Header.tsx` | Removed PIC logo images; title → PrismOS |
| `components/shared/HealthStrip.tsx` | Removed regionalAssets dependency |
| `components/reference/funding-page-client.tsx` | Removed cost-share components; simplified to funding sources only |
| `components/governance/meeting-prep.tsx` | Removed membershipRecords dependency |
| `components/risk/kpi-tracker.tsx` | Removed workforcePlacements dependency |
| `components/partners/partner-detail-drawer.tsx` | Removed workforce/membership/revenue dependencies |
| `components/reports/reports-page-client.tsx` | Removed 6 PIC collections from context |
| `lib/report-data-assembler.ts` | Removed PIC-specific data sources (workforce, cost-share, ip, assets, membership, revenue) |
| `lib/report-templates.ts` | Removed EDA federal + Annual IP templates; replaced with generic portfolio templates |
| `app/layout.tsx` | Updated metadata title/description for PrismOS |
| `types/index.ts` | Removed 5 deleted type exports |

### Docs Copied from AI-PRISM

- `docs/research/` — 13 research reports (328 KB total; report 09 gitignored)
- `docs/plans/` — spec.md, work_journal.md, prompt_plan.md, CLAUDE.md
- `CLAUDE.md` (root) — agent guide copied from AI-PRISM docs/plans/CLAUDE.md

### Build & Test Results

- `npm run build`: **0 TypeScript errors**, 15 routes compiled
- `npm run test`: **17 suites, 193 tests, all passing**
- Next.js version: 15.5.12 (CVE-2025-66478 patched)
- Initial commit: `b3a8d29` (295 files)

### Issues Encountered & Fixed

1. **node_modules removal** — PowerShell `Remove-Item` failed on lucide-react (too many nested files). Used `cmd /c "rmdir /s /q"` instead.
2. **layout.tsx apostrophe** — `sed` couldn't replace single-quoted string with apostrophe. Fixed by changing string delimiter to double quotes.
3. **turso-actions.ts** — Still imported deleted types after turso-repo.ts was updated. Required separate rewrite.
4. **HealthStrip** — Had a `regionalAssets` store dependency that caused TypeScript error. Simplified to remove Facility indicator.
5. **meeting-prep.tsx** — Referenced `membershipRecords` from deleted slice. Replaced with hardcoded 0.
6. **kpi-tracker.tsx** — Referenced `workforcePlacements`. Removed; KPI now driven by impact entries only.
7. **partner-detail-drawer.tsx** — Referenced 3 deleted slices. Rewritten to remove workforce/membership/revenue tabs.
8. **funding-page-client.tsx** — Entire cost-share section referenced deleted components. Simplified to funding sources display only.
9. **report-data-assembler.ts + report-templates.ts** — Multiple PIC-specific data sources. Both rewritten to remove EDA/workforce/IP/assets/membership/revenue data sources.

### Remaining PIC Seed Data (Not a Build Error)

The seed files (`seed-portfolio-config.ts`, `seed-projects.ts`) still contain PIC-specific data (GAC, Greater Akron Chamber, real project names). This is expected — the seed data will be replaced with Cooper's published case study data in a later prompt. Not a build issue, just cosmetic.

### Note: Next.js Version

`npm install` resolved to `15.5.12` (beyond the requested `^15.5.9` minimum). This is acceptable — both patch CVE-2025-66478.
