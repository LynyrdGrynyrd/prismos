# UI Component Patterns — Extracted from Source Apps

> Extracted by agent analysis of InnovationOS-Demo and AI-PRISM source code. Use these patterns as reference when building Phase 2 components. Do NOT copy code — rewrite for Next.js 15 + shadcn/ui.

## InnovationOS-Demo Patterns

### ProjectKanbanView
- Horizontal scroll flex, 7 fixed-width columns (w-80), stage-ordered
- Column headers: stage name + count badge
- Cards in vertical list within each column
- Drag hover state: `bg-accent`

### ProjectGridView
- Editable table with sticky header, `max-h-[calc(100vh-250px)]` overflow
- Columns: Sponsor (15%), Name (20%), Stage (12%), Value (10%), Prob (8%), Date (10%), Summary (25%)
- Group hover state, right-aligned numeric inputs
- Stage shown as dropdown, currency formatted

### ProjectDetailModal
- 8 tabs: Overview, Canvas, Tasks, Plan, Risks, Financials, Discussion, History
- Health score badge: green >=80, yellow >=60, orange <60
- Gate status lock icon when in review
- `max-w-7xl` modal size

### ProjectOverviewTab
- Stage workflow visualization: numbered circles (1-6), blue=current, green=past, gray=future
- 3-column grid (md:2, lg:3)
- Strategic goal pills with dynamic color, ring-2 when selected
- Submit for review / approve / reject gate buttons

### ProjectFinancialsTab
- 3-col metric cards: NPV (green/red), IRR (green/orange), Payback
- Discount rate slider (0-50%), CapEx/OpEx inputs
- Revenue table: year + amount, add/remove rows
- Cash flow BarChart (Recharts): red=investment, green=positive, height=300px

### ProjectRisksTab
- Vertical stack of risk cards (bg-muted p-3)
- Probability/Impact sliders (1-5) with numeric display
- Textarea for description/mitigation (2 rows)
- New risk form: dashed border card

### ProjectTasksTab
- Progress bar (completed/total %)
- 7-column table: checkbox, priority, description, start/due dates, owner, dependencies, delete
- Completed: opacity-60 + line-through
- Priority colors: H=red, M=amber, L=blue
- Overdue: destructive badge

### RiskMatrixView
- 5x5 CSS grid, Y=impact (bottom-to-top), X=probability (left-to-right)
- Cell color: score=(impact+1)*(prob+1): >=15 red, >=8 yellow, else green
- Risk bubbles (small circles) in cells, hover popover with details
- Hover: scale-125 transform

### IdeasView + IdeaCard
- Responsive grid: `grid-cols-1 md:2 lg:3 gap-6`
- Card: header (title), content (description truncated), footer (metadata + buttons)
- Delete hover: `text-red-500 + bg-red-100`
- Promote: ArrowUpCircle icon, default button variant
- Empty state: Lightbulb icon centered

### IdeaSubmissionModal
- Dialog `sm:max-w-lg`
- react-hook-form + Zod validation
- Fields: title (Input), description (Textarea min-h-[120px])
- Loading state: "Submitting..." disabled button

### FilterBar
- Flex wrap, filters left, view toggle right
- Multi-select via hover dropdowns with checkboxes, `z-50`
- Active filter count badges
- View toggle: Kanban/Grid icon buttons
- AlertDialog on mode change with unsaved edits

### StatCard
- Card with icon left + text right
- Icon: `p-3 rounded-xl` with color prop (indigo/emerald/amber/rose/slate)
- Title: uppercase xs, Value: text-2xl bold, Trend: text-[10px]
- Currency formatting: >=1M: $X.XM, >=1K: $XK, else $X

### PortfolioStats
- 3 StatCards in `grid-cols-1 md:3 gap-4`
- Metrics: Risk-Adjusted Value, Total Portfolio Value, Completed Value

## AI-PRISM Patterns

### IndividualScorecard
- Accordion per criterion: name + weight + progress bar + score badge
- Sub-factors: number input (0-10) + range slider with gradient fill
- Score badges: green >=7, amber >=4, red <4
- Expand All / Collapse All buttons

### GroupScorecard
- Rater management: + Add Rater, - Remove buttons
- Table: rater columns + Avg + Std Dev columns
- Debate zone: amber background for high disagreement
- Editable rater names in table header

### Financials
- Two sections: Investment Costs (grid) + Cash Flows (table)
- Icon-prefixed inputs: DollarSign for costs, Percent for rate
- Formatted number inputs with thousand separators
- Cash flows: year + value rows, add/delete

### CriteriaProfile
- Recharts RadarChart, 65% outer radius
- Theme-aware stroke/fill opacity
- 2x3 grid of score pills below chart

### Results Dashboard
- 4-column responsive grid: ECV (spans 2), Ps, Score, PV
- ECV: red if negative, blue gradients if positive
- Ps: progress bar fill with position indicator
- Animated number transitions

### ScenarioSelector
- Horizontal flex bar: title, Select dropdown, Rename/Delete/Add buttons
- Inline rename: toggle between Select and Input
- AlertDialog for delete confirmation
