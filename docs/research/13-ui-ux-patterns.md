# UI/UX Patterns for Innovation Portfolio Management Tools

**Research document for PrismOS — Warm Executive design system (navy/slate + amber accents)**

---

## Summary: Key UX Principles for Decision-Support Tools

Decision-support dashboards occupy a specific niche: they need to surface signal for executives who scan quickly, while also enabling deep-dive analysis for program managers who live in the tool daily. Research across the competitive landscape and UX literature yields seven governing principles:

1. **Five-second rule**: The most critical information (overall portfolio health, gate decisions pending, top-risk projects) must be readable within five seconds of opening the dashboard. Any more complex analysis is secondary.

2. **Audience-first layering**: Executives need financial-impact and go/no-go summaries. Program managers need variance, resource loading, and dependency data. Role-based views are not optional in enterprise tools — they are the core UX.

3. **Progressive disclosure over completeness**: Data-dense tools fail when they show everything at once. The right architecture is: summary card → hover tooltip → click-through drawer → dedicated detail page. Each layer reveals more, never less.

4. **Defaults are decisions**: Whatever state the dashboard loads in — which filter is active, which time range, which portfolio view — is the view most users will act on. Defaults must be deliberate and represent the most common executive use case.

5. **Comparisons beat raw numbers**: A number alone is meaningless. Every metric needs a baseline (last quarter, target, industry benchmark). Deltas with directional indicators (up/down arrows, color-coded variance) dramatically reduce the time-to-insight.

6. **Consistency as cognitive load reduction**: When every card positions its title top-left, its legend bottom-center, and its action top-right, users stop re-learning the layout on each card. This is not boring — it is efficient.

7. **Zero-friction interaction**: Filters should apply immediately (no "Apply" button), drill-downs should feel like same-page expansions (drawer/modal, not full navigation), and the back-path to the portfolio overview must always be one click.

---

## Competitor UI Analysis

### HYPE Innovation (HYPE 11)

HYPE is the market leader in idea-to-innovation pipeline management. Their platform has evolved from a pure crowdsourcing tool into a full portfolio intelligence platform.

**What works:**
- **Innovation Graph**: A proprietary ML-powered visualization that clusters topics and trends into interactive node graphs. This is visually striking and genuinely differentiating — it shows the *landscape* of innovation activity, not just project lists.
- **KPI Dashboard**: Real-time session tracking with configurable chart types. Users can build custom views and export for presentations — important for executives who take dashboard screenshots into board meetings.
- **Interactive bubble charts**: Standard for portfolio comparison across risk/reward axes. Bubbles are color-coded by program and size-coded by budget or strategic value.
- **Modular component architecture (HYPE Boards)**: Agile, team-level boards that sit alongside the portfolio view — recognizing that innovation happens at team scale as well as portfolio scale.

**What to learn from (not replicate):**
- HYPE's interface has grown complex over time. Reviews consistently note a steep learning curve for new users. PrismOS should aim for a narrower, more opinionated feature set that is immediately navigable.
- The AI Coach feature (per-idea feedback) is powerful but adds noise for portfolio-level decision makers.

### ITONICS

ITONICS focuses on strategic portfolio management and environmental scanning (trends, signals, technologies). Their dashboard architecture is well-documented and worth studying closely.

**What works:**
- **Three-tier hierarchy**: Strategic Overview → Performance & Risk → Project Detail. This maps cleanly to the three executive stakeholder levels (C-suite, portfolio manager, project lead).
- **Role-based views**: Stakeholders see financially-oriented KPIs; development teams see project-level metrics. Implemented via configurable dashboard templates, not hard-coded views.
- **Five-stage pipeline flowchart**: Foresight → Ideation → Refinement → Development → Deployment. Each stage shows both input metrics (resources, budget) and output metrics (conversion rates, time elapsed). This is an excellent pattern for stage-gate visibility.
- **Real-time integration**: ITONICS positions itself as the "single source of truth" and provides APIs for BI tool export (Power BI, Tableau). This is the right architecture for enterprise adoption.
- **Filter flexibility**: Zoom out for full portfolio, zoom in to any task. Kanban columns represent stage, swimlanes represent work streams. Multiple simultaneous view modes.

**Dashboard component patterns observed:**
- Color-coded status badges (red/amber/green strategic alignment indicators)
- Progress bars for program-level health
- Variance bars comparing planned vs. actual
- Cost performance index gauges (visual, not numeric)
- Up/down arrows on metric cards for period-over-period change
- Timeline views with owner avatars on milestones

### Planview (Accolade / Portfolios)

Planview is the enterprise PPM leader, with deep Microsoft Power BI integration. Less innovation-focused, more execution-focused.

**What works:**
- **Ribbon-based navigation with workflow-driven tiles**: The "tile" metaphor for navigation reduces the perceived complexity of a feature-dense application. Users see their work surface, not a settings tree.
- **Embedded Power BI**: Analytics is not a separate tab — it is surfaced in context alongside execution data. For PrismOS, this suggests that portfolio scoring visualizations should appear inline with project data, not in a separate "reports" section.
- **Gantt + Kanban + Dashboard triality**: Users choose their preferred view for the same data. This is good progressive disclosure at the navigation level.

**What not to replicate:**
- Planview's UI feels enterprise-heavy and consultant-configured. It requires significant onboarding. PrismOS should be self-configurable within 30 minutes.

### Brightidea Innovation Cloud

Brightidea is strongest at the front-end of the funnel — idea collection, hackathons, and community challenges — but has evolved toward portfolio tracking.

**What works:**
- **Drag-and-drop idea pipelines**: Customizable Kanban-style lanes that can represent stage-gate phases. The drag metaphor is intuitive for idea promotion/demotion.
- **Built-in scoring system**: Subject matter experts score ideas against configurable criteria. This is the core workflow PrismOS needs to support.
- **Mobile-first evaluation**: Ideas can be reviewed and scored from any mobile device. Critical for executives who review between meetings.
- **Innovation Cloud 3.0 (2023)**: Overhauled to surface key analytics to the entire team, structured navigation, and cleaner dashboard hierarchy.

**Gap relevant to PrismOS**: Brightidea remains oriented toward crowdsourced idea volume, not deep strategic portfolio analysis. Its bubble chart and portfolio scoring capabilities are lighter than ITONICS or HYPE. This is the white space PrismOS can occupy.

---

## Dashboard Layout Patterns

### The Proven Information Hierarchy

Research on eye-scanning patterns (F-pattern and Z-pattern for left-to-right languages) establishes a clear dashboard layout hierarchy:

```
┌─────────────────────────────────────────────────────────────────┐
│  GLOBAL NAVIGATION (thin bar)                                   │
├──────────────────────┬──────────────────────────────────────────┤
│                      │                                          │
│  SIDEBAR FILTERS     │  TOP ROW: KPI Summary Cards             │
│  (collapsible)       │  [4-6 metric cards with delta arrows]   │
│                      │                                          │
│  - Portfolio         ├──────────────────────────────────────────┤
│  - Stage filter      │                                          │
│  - Score range       │  PRIMARY VISUALIZATION                  │
│  - Date range        │  (bubble chart / portfolio matrix)      │
│  - Team/Owner        │                                          │
│                      ├──────────────────────────────────────────┤
│                      │  SECONDARY VIEWS (tabs or columns)      │
│                      │  [Pipeline funnel | Table | Gantt]      │
└──────────────────────┴──────────────────────────────────────────┘
```

**Key layout decisions:**
- Top-left is prime real estate — place the single most critical decision signal here (e.g., "3 projects require gate decisions this week")
- KPI cards in a row, not a 2x2 grid — rows scan faster for executive eyes
- Primary visualization takes 50-60% of vertical viewport; it earns this space
- Sidebar filters should be sticky on scroll, collapsible to icon-bar mode on small screens

### Card Anatomy Standard

Every data card in the dashboard should follow the same anatomy:
- **Top-left**: Title (12-13px, muted slate)
- **Center**: Primary value (large, high-contrast)
- **Bottom-left**: Delta indicator (colored arrow + percentage vs. prior period)
- **Top-right**: Time range selector or action menu (ellipsis)
- **Bottom-right**: Optional "View detail" link

This consistency means users stop reading card structure and start reading card data after their second day using the tool.

### Progressive Disclosure Levels

| Level | Trigger | What is revealed |
|-|-|-|
| 0 — Default | Page load | KPI row + portfolio visualization |
| 1 — Hover | Mouse over bubble/card | Tooltip: project name, score, stage, team lead |
| 2 — Click | Click bubble or card | Drawer panel: full project scorecard, history |
| 3 — Deep dive | "Open full view" in drawer | Dedicated project page: all data, history, actions |
| 4 — Admin | Settings icon | Scoring criteria weights, stage definitions, user roles |

Never skip a level. Users who want to go from 0 to 3 in one click are better served by a search/filter that takes them directly to the project page.

---

## Scoring Interface Patterns

### Slider vs. Numeric Input: The Research Verdict

NN/Group research is unambiguous: sliders are appropriate only when an approximate value is sufficient and precision does not matter. For innovation scoring — where the difference between a 7 and an 8 on strategic alignment has governance implications — sliders degrade accuracy.

**Recommendation for PrismOS scoring forms:**

Use a hybrid input pattern:
- **Visible discrete scale buttons (1-10)** as the primary input — fast to tap, unambiguous, accessible
- **Numeric input fallback** alongside for keyboard-first users
- Reserve sliders only for weight adjustment in the scoring criteria configuration screen, where approximate weighting is acceptable

### Multi-Criteria Scorecard Layout

The best scoring interfaces use a left-to-right readable pattern, not a top-to-bottom stacked form:

```
┌────────────────────────────────────────────────────────────────┐
│  SCORING: Graphene Heat Spreader Development                   │
│  Reviewer: J. Swanson  |  Review #2 of 3  |  Gate: Stage 2→3 │
├───────────────────────────────┬────────────────────────────────┤
│  CRITERION          WEIGHT   │  SCORE  │  NOTES               │
├───────────────────────────────┼─────────┼──────────────────────┤
│  Strategic Alignment   30%   │  [1..10]│  [text field]        │
│  Market Attractiveness 25%   │  [1..10]│  [text field]        │
│  Technical Feasibility 20%   │  [1..10]│  [text field]        │
│  Resource Fit          15%   │  [1..10]│  [text field]        │
│  Risk Profile          10%   │  [1..10]│  [text field]        │
├───────────────────────────────┼─────────┴──────────────────────┤
│  WEIGHTED TOTAL               │  7.4 / 10  [PROCEED threshold: 6.5] │
└───────────────────────────────┴────────────────────────────────┘
```

**Key UX decisions:**
- Show weights inline with criteria — reviewers need context to calibrate their scores
- Show the weighted total in real-time as scores are entered (live calculation reduces post-submission anxiety)
- Show the gate threshold inline — "7.4 / 10 — above PROCEED threshold of 6.5" is a decision, not just a number
- Notes fields should be optional but encouraged — institutional knowledge lives here
- Group scoring: when multiple reviewers score the same project, show the average and distribution *after* everyone has submitted (blind review prevents anchoring bias)

### Color Language for Scores

Use amber as a feature color, not a warning color, in PrismOS. Reserve semantic colors for status:
- Green (#22c55e): Above threshold / Proceed
- Amber (#f59e0b): Review / Conditional
- Red (#ef4444): Below threshold / Hold or Kill
- Slate (#94a3b8): Not yet scored / Pending

---

## Portfolio Visualization Interaction Patterns

### Bubble Chart Best Practices

The bubble chart is the signature visualization for portfolio management: X axis (typically strategic value or attractiveness), Y axis (probability of success or feasibility), bubble size (investment or resource requirement), bubble color (portfolio category or stage).

**Interaction pattern hierarchy:**

1. **Default state**: All bubbles rendered, color-coded by stage or category. Legend always visible. Axis labels clear. Grid lines subtle (15% opacity on dark background).

2. **Hover state**: Bubble enlarges slightly (1.1x scale, 150ms ease). Tooltip appears with project name, score breakdown (3-4 key fields), team lead, and current stage. Tooltip should appear above the bubble, never cut by viewport edge.

3. **Click state**: Bubble gains a selection ring (amber in PrismOS context). Right-side drawer opens with full project card — score details, gate history, next gate date, key risks.

4. **Multi-select**: Shift+click or checkbox mode. Selected bubbles highlighted; others desaturate to 30% opacity. Comparison panel appears showing selected projects side-by-side.

5. **Filter interaction**: When a sidebar filter is applied, non-matching bubbles fade to 10% opacity (ghost), matching bubbles remain at full opacity. This preserves spatial context — users remember where projects live in the matrix.

6. **Zoom**: Scroll to zoom into dense regions. Double-click resets to full extent. Zoom-box selection (drag to define a region) is the cleanest interaction for congested charts. Always show a mini-map or "reset zoom" button.

7. **Axis swapping**: Dropdown controls on each axis to change dimensions. This is the power-user feature — allow any numeric field from the project schema to become an axis dimension.

### Pipeline Funnel View

Stage-gate pipelines are best visualized as a **horizontal funnel with stage counts**, not a Kanban board (which implies lateral movement) or a Gantt (which implies time-scheduling).

```
  IDEATION     SCOPING    FEASIBILITY   DEVELOPMENT   LAUNCH
  ┌──────┐   ┌────────┐   ┌────────┐   ┌────────┐   ┌────┐
  │  24  │ → │   12   │ → │   7    │ → │   4    │ → │ 1  │
  └──────┘   └────────┘   └────────┘   └────────┘   └────┘
  $2.1M        $8.4M        $12M         $31M        $45M
  invested     invested     invested     invested    revenue
```

Each stage block is clickable, expanding a list of projects in that stage. Budget/resource commitment shown beneath — this is the number executives need to see at a glance (capital at risk, not just project count).

### Quadrant Matrix Alternative

For strategic balance analysis, a 2x2 quadrant matrix (e.g., Core/Adjacent/Transformational × Near-term/Long-term) is a useful complement to the continuous bubble chart. Use it as a secondary view tab, not the primary.

---

## Landing Page Best Practices

### The Anatomy of a High-Converting OSS Tool Landing Page

Analysis of Linear, Vercel, Supabase, cal.com, and shadcn.com reveals consistent patterns:

**Hero Section:**
- Centered composition with bold headline + one-line value proposition
- Product UI screenshot or animated preview below the headline (not above)
- Two CTAs: primary ("Deploy Now" / "Get Started") + secondary ("View on GitHub" / "Read Docs") — visually distinct, never competing
- No hero background video — they slow load time and distract from the headline

**Navigation:**
- Fixed top nav, minimal items (Logo / Features / Docs / GitHub / CTA button)
- GitHub star count as social proof in nav or just below hero
- No hamburger menu on desktop — tools with a developer audience expect full nav visible

**Social Proof Placement:**
- Logo wall immediately below hero (5-8 company logos, recognizable)
- Testimonials inline with feature sections, not in a separate "What customers say" block
- GitHub stars, npm downloads, or user count as metric callouts

**Feature Showcase Patterns:**
- Chess layout (alternating text/screenshot left-right) for 3-5 key features
- Bento grid for capability overview (8-12 small cards)
- Step-by-step flow ("In 3 steps, from idea to decision") for onboarding clarity
- Code snippets or terminal output only if the audience is developer-configuring the tool

**For PrismOS specifically:**
- The hero should show the portfolio bubble chart in context — this is the signature view
- Primary CTA: "Launch Demo" (immediate value, no signup required)
- Secondary CTA: "View on GitHub"
- Feature sections should highlight: portfolio visualization, scoring forms, stage-gate pipeline, executive reporting
- Testimonials or quotes from R&D / innovation executives (not IT admins — wrong buyer)
- Bottom CTA block: full-width, single goal, amber accent color

---

## Onboarding / Guided Tour Implementation

### What the Research Shows

Product tours succeed when they are triggered by context, not by page load. The worst pattern is the modal-on-load tour that asks "Would you like a tour?" before the user has seen anything. The best pattern is a persistent "?" or "Take the tour" button that respects user agency.

**Recommended onboarding pattern for PrismOS:**

1. **First-visit empty state**: When a user logs in with no data, show a structured empty state with three "quick actions" (Add a project, Import CSV, Configure scoring criteria). Each action links to the relevant form. No pop-up tour.

2. **Contextual hints**: First time a user opens the bubble chart, a non-blocking tooltip appears on the most interactive element ("Click any bubble to see its full scorecard"). Dismissable with X. Stores dismissal in localStorage.

3. **Optional full tour**: A "Tour the interface" button in the help menu. Implements via react-joyride or shepherd.js. 5-7 steps, covering: portfolio overview → bubble chart → scoring form → pipeline view → reporting.

4. **Progress indicator**: Multi-step tour must show "Step 3 of 7" to set expectations.

### Library Recommendations

**react-joyride** (gilbarbara/react-joyride):
- Purpose-built for React, uses DOM element targeting
- Custom React components for step content (allows rich media in tooltips)
- Spotlight/overlay effect focuses attention on target element
- Best for: contextual hint tooltips, single-element callouts
- Limitation: last updated infrequently; test with current React version

**Shepherd.js** (shipshapecode/shepherd):
- Framework-agnostic, uses Popper.js for positioning (never clips off-screen)
- Cleaner base design, more active maintainer community
- Better for: multi-step guided tours with complex positioning requirements
- React wrapper available (`react-use-shepherd`)

**Recommendation for PrismOS**: Use shepherd.js for the optional full tour (better positioning, active maintenance). Use simple custom tooltip components (shadcn/Tooltip or Radix Tooltip) for contextual single-element hints — no library overhead needed for one-off hints.

---

## Mobile Responsive Strategies

### The Core Problem with Portfolio Tools on Mobile

Bubble charts with 20+ projects, wide data tables, and multi-column scoring forms do not translate to mobile screens. The wrong approach is to shrink everything. The right approach is to provide a **mobile-specific interaction mode** for the views that matter on mobile (executive review, scoring, notifications) and defer complexity to desktop.

**View-by-view mobile strategy:**

| View | Mobile treatment |
|-|-|
| Portfolio bubble chart | Disable; redirect to list view with sort/filter |
| KPI summary cards | Stack cards vertically, full-width; retain all data |
| Pipeline funnel | Collapse to accordion by stage; counts visible, expand for list |
| Project detail | Full-width card scroll; same information, linear layout |
| Scoring form | Full-width per criterion; tap-to-score discrete buttons (not sliders) |
| Gate decision | Large Proceed/Conditional/Hold buttons; requires note before submitting |

**Responsive breakpoints:**
- Desktop: ≥1280px — full layout with sidebar
- Tablet: 768-1279px — sidebar collapses to icon bar; bubble chart still visible at reduced size
- Mobile: <768px — bottom nav replaces sidebar; bubble chart replaced by list; scoring forms go full-width

**Chart library mobile considerations:**
- Recharts and Visx both handle responsive containers via ResponsiveContainer wrappers
- D3 requires manual responsive handling but offers the most control for complex bubble charts
- For the portfolio bubble chart specifically: implement a `useMediaQuery` hook to swap the chart for a sortable table on screens <768px. The table should sort by composite score by default.

**Touch interaction adjustments:**
- Minimum touch target: 44x44px (Apple HIG / WCAG)
- Bubble chart touch: single tap = select (no hover state); double tap = open detail drawer
- Filters: use bottom sheet drawer pattern on mobile (slides up from bottom) instead of sidebar

---

## Data-Dense Dashboard Patterns: Dark Mode Specifics

PrismOS's navy/slate palette is inherently dark-mode oriented. Several specific guidelines apply:

**Background color strategy:**
- Avoid pure black (#000000) — use deep navy (#0f172a or #1e293b slate-900/800)
- Card surfaces: one step lighter (#1e293b or #334155)
- Elevated modals/drawers: one more step (#334155 or #475569)
- This three-layer depth system creates spatial hierarchy without shadows

**Chart color palette for dark backgrounds:**
- Bright colors saturate on dark backgrounds — reduce saturation by 15-20% from light-mode palette
- Use 4-6 categorical colors maximum; more creates visual noise
- PrismOS accent (amber #f59e0b) should be reserved for primary emphasis, not routine data series
- Recommended portfolio category colors: `#60a5fa` (blue-400), `#34d399` (emerald-400), `#a78bfa` (violet-400), `#fb923c` (orange-400), `#e879f9` (fuchsia-400)
- Grid lines and axis labels: `#334155` (slate-700) for lines, `#94a3b8` (slate-400) for labels

**Typography on dark backgrounds:**
- Body text: `#e2e8f0` (slate-200), not white — reduces eye strain
- Secondary labels: `#94a3b8` (slate-400)
- Headings: `#f1f5f9` (slate-100)
- Avoid thin font weights (100, 200) — they disappear on dark backgrounds; use 400+ minimum
- Increase letter-spacing slightly on uppercase labels (0.05-0.1em)

**Data table patterns on dark:**
- Alternating row colors: base `#1e293b` and slightly lighter `#263449` — subtle, not distracting
- Hover row: `#334155` with amber-tinted left border (`border-l-2 border-amber-400`)
- Selected row: amber-tinted background at 10% opacity + full amber left border

---

## Implementation Notes: Specific Component Recommendations for PrismOS

### Component Library

Given the Warm Executive design language (navy/slate + amber), shadcn/ui built on Radix UI primitives is the right foundation:
- Radix provides accessible, headless primitives (Dialog, Tooltip, Select, Popover, Drawer)
- shadcn provides styled, copy-paste components that can be customized to the PrismOS palette
- Avoid Chakra UI or Ant Design — their opinionated styles are harder to override for a custom design system

### Chart Library

**Recharts** for most charts (KPI cards, bar/line charts, pipeline funnel): React-native, responsive containers, good dark mode support.

**For the portfolio bubble chart**: Use Recharts ScatterChart with ZAxis for bubble sizing. visx (`@visx/shape` + `@visx/zoom`) is deferred to Phase 3 — the D3-level zoom/pan is desirable but the learning curve is high and Recharts ScatterChart is sufficient for Phase 1 and Phase 2.

### Filtering

Use URL-based filter state (query params or hash) — this allows executives to bookmark a filtered view and share links. `nuqs` (Next.js URL search params) or native URLSearchParams with React state sync is the right approach. Avoid filter state that lives only in React component state.

### Onboarding / Tour

shepherd.js via `react-use-shepherd` for the optional guided tour (5-7 steps). For contextual hints, use Radix `Tooltip` with a custom delay and a persistent helper icon. Store dismissal in localStorage with a `prismos_hints_dismissed` key.

### Mobile Responsive Charts

`react-responsive` or a custom `useBreakpoint` hook to conditionally render the bubble chart or the mobile list view. Do not attempt to make the bubble chart work on mobile — defer to the list with good sort/filter controls.

### Gate Decision UI

For the go/no-go gate decision modal, use a Radix `AlertDialog` with three named action buttons (Proceed / Conditional Proceed / Hold) plus a required notes textarea. The Proceed button should be amber-accented; Hold should be red-accented; Conditional should be slate. Require a minimum 20-character note before any decision button activates — enforce institutional documentation without being punitive.

### Scoring Form State Management

Use React Hook Form with Zod validation for scoring forms. Weighted total calculation should be a derived value computed on every field change (not on submit). Show the weighted total and threshold comparison live. Persist draft scores to localStorage every 30 seconds to prevent data loss on accidental navigation.

---

## Sources Consulted

- [HYPE Innovation Platform](https://www.hypeinnovation.com/en/products/innovation-platform)
- [Introducing HYPE 11](https://www.hypeinnovation.com/news/introducing-hype-11-the-smart-innovation-platform)
- [ITONICS Innovation Dashboard](https://www.itonics-innovation.com/blog/innovation-dashboard)
- [ITONICS Living Project Portfolio Dashboard](https://www.itonics-innovation.com/blog/project-portfolio-dashboard)
- [ITONICS Portfolio Features](https://www.itonics-innovation.com/portfolio-features)
- [Planview Portfolios](https://www.planview.com/products-solutions/products/planview-portfolios/)
- [Brightidea Innovation Cloud](https://www.brightidea.com/innovation-management/)
- [Brightidea Fall Release 2023](https://www.brightidea.com/blog/fall-release-2023/)
- [Planisware Portfolio & R&D Management](https://planisware.com/product-development-innovation-npd)
- [Optsee Bubble Charts for Portfolio Management](http://optsee.com/content/optsee_ppm_video_bubble_charts.php)
- [Acuity PPM Portfolio Management Charts Guide](https://acuityppm.com/the-pmo-guide-to-portfolio-management-charts/)
- [Xurrent Bubble Chart Analysis](https://www.xurrent.com/product-updates/portfolio-management-bubble-chart-analysis)
- [Pencil & Paper: Dashboard UX Pattern Analysis](https://www.pencilandpaper.io/articles/ux-pattern-analysis-data-dashboards)
- [NN/Group: Slider Design Rules of Thumb](https://www.nngroup.com/articles/gui-slider-controls/)
- [MeasuringU: Sliders vs. Five-Point Numeric Scales](https://measuringu.com/uxlite-numeric-slider-desktop-mobile/)
- [Smashing Magazine: Designing the Perfect Slider](https://www.smashingmagazine.com/2017/07/designing-perfect-slider/)
- [Evil Martians: 100 Dev Tool Landing Pages Study](https://evilmartians.com/chronicles/we-studied-100-devtool-landing-pages-here-is-what-actually-works-in-2025)
- [DesignRush: Dashboard Design Principles 2026](https://www.designrush.com/agency/ui-ux-design/dashboard/trends/dashboard-design-principles)
- [UXPin: Dashboard Design Principles](https://www.uxpin.com/studio/blog/dashboard-design-principles/)
- [Fuselab: Dashboard Design Trends 2025](https://fuselabcreative.com/top-dashboard-design-trends-2025/)
- [IxDF: Progressive Disclosure](https://ixdf.org/literature/topics/progressive-disclosure)
- [Dev3lop: Progressive Disclosure in Visualization](https://dev3lop.com/progressive-disclosure-in-complex-visualization-interfaces/)
- [ITONICS Idea Funnel Best Practices](https://www.itonics-innovation.com/blog/idea-funnel)
- [ITONICS Phase-Gate Process](https://www.itonics-innovation.com/blog/phase-gate-process-for-ideation)
- [Whatfix: React Product Tour Libraries 2026](https://whatfix.com/blog/react-onboarding-tour/)
- [react-joyride GitHub](https://github.com/gilbarbara/react-joyride)
- [Power BI Dark Mode Dashboard Design](https://www.numerro.io/blog/designing-dashboard-in-dark-mode)
- [Expedia: Dark Mode in Data Visualisation](https://careers.expediagroup.com/blog/dark-mode-in-data-visualisation-should-we-turn-the-lights-out/)
- [Ananya Deka: Dark Mode for Data Visualizations](https://ananyadeka.medium.com/implementing-dark-mode-for-data-visualizations-design-considerations-66cd1ff2ab67)
- [Extej Agency: Portfolio Management Dashboard Design](https://medium.com/@extej/how-to-design-a-user-friendly-interface-for-a-portfolio-management-dashboard-5bb3f7c14465)
- [Smashing Magazine: UX Strategies for Real-Time Dashboards 2025](https://www.smashingmagazine.com/2025/09/ux-strategies-real-time-dashboards/)

---

## Related Reports

- [Dataviz Best Practices](06-dataviz-best-practices.md) — Schwabish's five guidelines, perceptual rankings, and chart-type recommendations for the same PrismOS visualizations
- [Portfolio Management](04-portfolio-management.md) — bubble chart specifications and portfolio ranking views that the UI patterns apply to
- [Competitive Landscape](23-competitive-landscape-2025-2026.md) — competitor UI patterns (ITONICS, HYPE, Brightidea) referenced in the competitor analysis section
- [PRISM Scoring Model](01-prism-scoring-model.md) — scoring interface patterns (discrete buttons, not sliders) apply to PRISM sub-factor input
- [Project Canvas Tools](18-project-canvas-tools.md) — canvas structure and stage-gated field requirements that inform the project detail UI
