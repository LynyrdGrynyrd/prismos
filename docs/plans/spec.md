# PrismOS — Developer Specification

> **Version**: 1.1.0-draft (amended with research findings)
> **Date**: 2026-03-24
> **Author**: John Swanson
> **Status**: Planning — not yet in development
> **Project folder**: `C:\Users\jswanson\dyad-apps\prismos` (fork pic-innovationos; move docs from AI-PRISM)

---

## 1. Executive Summary

PrismOS is a free, open-source (MIT) innovation portfolio management platform based on Bob Cooper's published NPD frameworks — primarily PRISM (Product Risk and Innovation Success Model, 2025), Expected Commercial Value (ECV), and related Stage-Gate portfolio tools.

**Dual purpose**: (1) real portfolio decision-making for R&D directors and innovation managers, (2) educational showcase demonstrating Cooper's frameworks as interactive software.

**Origin**: Fork of `pic-innovationos` (Next.js 15 App Router), merging the best scoring UX from `AI-PRISM` (React/Vite SPA) and portfolio views from `InnovationOS-Demo` (React/Vite SPA).

---

## 2. Goals & Non-Goals

### Goals
- Implement all major Cooper frameworks as interactive, interconnected tools
- Pre-loaded sample portfolio from Cooper's published case data
- Zero-friction deployment: Vercel + localStorage, no account required
- Impress Bob Cooper with a working implementation of his published ideas
- Generate LinkedIn engagement as a portfolio piece
- Clean architecture supporting optional Turso + Clerk for self-hosters

### Non-Goals (v1)
- No BYOK AI integration (roadmap only — prompt generation + clipboard for v1)
- No real-time collaboration (no WebSocket/multiplayer)
- No payment processing or subscription management
- No custom branding/white-labeling
- No mobile-native app (responsive PWA only)

---

## 3. Architecture

### 3.1 Tech Stack

| Layer | Technology | Rationale |
|-|-|-|
| Framework | Next.js 15 (App Router) | SSR, file-based routing, Vercel-native. Already proven in pic-innovationos |
| Language | TypeScript 5.8+ (strict) | Type safety across data model and UI |
| State | Zustand 5 + Immer | Proven in all three predecessor projects |
| UI Components | shadcn/ui (Radix base) + custom | Accessible, composable, already built |
| Styling | Tailwind CSS 3.x (fork uses v3; v4 migration deferred) | Utility-first, design token support |
| Charts | Recharts 3 + @visx/zoom + @visx/shape (bubble chart only) | Recharts for most; visx for D3-level zoom/pan on portfolio scatter |
| URL State | nuqs | Filter state in URL for bookmark/share (executive workflow) |
| Tour | driver.js (NOT shepherd.js — shepherd is AGPL; driver.js is MIT) | Lightweight guided tour (opt-in, not auto-launch) |
| Validation | Zod 3.x (NOT v4 — breaking API changes; fork uses v3) | Runtime + compile-time type safety |
| Forms | React Hook Form | Proven in InnovationOS-Demo |
| Icons | Lucide React | Consistent across all three projects |
| Notifications | Sonner | Already in AI-PRISM |
| Testing | Vitest + React Testing Library + vitest-axe (NOT jest-axe — project uses Vitest) | Already configured in pic-innovationos (24 suites); vitest-axe for WCAG verification |
| Persistence (default) | localStorage | Zero-infrastructure, works offline, PWA-compatible |
| Persistence (opt-in) | Turso (libSQL) via `@libsql/client` | Edge-deployed SQLite, repo abstraction already built |
| Auth (opt-in) | Clerk | Org support, free 10K MAU, already integrated in pic-innovationos |
| Deployment | Vercel | Free tier, zero-config for Next.js |
| Analytics | Vercel Analytics | Privacy-friendly, free tier |
| i18n | next-intl (scaffolded) | English-only for v1, structure for future localization |
| PWA | next-pwa or service worker | Installable, offline-capable |

### 3.2 Repository Abstraction

Forked from pic-innovationos's proven pattern:

```typescript
// Factory: createRepo() checks NEXT_PUBLIC_USE_TURSO flag
// Defaults to localStorage, swaps to Turso if enabled
// Interface: common CRUD operations across all collections
// No SQL strings in components — all data flows through Zustand slices → repo abstraction
```

### 3.3 Routing Structure

```
/                        → Landing page (hero, features, Cooper attribution)
/app                     → Portfolio dashboard (KPI cards, stage funnel, charts)
/app/projects            → Pipeline view (kanban + grid, stage transitions)
/app/projects/[id]       → Project detail + PRISM scoring + financials
/app/portfolio           → Bubble chart, strategic buckets, rankings
/app/gates               → Gate health dashboard (must-meet + should-meet)
/app/ideas               → Ideas pipeline (submit → score → promote)
/app/methodology         → Interactive methodology hub (8 frameworks)
/app/settings            → Portfolio config, Ps model, import/export
```

### 3.4 Feature Tier Architecture

All features are unlocked (FOSS). The tier flag exists in code for future use:

```typescript
type UserTier = 'free' | 'pro';
// Default: 'free' with all features enabled
// Config: NEXT_PUBLIC_FEATURE_TIER env var (defaults to 'free')
// Components check tier via useTier() hook — currently always returns full access
```

---

## 4. Data Model

### 4.1 Core Entities

```typescript
// Portfolio (top-level container)
interface Portfolio {
  id: string;
  name: string;
  description: string;
  createdAt: string; // ISO 8601
  updatedAt: string;
  strategicBuckets: StrategicBucket[];
  settings: PortfolioSettings;
}

// Project (within a portfolio)
interface Project {
  id: string;
  portfolioId: string;
  name: string;
  description: string;
  stage: StageGateStage; // 'discovery' | 'scoping' | 'business-case' | 'development' | 'testing' | 'launch' | 'post-launch'
  gateNumber: number; // 1-5 — determines which ECV formula applies (Amendment: report 02)
  innovationType: InnovationType; // 'incremental' | 'adjacent' | 'transformational' | 'radical'
  status: ProjectStatus; // 'active' | 'on-hold' | 'killed' | 'completed' | 'red-flag' (Amendment: domain expert R2 — Cooper's between-gate escalation protocol)
  trl: number; // 1-9 Technology Readiness Level (Amendment: report 12 — low-cost must-have)
  processVariant: 'full' | 'lite' | 'xpress' | 'td'; // Stage-Gate version (Amendment: domain expert review)
  trackType: 'commercial' | 'technology-development'; // TD track has different gates/criteria (Amendment: domain expert review)
  sponsor: string;
  lead: string;
  team: TeamMember[];
  stakeholders: Stakeholder[];
  vocEvidenceNotes?: string; // VoC evidence backing PRISM Criterion 5 scores (Amendment: report 12)
  // PRISM
  prismEvaluations: PrismEvaluation[];
  // Financials
  financials: ProjectFinancials;
  // Gate tracking
  gateDecisions: GateDecision[];
  // Metadata
  tags: string[];
  createdAt: string;
  updatedAt: string;
  archivedAt?: string;
}

// Previously undefined types (Amendment: architect review)
interface TeamMember {
  id: string;
  name: string;
  role: string; // e.g., "Project Leader", "R&D Engineer", "Marketing Lead"
  allocationPercent: number; // 0-100, how much of their time is on this project
}

interface Stakeholder {
  id: string;
  name: string;
  role: string;
  influence: 'high' | 'medium' | 'low';
}

interface PortfolioSettings {
  defaultDiscountRate: number; // risk-free rate per Cooper
  npviLookbackYears: number; // default 5
  psModel: PsModelConfig;
  strategicBuckets: StrategicBucket[];
  gateTemplates: Record<number, { mustMeet: string[]; shouldMeet: string[] }>; // per gate number
}

// PRISM Evaluation
interface PrismEvaluation {
  id: string;
  projectId: string;
  name: string; // scenario name
  mode: 'individual' | 'group';
  raters: Rater[];
  calculations: PrismCalculations;
  createdAt: string;
  updatedAt: string;
}

interface Rater {
  id: string;
  name: string;
  scores: CriterionScore[]; // 7 criteria × sub-factors
}

interface CriterionScore {
  criterionId: string;
  subFactorScores: { subFactorId: string; score: number }[]; // 0-10
}

// PRISM Calculations (derived)
interface PrismCalculations {
  mainScores: Record<string, number>; // per-criterion weighted averages
  totalScore: number; // 0-100
  ps: number; // probability of success (0-100%)
  psModel: PsModelType; // which model was used
  groupStats?: {
    standardDeviations: Record<string, number>;
    debateZones: string[]; // criterion IDs where σ > 1.5
  };
}

// Financial modeling
interface ProjectFinancials {
  devCost: number; // D
  commercializationCost: number; // C
  validationCost: number; // V — Testing & Validation cost (Amendment: report 02 — gate-specific ECV)
  feasibilityCost: number; // F — Feasibility/Scoping cost (Amendment: report 02)
  discountRate: number; // for PV calculation — use risk-free rate per Cooper (Amendment: report 02)
  cashFlows: { year: number; amount: number }[];
  // ECV probability inputs (Amendment: report 02 — three-factor decomposition)
  // CRITICAL: Pc ≠ Ps. PRISM outputs Ps (overall). ECV gate formulas need Pc (commercial only).
  // Never plug PRISM Ps into a Pc slot — that's a 2x ECV error. (Amendment: QA review)
  probabilityFeasibilitySuccess: number; // Pf (0-1) — Stage 2 feasibility success (required for Gate 2 ECV; Red Team R2)
  probabilityDevelopmentSuccess: number; // Pd (0-1) — Stage 3 success probability
  probabilityValidationSuccess: number; // Pv (0-1) — Stage 4 success probability
  probabilityCommercialSuccess: number; // Pc (0-1) — market success given technical success. ALIAS: Pcs = Pc
  // Derived probabilities
  probabilityTechnicalSuccess?: number; // Pt = Pd × Pv (derived)
  probabilityOverallSuccess?: number; // Ps = Pc × Pt (derived)
  // Agile ECV inputs
  plannedIterations?: number; // N for RM-Factor
  // Resource tracking (Amendment: report 02 — PI uses remaining, not total)
  resourcesRemaining: number; // $ or person-days remaining to complete
  resourcesRemainingUnit: 'dollars' | 'person-days';
  // Derived
  pv: number; // present value of cash flows
  ecv: number; // gate-specific ECV (formula varies by gateNumber)
  ecvTwoFactor?: number; // two-factor ECV
  ecvAgile?: number; // with RM-Factor
  riskReturnRatio?: number;
  productivityIndex?: number; // PI = ECV / resources remaining (NOT NPV — per spec §5.4; Amendment: financial review)
  npvi?: number; // if launch date + revenue data provided
}

// Gate-Specific ECV Formulas (Amendment: report 02 — Cooper 2023)
// Gate 5: ECV = S × Pc - C
// Gate 4: ECV = S × Pc × Pv - C × Pv - V
// Gate 3: ECV = S × Ps - C × Pt - V × Pd - D  (where Ps = Pc × Pt, Pt = Pd × Pv)
// Gate 2: ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F
// Gate 1: Too early for ECV — use scorecard only

// ECV Formulas (all Cooper-specified)
// Standard:     ECV = Pts × PV - (D + C)
// Two-factor:   ECV = [(PV × Pcs - C) × Pts] - D
// Agile:        ECV = R × P - C × RM_Factor
//               RM_Factor = (1/N) × (1-P) / (1 - P^(1/N))
// Risk-Return:  RR = (P × R - C) / C
// Agile RR:     RR = [N × (P × R - RM_Factor × C)] / C
// Productivity: PI = ECV / Resources_remaining (NOT NPV — per §5.4)

// Ps Model Configuration
type PsModelType = 'linear' | 'logistic' | 'lookup';

interface PsModelConfig {
  type: PsModelType;
  // Linear: Ps = max(0, min(100, slope × PRISM + intercept))
  linear?: { slope: number; intercept: number };
  // Logistic: Ps = 100 / (1 + e^(-k × (PRISM - midpoint)))
  logistic?: { k: number; midpoint: number };
  // Lookup: interpolated from table
  lookup?: { score: number; ps: number }[];
}

// Default Ps model — lookup table from 16 published calibration data points (Cooper, 2025)
// Linear fallback: OLS on 16 points gives Ps = 1.223 × score - 22.35 (R²=0.9978)
// OLD coefficients (1.29, -27.61) are DEPRECATED — less accurate per financial review
const DEFAULT_PS_MODEL: PsModelConfig = {
  type: 'lookup',
  lookup: [
    { score: 0, ps: 5 },      // extrapolated floor
    { score: 50, ps: 35 },    // extrapolated
    { score: 68, ps: 60 },    // observed: Robo-Crop evaluator LEC
    { score: 72, ps: 66 },    // observed: multiple evaluators
    { score: 74, ps: 68 },    // observed: Robo-Crop mean
    { score: 76, ps: 70.6 },  // observed: Project XXX manager avg
    { score: 78.8, ps: 74 },  // observed: Project XXX AI
    { score: 81, ps: 76 },    // observed: Project XXX evaluator TAM
    { score: 85, ps: 82 },    // observed: Robo-Crop evaluator TAM
    { score: 92, ps: 90 },    // observed: Project XXX evaluator EJJ
    { score: 100, ps: 95 },   // extrapolated ceiling
  ],
  linear: { slope: 1.2255, intercept: -22.56 }, // OLS on 11 direct observations (R²=0.9969, RMSE=0.505) — see docs/research/14-ps-reconstruction.md
};

// Strategic Buckets
interface StrategicBucket {
  id: string;
  name: string; // e.g., "Incremental", "Adjacent", "Transformational"
  targetAllocationPercent: number; // e.g., 30
  color: string;
}

// Gate Decision
interface GateDecision {
  id: string;
  projectId: string;
  gate: number; // 1-5
  date: string;
  decision: 'go' | 'kill' | 'hold' | 'recycle';
  mustMeetCriteria: { criterion: string; met: boolean }[];
  shouldMeetCriteria: { criterion: string; score: number }[];
  // Resource commitment — required for Go; enforces "gates with teeth" (Amendment: domain expert review)
  resourcesCommitted: boolean; // Go requires true — prevents "hollow Go" decisions
  committedFTEs?: number;
  committedBudget?: number;
  notes: string;
  ecvAtGate?: number; // snapshot for time-series
}

// Ideas Pipeline
interface Idea {
  id: string;
  title: string;
  description: string;
  submittedBy: string;
  submittedAt: string;
  status: 'submitted' | 'under-review' | 'promoted' | 'declined';
  score?: number;
  promotedToProjectId?: string;
}
```

### 4.2 PRISM Criteria & Weights (Cooper, 2025)

```typescript
const PRISM_CRITERIA = [
  {
    id: 'PA', name: 'Product Advantage', weight: 2.8,
    subFactors: [
      { id: 'PA1', name: 'Unique superior product', weight: 4.0 },
      { id: 'PA2', name: 'Meets customer needs better', weight: 3.0 },
      { id: 'PA3', name: 'Offers value for money', weight: 3.0 },
    ]
  },
  {
    id: 'MA', name: 'Market Attractiveness', weight: 1.8,
    subFactors: [
      { id: 'MA1', name: 'Large market', weight: 3.5 },
      { id: 'MA2', name: 'Growing market', weight: 3.5 },
      { id: 'MA3', name: 'Weak competition', weight: 3.0 },
    ]
  },
  {
    id: 'LMS', name: 'Leverages Marketing Strengths', weight: 1.4,
    subFactors: [
      { id: 'LMS1', name: 'Distribution & sales force fit', weight: 4.0 },
      { id: 'LMS2', name: 'Brand & reputation leverage', weight: 3.0 },
      { id: 'LMS3', name: 'Customer relationship leverage', weight: 3.0 },
    ]
  },
  {
    id: 'LTS', name: 'Leverages Technological Strengths', weight: 1.4,
    subFactors: [
      { id: 'LTS1', name: 'Technology & expertise fit', weight: 4.0 },
      { id: 'LTS2', name: 'Manufacturing/ops synergy', weight: 3.0 },
      { id: 'LTS3', name: 'IP & know-how leverage', weight: 3.0 },
    ]
  },
  {
    id: 'CNL', name: 'Customer Need Level', weight: 1.4,
    subFactors: [
      { id: 'CNL1', name: 'Compelling unmet need', weight: 4.0 },
      { id: 'CNL2', name: 'Customer willingness to pay', weight: 3.0 },
      { id: 'CNL3', name: 'Urgency of need', weight: 3.0 },
    ]
  },
  {
    id: 'TF', name: 'Technical Feasibility', weight: 0.8,
    subFactors: [
      { id: 'TF1', name: 'Technical gap is small', weight: 4.0 },
      { id: 'TF2', name: 'Proof of concept exists', weight: 3.0 },
      { id: 'TF3', name: 'Resources available', weight: 3.0 },
    ]
  },
  {
    id: 'EF', name: 'Environmental Factors', weight: 0.4,
    subFactors: [
      { id: 'EF1', name: 'Regulatory/sustainability fit', weight: 5.0 },
      { id: 'EF2', name: 'Macro trend alignment', weight: 5.0 },
    ]
  },
] as const;
// Note: 7 criteria, 20 sub-factors total
// Current AI-PRISM has 18 sub-factors (6 criteria) — verify and reconcile
```

### 4.3 Zod Schemas

All TypeScript interfaces above will have corresponding Zod schemas for runtime validation on localStorage load and Turso read. Pattern from pic-innovationos: lazy-evaluated for recursive types, `safeParse` at repo boundary.

---

## 5. Cooper Frameworks Implementation

### 5.1 PRISM (Product Risk and Innovation Success Model)

**Source**: Cooper, 2025. PDMA kHUB.

- 7 criteria × 20 sub-questions, all weighted
- Individual scoring (single rater) + group scoring (multi-rater with mean/σ)
- Debate zone highlighting when σ > 1.5 on any criterion
- Cooper recommends 10 AI runs averaged — group mode supports this
- Score-to-Ps conversion: configurable model (**lookup table default**, logistic, linear fallback)
- **Math gap**: Ps algorithm undisclosed. Default: 16-point lookup table from published calibration data. Linear fallback: `Ps = 1.2255 × PRISM - 22.56` (OLS R²=0.9969, RMSE=0.505, max error 0.775pp). OLD coefficients (1.29, -27.61) are DEPRECATED. **Full reconstruction analysis**: `docs/research/14-ps-reconstruction.md` with Python artifacts at `Desktop/Keep/Ebooks/BobCooper/08-AI-in-NPD/_analysis/`.
- Transparent labeling: "Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed."

### 5.2 ECV (Expected Commercial Value)

**Source**: Cooper, 2019 + 2023 (Amendment: report 02 — gate-specific formulas).

**Gate-specific formulas** (the system must know the current gate):

| Gate | Formula | When |
|-|-|-|
| Gate 5 | `ECV = S × Pc - C` | Pre-launch, only commercialization remains |
| Gate 4 | `ECV = S × Pc × Pv - C × Pv - V` | Post-development, testing remains |
| Gate 3 | `ECV = S × Ps - C × Pt - V × Pd - D` | Post-scoping, development remains |
| Gate 2 | `ECV = S × Ps × Pf - C × Pt × Pf - V × Pd × Pf - D × Pf - F` | Post-ideation, feasibility remains |
| Gate 1 | Too early for ECV — use scorecard only | |

Where: `Pt = Pd × Pv`, `Ps = Pc × Pt`

**Simplified variants** (for backward compatibility / quick calculation):

| Variant | Formula | When to use |
|-|-|-|
| Standard | `ECV = Pts × PV - (D + C)` | Simple, single probability |
| Two-factor | `ECV = [(PV × Pcs - C) × Pts] - D` | Separate technical vs. commercial risk |
| Agile (N-iteration) | `ECV = R × P - C × RM_Factor` where `RM_Factor = (1/N) × (1-P) / (1 - P^(1/N))` | Sprint-based development |

**Note**: S (payoff) should be discounted at the risk-free rate, not WACC — Cooper specifies probabilities carry the risk (report 02).

### 5.3 Risk-Return Ratio

**Source**: Cooper, 2024.

| Variant | Formula |
|-|-|
| Single stage | `RR = (P × R - C) / C` |
| N iterations | `RR = [N × (P × R - RM_Factor × C)] / C` |

### 5.4 Productivity Index

**Source**: Cooper, 2024.

`PI = ECV / Investment_Yet_To_Be_Made`

Used for portfolio ranking — highest PI projects get priority when resources are constrained.

### 5.5 Strategic Buckets

**Source**: Cooper, 2024.

- Management sets % allocation targets by innovation type (e.g., 70/20/10)
- Dashboard shows live actual vs. target allocation
- Projects ranked within buckets
- Industry benchmark splits available (Innovations 13%, NPs 15%, New lines 20%, Mods 18%, Minor mods 17%, Cost reductions 17%)

### 5.6 Gates with Teeth

**Source**: Cooper, 2024.

- Binary must-meet criteria (pass/fail) per gate
- Scored should-meet criteria per gate
- Automatic gate outcome recommendation (Go/Kill/Hold/Recycle)
- Track actual kill rate vs. gate recommendations

### 5.7 NPVI (New Product Vitality Index)

**Source**: Cooper, various.

`NPVI = % of annual sales from new products launched in last 5 years`

Industry benchmark: 25-32%. Requires launch date + revenue data per project.

### 5.8 Dynamic ECV Time-Series

**Source**: Cooper, 2024 (recommendation to update ECV at each gate).

- Snapshot ECV at each gate decision
- Time-series chart showing value evolution through stages
- Identifies projects whose value is increasing vs. declining through development

### 5.9 Complementary Frameworks (Amendment: report 12)

Methodology hub pages (reference only, not scored features):

| Framework | What it adds | Priority |
|-|-|-|
| TRL (1-9) | Objective backing for PRISM Criterion 6; field on Project model | Must-have (Phase 1) |
| Design Thinking | Structured VoC front-end feeding PRISM Criteria 1 & 5 | Must-have methodology page |
| JTBD / Outcome-Driven Innovation | Opportunity score formula backing PRISM Criterion 5 | Must-have methodology page |
| Lean Startup | Build-Measure-Learn maps to Agile-Stage-Gate sprints | Must-have methodology page |
| Innovation Ambition Matrix (Nagji & Tuff) | Academic source for 70:20:10 rule | Must-have methodology page |
| R-W-W Screen (Day, 2007) | Comparison to PRISM — shows PRISM's quantitative advantage | Nice-to-have |
| Discovery-Driven Planning | Assumption log feature at gates | Nice-to-have (Phase 2) |

### 5.10 Technical Probability Scoring (Amendment: report 02)

Cooper's Table 2 provides a formula for technical success probability from 4 scored factors:

```
Tech Success Probability (%) = 9.0 × Mean Score + 5.5
```

Where Mean Score = average of: (1) Technical gap, (2) Program complexity, (3) Technical uncertainty, (4) R&D team competency. Each scored 1-10.

This can auto-populate `probabilityTechnicalSuccess` from structured inputs rather than requiring a raw probability estimate.

---

## 6. UI/UX Specification

### 6.1 Design System — "Warm Executive"

**Palette** (Schwabish gray-first principle):

```
Background:     slate-50 (#f8fafc) / dark: slate-950 (#020617)
Surface:        white (#ffffff) / dark: slate-900 (#0f172a)
Primary:        navy-800 (#1e3a5f) / dark: slate-200
Accent:         amber-500 (#f59e0b) — used sparingly for highlights, CTAs
Success:        emerald-600 (#059669)
Warning:        amber-600 (#d97706)
Danger:         rose-600 (#e11d48)
Muted:          slate-400 (#94a3b8)
Chart palette:  navy → amber → emerald → slate → rose (max 5 series)
Amber-text:     amber-700 (#b45309) — use for text on white (amber-500 fails WCAG AA at 2.9:1)
```

**Spacing & Shape tokens** (UX review — must be defined to prevent per-prompt drift):
```
Border radius:  sm: 6px, md: 8px, lg: 12px (cards), xl: 16px (modals)
Shadows:        sm: 0 1px 2px rgba(0,0,0,0.05), md: 0 4px 6px rgba(0,0,0,0.07), lg: 0 10px 15px rgba(0,0,0,0.1)
Spacing scale:  4px base (Tailwind default: 1=4px, 2=8px, 3=12px, 4=16px, 6=24px, 8=32px)
Card padding:   p-6 (24px)
Section gap:    gap-8 (32px) between dashboard sections, gap-4 (16px) within groups
Chart height:   h-64 (256px) default, h-48 (192px) for small multiples
```

**Status encoding** (UX review — never color-only):
```
Success:  emerald-600 + CheckCircle icon
Warning:  amber-600 + AlertTriangle icon
Danger:   rose-600 + XCircle icon
Neutral:  slate-400 + MinusCircle icon
```

**Typography**:
- Headings: Inter (or system sans-serif), weight 600-700
- Body: Inter, weight 400
- Data/numbers: tabular-nums variant for aligned columns
- Consistent hierarchy per Urban Institute Style Guide: title > subtitle > axis label > data label > source

**Principles** (from Schwabish research + report 13 amendments):
- Gray-first: color only encodes risk, decision, or highlight
- Direct annotation on charts (no separate legends where possible)
- Preattentive attributes: risk → color, value → size/position
- Two-persona design: executive summary (10-second scan) with drill-through to detail

**UI Amendments from Research (report 13):**
- **Scoring inputs**: Use discrete 1-10 button groups, NOT sliders — research shows sliders degrade accuracy for precise scoring
- **Charts**: Recharts for most charts; `@visx/zoom` + `@visx/shape` for the portfolio bubble chart (needs D3-level zoom/pan)
- **Onboarding**: shepherd.js for guided tour (lighter than react-joyride); Radix Tooltip for contextual hints
- **Mobile bubble chart**: Swap to sortable list on mobile — don't force touch interaction on scatter plots
- **Filter state in URL**: All filter/view states in URL params for bookmark/share (executives rely on this)
- **Dark mode**: Never pure black — use slate-900/800/700 depth layers; cap categorical colors at 5-6
- **ITONICS naming note**: ITONICS launched "ITONICS Prism" in 2025 — PrismOS is distinct (open source, Cooper-native) but be aware in positioning

### 6.2 Landing Page

- Hero: product name, one-line value prop, **Cooper attribution in H1/H2 area** (not footer — PM review)
  - "No signup. No credit card. Just innovation math." in hero subtext (OSS review)
- Feature cards: 3-4 key capabilities with icons
- Framework overview: which Cooper methods are implemented
- Screenshots/preview of dashboard
- CTA: "Launch App" + "View on GitHub"
- Footer: MIT license, Cooper citation, contributor info

### 6.3 Guided Tour (First Visit)

**Opt-in guided tour** (UX review: do NOT auto-launch on first visit — worst pattern):
- First visit shows empty-state quick actions: "Take a Tour" / "Explore Demo Data" / "Create Your First Project"
- Tour (shepherd.js, triggered by user click): 5 steps targeting dashboard, PRISM scoring, ECV cards, bubble chart, methodology hub
- Stored in localStorage: `prismos-tour-completed: true`

**Cooper Experience Map** (PM review):
- **30 seconds**: Landing page hero → sees his name, PRISM framework, "Launch App" → clicks through to dashboard with demo data pre-loaded
- **2 minutes**: Explores portfolio dashboard (KPI cards, bubble chart) → clicks a project → sees his exact PRISM weights (PA=2.8, MA=1.8...) on a beautiful scorecard with radar chart
- **10 minutes**: Scores a project himself, sees real-time ECV calculation, explores methodology hub with his formulas and citations, generates AI prompt

### 6.4 Responsive & PWA

- Breakpoints: mobile (< 640px), tablet (640-1024px), desktop (> 1024px)
- Mobile: single-column layouts, collapsible sidebar, discrete button scoring (two-row 1-5/6-10 layout)
- PWA manifest: installable, offline-capable (localStorage-first architecture)
- Service worker: cache app shell + static assets

### 6.5 Dark Mode

Toggle in header. Preference stored in localStorage. Respects `prefers-color-scheme` on first visit.

---

## 7. Data Handling

### 7.1 Default: localStorage

- Key: `prismos-portfolio-v1`
- Full portfolio state serialized as JSON
- Zod `safeParse` on every load — graceful fallback to empty state on corruption
- Max practical size: ~5MB (sufficient for 50+ projects with full scoring history)

### 7.2 Optional: Turso

- Activated via `NEXT_PUBLIC_USE_TURSO=true`
- Connection via `@libsql/client` (already in pic-innovationos)
- Server actions in `turso-actions.ts`
- Schema mirrors TypeScript interfaces
- Repo abstraction: components never know which persistence layer is active

### 7.3 Import/Export

- **CSV export**: projects table (flat), PRISM scores, ECV summary
- **CSV import**: template provided, Zod validation on import, preview before commit
- **JSON export/import**: full portfolio state (for backup/transfer between instances)

### 7.4 Demo Data

Pre-loaded sample portfolio from Cooper's published case studies:
- 5-8 projects across different stages and innovation types
- PRISM total scores ~74/100, Ps outputs: Perplexity avg 71.5% Ps, DeepSeek avg 68.6% Ps (NOTE: these are probability outputs, not PRISM scores — per domain expert R2 review)
- ECV calculated with realistic financial assumptions
- Strategic bucket allocation demonstrated
- Gate decisions shown at various stages

Banner on first load: "Exploring with sample data. [Start Fresh] or [Import Your Own]"

---

## 8. Error Handling

### 8.1 Data Layer

- All localStorage reads wrapped in try/catch with Zod `safeParse`
- Corrupted state → fallback to empty portfolio + toast notification
- Schema migrations: version field in stored data, migration functions for breaking changes
- Turso: connection errors surface as toast, app falls back to cached state

### 8.2 Calculation Layer

- Division by zero guards on all financial formulas (e.g., PI when resources = 0)
- NaN/Infinity checks on all derived values — display "N/A" with tooltip explaining why
- Ps clamped to [0, 100]
- ECV can be negative (valid — display in red)
- Weight sum assertions: runtime check that criterion weights sum to 10, sub-factor weights sum to 10 per criterion

### 8.3 UI Layer

- Error boundaries around each chart/widget (Recharts can throw on bad data)
- Form validation via Zod + React Hook Form — inline errors, not alerts
- Optimistic updates for localStorage; confirmed writes for Turso
- Loading states for all async operations (Turso reads, CSV parsing)
- Toast notifications (Sonner) for success/error/warning

### 8.4 PWA/Offline

- Service worker serves cached app shell when offline
- localStorage operations work fully offline
- Turso mode: queue writes when offline, sync on reconnect (stretch goal)

---

## 9. Testing Plan

### 9.1 Unit Tests (Vitest)

**Calculation functions** (highest priority — math must be correct):
- PRISM score calculation: weighted averages, edge cases (all zeros, all tens)
- Ps conversion: all three models (linear, logistic, lookup), clamping
- ECV: all three variants (standard, two-factor, agile RM-Factor)
- Risk-Return Ratio: both variants
- Productivity Index
- PV calculation (discount rate, variable cash flows)
- Group scoring: mean, standard deviation, debate zone detection
- Weight sum assertion

**Zod schemas**:
- Valid data passes
- Invalid data rejected with correct error paths
- Migration from old schema versions

**Zustand slices**:
- CRUD operations on projects, evaluations, ideas
- State transitions (idea → project promotion, gate decisions)
- Derived state calculations trigger correctly

### 9.2 Component Tests (React Testing Library)

- PRISM scoring form: discrete button group interaction, score display
- Financial inputs: cash flow table add/delete, discount rate
- Dashboard KPI cards: correct values rendered
- Bubble chart: correct axes and data points
- Gate checklist: must-meet toggle, should-meet scoring
- Tour: opt-in via "Take a Tour" button (NOT auto-launch), completes, doesn't show button again

### 9.3 Integration Tests

- Full project lifecycle: create → score → calculate ECV → gate decision → archive
- Import/export roundtrip: export JSON → import → verify identical state
- CSV import: template compliance, error handling on bad data
- Repo abstraction: same test suite runs against localStorage and Turso

### 9.4 Coverage Target

- Calculation utils: 100% line coverage (non-negotiable)
- Zustand slices: 85%+ (reduced from 90% — async hydration paths make 90% unrealistic per QA R2)
- Components: 70%+
- Overall: 80%+

---

## 10. Performance

- Dynamic imports for heavy components (Recharts, methodology pages)
- Memo'd chart components with shallow Zustand selectors (pattern from pic-innovationos)
- Virtualized lists for portfolios with 50+ projects
- Lighthouse target: 90+ on all metrics for landing page
- Bundle analysis: keep initial JS under 200KB gzipped

---

## 11. Accessibility

- WCAG 2.1 AA compliance
- Keyboard navigation for all interactive elements (button groups, forms, charts)
- Screen reader labels on chart elements
- Color contrast ratios per Urban Institute guidance
- Focus management on modal/drawer open/close
- Reduced motion: respect `prefers-reduced-motion`

---

## 12. Source Projects & Reuse Map

| Component/Pattern | Source Project | Action |
|-|-|-|
| App Router structure, repo abstraction, Zustand slices, Zod schemas, Clerk auth, Turso integration, Vitest config | pic-innovationos | Fork as base |
| PRISM scoring UI (discrete button groups, debate zones, radar chart), dark mode toggle, AI prompt generation | AI-PRISM | Port components (replace sliders with buttons) |
| 5×5 risk matrix, Gantt roadmap, strategy alignment view, CSV export/import, Google Genai pattern | InnovationOS-Demo | Port components |
| Stage funnel chart, KPI stat cards, Recharts wrappers, quarterly snapshots | pic-innovationos | Keep/adapt |
| Pipeline kanban + grid views | pic-innovationos + InnovationOS-Demo | Merge best of both |

### Domains to strip from pic-innovationos fork:
- Bayh-Dole / IP disclosures (PIC-specific)
- Workforce placements / university partnerships
- Regional assets (reactor volume, batch scale)
- Membership records / revenue entries (PIC governance)
- Cost-share ledger (grant-specific)

### Domains to keep/generalize:
- Project lifecycle (stages, tasks, risks, milestones)
- Ideas pipeline
- Partner ecosystem → stakeholder management
- Governance calendar → gate meeting calendar
- Funding → project financials
- Impact tracking → project outcomes

---

## 13. Deployment

### Hosted Demo (your instance)
- Vercel free tier
- localStorage only (no Turso, no Clerk)
- Vercel Analytics enabled
- Custom domain: TBD (prismos.dev, getprismos.com, etc.)

### Self-Hosted
- README with "Deploy your own" section
- Vercel one-click deploy button
- Environment variables documented:
  - `NEXT_PUBLIC_USE_TURSO` (optional)
  - `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` (if Turso enabled)
  - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` + `CLERK_SECRET_KEY` (if auth enabled)
- Docker option (stretch goal)

---

## 14. License & Attribution

- **License**: MIT
- **Cooper Attribution**: Prominent in landing page, methodology hub, and README:
  > "Based on the published research of Dr. Robert G. Cooper, creator of the Stage-Gate® process and the PRISM scoring model. Stage-Gate® is a registered trademark of Stage-Gate International."
- **PRISM math disclaimer**: "The Ps probability conversion is an approximation based on published validation data. The exact algorithm was not disclosed in the source paper."

---

## 15. Phased Build Plan

### Phase 1 — "Cooper Demo" (Amendment: PM + Red Team review — tightened scope)

**Core 9 deliverables** (keep):
1. Fork pic-innovationos → `prismos/`, strip PIC domains, move docs
2. PRISM scoring (7 criteria × 20 sub-factors, discrete 1-10 buttons, individual mode)
3. Ps calculation (lookup table default, configurable)
4. Two-factor ECV + gate-specific formulas (G2-G5)
5. Portfolio bubble chart (PRISM vs ECV, **Recharts scatter** for Phase 1; visx upgrade deferred to Phase 2)
6. Cooper sample data from published papers
7. Landing page (Cooper attribution in hero) + opt-in guided tour (shepherd.js)
8. Warm executive design system with complete tokens
9. Deploy to Vercel + Vercel Analytics

**Deferred from Phase 1** (moved to Phase 2):
- Multi-rater / group scoring mode (keep individual mode only for Phase 1)
- visx zoom/pan on bubble chart (use Recharts scatter for Phase 1; upgrade in Phase 2)
- Turso / Clerk integration
- Dynamic ECV time-series
- CSV import/export
- Pipeline kanban view (keep grid view only)

**Added to Phase 1** (from reviews):
- Ps lookup table verification against 16 Cooper data points (was post-Phase-1, now blocking)
- PRISM radar chart (best screenshot for LinkedIn)
- TRL field on project model
- PI + Risk-Return as read-only display metrics
- README with animated GIF + Deploy to Vercel button

**Pre-Phase-1 human actions** (before coding starts):
- [ ] Draft Cooper outreach email (math-validation request framing) — send with existing AI-PRISM demo URL
- [ ] Run USPTO/EU IPO Class 42 trademark search for "PrismOS" / "Prism" in software
- [ ] Decide: send Cooper email before or after Phase 1 ships?

### Phase 2 — "Full Cooper Frameworks"
- ECV Agile RM-Factor with N-iterations slider
- Multi-rater / group scoring mode with debate zones
- Strategic buckets with allocation targets
- Risk-Return scatter with RM-Factor
- Gate health dashboard with resource ledger ("gates with teeth")
- NPVI tracker with benchmarks
- Configurable Ps model UI (linear, logistic, lookup)
- visx upgrade for bubble chart (zoom/pan)
- Pipeline kanban view
- Decision-recommendation surface: "Kill this project" alerts, "Portfolio overweight in incremental" warnings (Amendment: Red Team blind spot)
- Discovery-Driven Planning assumption log at gates (Amendment: framework gap analysis)
- IndexedDB fallback for localStorage > 5MB (Amendment: architect review)

### Phase 3 — "Platform Polish"
- Ideas pipeline (submit → score → promote)
- Pipeline gridlock detector
- Dynamic ECV time-series
- Quarterly portfolio snapshots
- CSV import/export
- PDF report generation
- i18n scaffolding (next-intl — deferred from Phase 1 per architect review)
- Turso + Clerk integration for self-hosters
- CONTRIBUTING.md + 15 pre-populated GitHub issues (Amendment: OSS review)
- Self-host documentation with Deploy to Vercel button
- OKR module for innovation teams (Amendment: framework gap analysis)

---

## Appendix A: Cooper Source Papers

| Paper | Year | Key Content |
|-|-|-|
| Cooper-2024-AIPRISM.pdf | 2025 | PRISM model, weights, validation data, AI scoring protocol |
| Cooper-2019-Expected-Commercial-Value-ECV.pdf | 2019 | ECV formulas (standard, two-factor, agile), PI, Risk-Return |
| Cooper-2024-Adopting-AI-for-NPD-The-RAPID-Process.pdf | 2024 | RAPID framework, AI recommendations for NPD |
| Cooper-2024-Strategies-to-Improve-Portfolio-Management.pdf | 2024 | Strategic buckets, gates with teeth, pipeline gridlock, bubble diagrams |

## Appendix B: Supplementary Research Sources

| Source | Key Insight |
|-|-|
| Schwabish (2021) Better Data Visualizations | Gray-first palette, annotation-integrated charts, audience-driven design |
| McKinsey "Taking the Measure of Innovation" | RDP/NPM bubble scatter with four named quadrants |
| ITONICS Innovation Rockstar Toolkit | 4-type innovation matrix (Market × Technology), 70:20:10 rule |
| Edgewater Capital Best Practices (2024) | Time-bucket allocation targets for specialty materials R&D |
| Urban Institute Data Visualization Style Guide | Typographic hierarchy, accessibility, color contrast discipline |
| McKinsey Eight Essentials of Innovation | "Choose" and "Aspire" dimensions for governance logic |

## Appendix C: Math Verification Checklist

Before launch, verify against Cooper's latest published data:

- [ ] PRISM criteria count: 7 criteria confirmed? (current AI-PRISM has 6+EF)
- [ ] Sub-factor count: 20 total confirmed? (current AI-PRISM has 18)
- [ ] Ps conversion — verify 16-point lookup table against published data. OLS fallback: 1.223, -22.35. OLD (1.29, -27.61) is DEPRECATED.
- [ ] ECV two-factor formula signs and order of operations
- [ ] RM-Factor formula: verify edge cases (N=1, P=0, P=1)
- [ ] Weight sums: criteria sum to 10, each sub-factor set sums to 10
