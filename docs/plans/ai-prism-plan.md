# AI-PRISM Implementation Plan v2.1

> Cooper's AI-PRISM workflow: Project Canvas → AI Deep Research → AI Scoring → Group Review → Debate Zones
> v2.1: All v2.0 sources + architecture critique (4 blockers fixed) + accessibility audit (4 gaps fixed).

---

## Design Principles (from 5-skill review)

1. **Canvas = printable document, not CRUD form.** Playfair Display section markers, thin rules, paper-texture bg `bg-[#fafaf8] dark:bg-slate-900/50`. Think Cooper's actual gate deliverable template.
2. **Prompt modal = terminal aesthetic.** Navy `#0d1f35` bg, `font-mono text-amber-400`, `>_ PRISM PROMPT ENGINE v1.0` header. Bloomberg, not Notion.
3. **AI Rater: JSON paste primary, accordion manual fallback.** Parse status feedback (loading → success/error). Live Ps badge in modal header.
4. **Group Panel = "Consensus Quality" with σ spark-bars.** Grouped horizontal bars per criterion, colored by rater. σ threshold line at 1.5.
5. **Progressive disclosure is mandatory.** Default: Individual mode, no AI features visible. Advanced toggle unlocks Group mode, AI rater, debate zones.
6. **4-step workflow breadcrumb:** `Canvas ✓ → Prompt → AI Results → Compare` at top of scoring page.
7. **Use React Hook Form + shadcn Form** for all forms (ui-ux-pro-max shadcn stack guideline).
8. **Multi-step processes need progress indicators** (ui-ux-pro-max UX guideline).
9. **Form submissions show loading → success/error** (ui-ux-pro-max severity: High).
10. **Dialog focus management via shadcn Dialog** — no custom focus code.
11. **Score button groups use `role="radiogroup"` + roving tabindex** — arrow keys navigate within group, Tab moves between groups. (a11y audit)
12. **All error containers use `role="alert"`** for screen reader announcement. (a11y audit)
13. **Debate zone rows use AlertTriangle icon + text + color** — never color-only. (a11y audit, CLAUDE.md mandate)
14. **Onboarding callout uses `role="status"`**, dismiss button has `aria-label`. (a11y audit)

---

## v2.1 Amendments (from architecture + accessibility review)

### Architecture Fixes
1. **Phase 0a expanded**: Must include `PrismRaterSchema`, `PrismRaterScoresSchema`, and `AiScoresJsonSchema` (for paste parser) alongside `ProjectCanvasSchema`. These are prerequisites for Items 3+4.
2. **Mode toggle dirty-state check**: Individual→Group toggle must check `formState.isDirty` and show confirmation dialog in BOTH directions, not just Group→Individual.
3. **`calculateGroupStats` call site specified**: Called via `useMemo` in `GroupScoringPanel`, NOT stored as derived state in Zustand. Consistent with codebase pattern (pure calculations in lib, computed in components).
4. **Phase 2→3 handoff spec**: Phase 2 adds to `PrismScoringView.tsx`: (a) "Generate AI Prompt" button in header, (b) PromptGeneratorModal import + state. Phase 3 must preserve these and add: (c) mode toggle, (d) conditional render of GroupScoringPanel vs PrismScoringForm.
5. **LOC estimate raised**: Realistic total 1,200-1,400 LOC (up from 1,020).

### Accessibility Fixes
6. **ScoreButtonGroup**: All instances (existing + new) must use `role="radiogroup"` with `aria-label="{subfactor} score"`. Individual buttons use `role="radio"` with `aria-checked`. Arrow left/right navigates within group. Tab moves to next group.
7. **Debate zone icon**: Add `<AlertTriangle className="h-3.5 w-3.5 shrink-0" />` inline with "High disagreement" text. One small icon, not clutter.
8. **JSON paste textarea**: Must have `<Label htmlFor="ai-json-paste">Paste AI JSON response</Label>`. Error container: `<div role="alert" aria-live="polite">`.
9. **Onboarding callout**: `<div role="status">` on banner. `<Button aria-label="Dismiss group mode introduction">Got it</Button>`.

---

## Phase 0: Prerequisites (parallel haiku+sonnet, ~20 min)

| Task | File | Change | Model | LOC |
|-|-|-|-|-|
| 0a-types | `types/prism-project.ts` | Add `ProjectCanvasSchema` (**5** freetext fields: productDescription, targetMarket, valueProposition, technicalApproach, **competitiveLandscape**). Add `canvas?: ProjectCanvas` to `PrismProjectSchema`. | haiku | ~25 |
| 0a-schemas | `types/prism-evaluation.ts` | Verify/add `PrismRaterSchema`, `PrismRaterScoresSchema`. Create `AiScoresJsonSchema` = `z.object({ scores: z.record(z.number().min(0).max(10)), reasoning: z.record(z.string()).optional() })` for JSON paste parser. | sonnet | ~30 |
| 0b | `lib/prism-calculator.ts` | Implement `calculateGroupStats(allRaterScores, criteriaIds)` → `{ stdDevByCriterion, debateZones, meanByCriterion }`. | sonnet | ~60 |
| 0b-test | `lib/__tests__/prism-calculator.test.ts` | Unit tests: 3 raters, verify σ, verify debate zone at threshold. | sonnet | ~40 |
| 0c | `components/prism/criteria-scoring.tsx` | Audit + fix any `<input type="range">` slider violations → replace with ScoreButtonGroup using `role="radiogroup"` + roving tabindex. | sonnet | ~30 |

**Gate: `npm run test`**

---

## Phase 1: Core Features (parallel — no file conflicts)

### Item 1: Project Canvas (sonnet, ~140 LOC)

**Files:**
- Create: `components/prism/ProjectCanvas.tsx`
- Modify: `components/pipeline/ProjectDetailView.tsx` (add Canvas section)

**Visual spec (from frontend-design + UI designer review):**
- Collapsible `<Card>` on ProjectDetailView, above PRISM Scoring / Financials action cards
- **Document anatomy style** — NOT a standard form:
  - Paper texture bg: `bg-[#fafaf8] dark:bg-slate-900/50`
  - Playfair Display italic labels as section markers (thin rules between sections)
  - **5** freetext `<Textarea>` fields via React Hook Form + shadcn Form:
    1. "Product Description" — placeholder: "What is the product? What does it do?"
    2. "Target Market" — "Who is the customer? What unmet need does it address?"
    3. "Value Proposition" — "Why is this better than alternatives? What's the unique advantage?"
    4. "Technical Approach" — "What is the technology basis? What's the development path?"
    5. "Competitive Landscape" — "Who are the key competitors? What is your competitive advantage?" *(Required for AI to score MA3 Weak Competition and PA3 Value for Money)*
  - 2 read-only derived fields displayed as `<Badge>` pills:
    - Strategic Alignment → `innovationType` + `processVariant`
    - Team → `sponsor` + `lead`
  - Auto-save via debounced `updatePrismProject` (no submit button)
  - Default open if any field populated; collapsed with "Complete your project brief" CTA if empty
  - **First-time users**: pre-filled with Robo-Crop example data (UX researcher rec)

**Upgrade from haiku → sonnet** because the document-style layout requires judgment calls on typography and spacing.

### Item 3: AI Rater Modal with JSON Parse (sonnet, ~280 LOC)

**Files:**
- Create: `components/prism/AddAiRaterModal.tsx`
- Modify: `components/prism/PrismScoringView.tsx` (add trigger buttons)

**Visual spec:**
- shadcn `<Dialog>` at 640px max-width
- **Two tabs** (shadcn Tabs): "Paste JSON" (primary, default) | "Manual Entry" (fallback)
- **Paste JSON tab:**
  - `<Textarea>` with placeholder showing expected JSON shape
  - On paste: show parsing states (ui-ux-pro-max severity High):
    - Parsing: `<Spinner>` + "Parsing AI response..."
    - Success: green checkmark + "20/20 scores parsed" + preview table
    - Error: red inline errors per field, "This looks like plain text — did you copy the full AI response?"
  - Zod schema validates all 20 sub-factor IDs and score ranges (0-10)
  - Also extracts `reasoning` per sub-factor if present
- **Manual entry tab:**
  - 7 criterion accordions (mirrors existing PrismScoringForm pattern)
  - Each accordion: 2-3 sub-factor rows with discrete 0-10 button groups
  - Low/high anchor text from PRISM_CRITERIA
- **Modal header:** rater name field (default "AI Run #N") + **live Ps badge** updating as scores change
- On save: creates `PrismRater` with `type: 'ai-generated'`, triggers group stats recalculation
- **"Run Again" button:** after save, show in Group panel to start another AI run (accumulates raters)

### Phase 1 can run in parallel: Item 1 touches ProjectDetailView, Item 3 touches PrismScoringView — no file conflicts.

---

## Phase 2: Prompt Generator + Debate Zones (parallel)

### Item 2: AI Prompt Generator Modal (sonnet, ~120 LOC)

**Files:**
- Create: `components/prism/PromptGeneratorModal.tsx`
- Modify: `lib/prompt-generator.ts` (add canvas fields + JSON output schema)
- Modify: `components/prism/PrismScoringView.tsx` (add trigger button)

**Visual spec (terminal aesthetic from frontend-design):**
- shadcn `<Dialog>` at 600px max-width
- **Terminal-style content area:**
  - Background: `bg-[#0d1f35]` (deep navy)
  - Header bar: `>_ PRISM PROMPT ENGINE v1.0` in `text-xs uppercase tracking-widest text-slate-400`
  - Prompt text: `font-mono text-sm text-amber-400 leading-relaxed`
  - Scrollable: `max-h-[60vh] overflow-auto`
- **"Copy to Clipboard" button** with checkmark state, labeled "Copy to Terminal"
- **Stays open after copy** — user needs to see it while switching to their AI tool (UX researcher rec)
- **Canvas completeness gate:** if canvas is empty, show yellow warning "Project brief is incomplete — AI results will be less accurate" but button remains clickable (warning, not block — UX researcher rec)

**Prompt content enhancements:**
- Inject canvas fields into project context section
- Append structured JSON output schema:
  ```
  Return your evaluation as JSON:
  {
    "scores": { "PA1": <0-10>, "PA2": <0-10>, ..., "EF2": <0-10> },
    "reasoning": { "PA1": "explanation...", ..., "EF2": "explanation..." }
  }
  ```

**Upgrade from haiku → sonnet** for the terminal aesthetic requiring precise styling.

### Item 5: Debate Zone Visualization (sonnet, ~120 LOC)

**Files:**
- Create: `components/prism/DebateZonePanel.tsx`
- Modified by: `components/prism/GroupScoringPanel.tsx` (Phase 3, renders this)

**Visual spec (revised from frontend-design critique + a11y fix):**
- **Grouped horizontal bar chart** per criterion (ui-ux-pro-max chart recommendation: "Bar Chart for Compare Categories"):
  - One bar cluster per criterion (7 rows)
  - Bars colored by rater (human = navy, AI = amber)
  - σ value displayed as inline text right of bars
- **Threshold line** at σ = 1.5 drawn across the chart
- Criteria below threshold: neutral styling
- Criteria above threshold: `border-l-4 border-l-[#e11d48]` left accent + **`<AlertTriangle>` icon** + "High disagreement" text (a11y: color + icon + text, per CLAUDE.md mandate)
- **Only renders with 2+ raters.** With <3 raters: "⚠ Limited data — add more raters for reliable consensus measurement"
- **Dormant state** when 0-1 raters: grayed placeholder section, not hidden entirely

---

## Phase 3: Group Scoring Panel (sequential, depends on Phases 1+2)

### Item 4: Group Scoring Panel (sonnet, ~260 LOC)

**Files:**
- Create: `components/prism/GroupScoringPanel.tsx`
- Modify: `components/prism/PrismScoringView.tsx` (mode toggle + conditional render)
- Modify: `store/prism-evaluation-slice.ts` (addRater, removeRater, toggleMode actions)

**Visual spec (from UI designer placement review):**

**Mode toggle:** Segmented control (shadcn Tabs, keyboard accessible via arrow keys) in PrismScoringView header row, right side. `Individual | Group`. Per-evaluation setting.
- Individual → Group: check `formState.isDirty` — if unsaved scores, show confirmation "Save scores before switching?" (Save + Switch / Switch without saving / Cancel). Existing rater becomes "Rater 1 (Human - Primary)".
- Group → Individual: confirmation dialog — "Scores will be averaged into a single view. Rater-level data is preserved and restored if you switch back."

**`calculateGroupStats` call site:** `useMemo` in GroupScoringPanel (NOT stored in Zustand). Recomputes when `raterScores` array changes. Consistent with codebase pattern: pure calculations in lib, computed in components.

**Phase 2→3 handoff for PrismScoringView.tsx:** Phase 2 adds: (a) "Generate AI Prompt" Button in header row, (b) PromptGeneratorModal import + open state. Phase 3 adds: (c) mode toggle segmented control in header, (d) conditional render — Individual shows PrismScoringForm, Group shows GroupScoringPanel. Phase 3 agent MUST preserve Phase 2's additions.

**Layout when Group mode active — REPLACES left column (not alongside):**
```
[4-Step Workflow Breadcrumb: Canvas ✓ → Prompt → AI Results → Compare]

[Rater Badges Bar]
  [👤 Primary (Human)] [🤖 AI Run #1] [🤖 AI Run #2] [+ Human] [+ AI Rater] [Generate Prompt]

[CONSENSUS QUALITY ——————————————— n=3 raters]

[Per-Rater Accordion]
  ▸ Primary (Human): PA 8.0 | MA 7.5 | LMS 5.0 | LTS 7.0 | CNL 8.0 | TF 7.0 | EF 8.5
  ▸ AI Run #1: PA 7.0 | MA 8.0 | LMS 6.0 | LTS 6.5 | CNL 7.5 | TF 7.5 | EF 9.0
  ▸ AI Run #2: PA 7.5 | MA 7.5 | LMS 5.5 | LTS 7.0 | CNL 8.0 | TF 7.0 | EF 8.0

[Side-by-Side Comparison — NOT averaged per Cooper's methodology]
  👤 Human Consensus:  PA 8.0 | MA 7.5 | LMS 5.0 | ... → Total: 74.0 → Ps: 68%
  🤖 AI Assessment:    PA 7.0 | MA 8.0 | LMS 6.0 | ... → Total: 71.5 → Ps: 64%
  Δ  Delta:            PA -1.0 | MA +0.5 | LMS +1.0 | ... (amber where |Δ| > 1.5)

[Debate Zone Panel — grouped bars + threshold line]
```

**CRITICAL (Cooper domain review v2.1):** Do NOT average human + AI scores into a single pooled Ps. Cooper treats AI as a separate reference evaluator. Show two independent Ps values side-by-side. The right column shows BOTH: "Human Ps: 68%" and "AI Ps: 64%" with the delta. Debate zones highlight criteria where the two diverge, not where raters have high σ in a pooled average. The σ threshold (1.5) is a UX design choice, not a Cooper-derived parameter — label it as such in the UI.

**Progressive disclosure (UX researcher mandatory):**
- First visit: Individual mode only, no toggle visible
- Contextual callout on first visit: "Score with AI — switch to Group mode to add AI and human raters" anchored to where the toggle would be. Dismiss + localStorage remember.
- After first dismiss: mode toggle visible permanently

**Onboarding callout spec:**
- Dismissible banner, not a modal tour
- `bg-[#1e3a5f]/5 border border-[#1e3a5f]/20 rounded-lg px-4 py-3`
- Lightbulb icon + text + "Got it" dismiss button
- localStorage key: `prismos-group-mode-callout-dismissed`

---

## Execution Map

```
Phase 0: [0a canvas types] [0b groupStats + tests] [0c slider fix]  ← parallel
            |
Phase 1: [Item 1 canvas UI] [Item 3 AI rater modal]  ← parallel
            |
Phase 2: [Item 2 prompt modal] [Item 5 debate panel]  ← parallel
            |
Phase 3: [Item 4 GroupScoringPanel]  ← sequential (wires everything)
            |
         === BUILD + TEST GATE ===
```

## Agent Budget

| Model | Tasks | Est. Lines |
|-|-|-|
| haiku | 0a-types | ~20 |
| sonnet | 0a-schemas, 0b, 0b-test, 0c, Item 1, Item 2, Item 3, Item 4, Item 5 | ~1,280 |
| **Total** | 10 tasks | **~1,300 LOC** |

*Note: Raised from 1,020 per architecture critique. Item 3 (AI Rater) likely 300-350, Item 4 (Group Panel) likely 300+.*

## Risk Register

| Risk | Mitigation |
|-|-|
| AI JSON parsing fails on non-standard output | Zod safeParse + "plain text detected" message + manual fallback tab |
| Mode toggle loses data | Confirmation dialog + never delete, only hide |
| criteria-scoring.tsx slider fix breaks tests | Phase 0 test gate before proceeding |
| 20 button groups overwhelming in AI Rater modal | Accordion by criterion (max 3 sub-factors visible at once) |
| Debate zones misleading with only 2 raters | Warning badge + "Limited data" message when <3 raters |
| Canvas fields empty when prompt generated | Yellow warning state (still clickable), not hard block |
| Context switching pain (copy out, paste back) | Keep prompt modal open; persistent "Paste AI Results" button; auto-detect JSON on focus |
| Cognitive overload on scoring page | Progressive disclosure: Group mode hidden until user opts in |
| First-time user confusion | Contextual callout (not tour), Robo-Crop canvas pre-fill |
| Dark mode not considered | All new components use CSS variable tokens, terminal modal explicitly dark |
