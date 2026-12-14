# Dashboard, portfolio, strategy, scenarios and the shell

> Dated audit (history, not instructions). Reviewer A of the 2026-12-14 UI/UX/AX walk, against a frozen production build of main at aae14ee in localStorage mode. Findings were fixed as the walk went; each one says where. Screenshots stayed in the review session and are not in the repo.

38 findings: 0 critical, 3 high, 18 medium, 17 low; 38 fixed, 0 open or partly fixed.

## Findings

**A-01 · high · Product Roadmap Timeline opens scrolled to today, so no project name or lane label is visible**
- Where: /portfolio
- Evidence: The label column lives inside the same horizontally scrolling SVG as the bars, and the timeline auto-scrolls so today sits a third of the way in. Measured on load (sample data): region [role=region][aria-label="Product roadmap"] scrollLeft 566 of 1716 at 1440, 894 of 1716 at 768, 882 of 1648 at 375; 0 of 11 lane/project <text> labels fall inside the visible box at any width. The 8 bars float with no names, and the one launched (solid) bar, UV Stabilizer Package (Jun 2025), is also scrolled off, so the subtitle 'Solid bars: launched' has nothing visible to refer to. The same happens in dark and in the printed /portfolio page.
- Repro: 1. Fresh context, open /dashboard, wait for 'Start Fresh'. 2. Open /portfolio at 1440x900 (or 768, 375). 3. Look at the Product Roadmap Timeline card: bars only, no project or lane names.
- Rule: AGENTS.md Charts: 'Label directly.' User harm: the roadmap cannot be read without scrolling left inside the chart, which scrolls today and most bars away.
- Status: fixed in #65

**A-02 · high · OKR Coverage bars shrink unevenly and invert: the objective with the most projects gets the shortest or no bar**
- Where: /portfolio, /portfolio/review
- Evidence: Bar widths measured with getBoundingClientRect (sample data; values 3, 2, 1 projects, style widths 60%/40%/20%): /portfolio 1440: 65px, 74px, 41px (2 projects longer than 3); 1280: 0, 0, 2px; 768: 0, 6, 14px (fully inverted); 640: 93, 93, 46px. /portfolio/review 768: 31, 40, 34px. Correct only at some widths (1024: 235, 157, 78). Cause: OkrCoverage.tsx:63-69 puts a %-width bar span (no shrink-0) next to a whitespace-nowrap label in a flex row; flex-shrink takes the most from the widest bars.
- Repro: 1. Load sample data (fresh /dashboard). 2. Open /portfolio at 1440x900. 3. Compare the OKR Coverage bars for 'Grow circular-economy sales' (3 projects) and 'Win in vehicle electrification' (2 projects): the 3-project bar is shorter. 4. Resize to 768: the 3-project bar disappears.
- Rule: AGENTS.md Charts: 'Honest scales. Bars start at zero.' A bar's length must track its value.
- Status: fixed in #65

**A-03 · high · Mobile sidebar sheet stays open after choosing a page**
- Where: all app routes (shell) at 375
- Evidence: At 375 (and any width under 768, including 1440 at 200% zoom = 720 px) the sidebar is a Sheet dialog. Tapping 'Strategy' navigates to /strategy but the sheet stays open over ~77% of the screen; focus stays on the Strategy link, so the route's heading focus never happens. The sheet has no visible close button (shared/ui/sidebar.tsx:206 '[&>button]:hidden'); the user must find the strip of page to the right and tap it. Reproduced in light and dark, 2 runs each.
- Repro: 1. Viewport 375x812, sample data. 2. /dashboard, tap the 'Toggle Sidebar' button in the header. 3. Tap 'Strategy'. 4. The URL is /strategy and the sheet is still open.
- Rule: User harm: every page change from the main navigation on a phone needs a second, undiscoverable tap; WCAG 2.4.3 (focus not moved to the new page).
- Status: fixed in #65

**A-04 · medium · Mobile sheet: first Escape closes an invisible tooltip, and closing the sheet drops focus to <body>**
- Where: all app routes (shell) at 375
- Evidence: With the sheet open, Tab to 'Dashboard': a Radix tooltip opens (data-state=delayed-open) even though it is hidden on mobile. Escape #1 closes only that tooltip (sheet still open, focus still on the link); Escape #2 closes the sheet. After any close (Escape, overlay tap) document.activeElement is BODY, not the 'Toggle Sidebar' trigger, because SidebarTrigger is not a SheetTrigger.
- Repro: 1. 375x812, /dashboard. 2. Focus the header 'Toggle Sidebar' and press Enter. 3. Press Tab twice (focus on 'Dashboard'). 4. Press Escape: the sheet stays open. 5. Press Escape again: it closes and focus is on <body>.
- Rule: WCAG 2.1.1 / 2.4.3; brief: focus must never be lost to <body> after a dialog closes.
- Status: fixed in #65

**A-05 · medium · Start Fresh, Load Sample Data and Import confirmations drop focus to <body>**
- Where: /dashboard
- Evidence: Start Fresh dialog: Escape or Cancel -> activeElement BODY (1440 light, 1440 dark, 375). Confirm 'Start fresh' -> BODY. 'Load Sample Data' (direct, or after its Replace-all confirm) -> BODY. Import template.csv then Escape -> BODY. Opening is correct (focus on Cancel, trap holds: Tab cycles Start fresh/Cancel). Cause: ReplaceAllDialog is a controlled AlertDialog with no Trigger (composition/data/ui/ReplaceAllDialog.tsx:96-107), and after a replace the strip re-renders without the button that had focus.
- Repro: 1. Sample data, /dashboard. 2. Tab to 'Start Fresh', press Enter. 3. Press Escape. 4. Press Tab: focus restarts at 'Skip to main content'.
- Rule: WCAG 2.4.3 Focus Order; brief: 'never lost to <body> after a dialog closes'.
- Status: fixed in #63

**A-06 · medium · After Dismiss the guided tour, Load Sample Data and Add Project are gone for good, even on an empty portfolio**
- Where: /dashboard
- Evidence: Dismiss sets welcomeDismissed (persisted). Afterwards getByRole('button', {name:'Take a Tour'}) count is 0 on the dashboard; DemoDataBanner.tsx:117 is the only caller of startTour. On an empty portfolio (Start Fresh, then Dismiss) the dashboard shows only 'No Active Projects' / 'No Scored Projects to Map' with no next step. The strip also hides itself once the user has their own projects (DemoDataBanner.tsx:40), so a user who imports data can never take the tour.
- Repro: 1. Sample data, /dashboard. 2. Click Start Fresh, confirm. 3. Click Dismiss (X) on the strip. 4. Reload: no tour, no Load Sample Data, no Add Project anywhere on the dashboard.
- Rule: Empty-state convention (e2e/empty-states.spec.ts U-12: 'an empty portfolio says so and offers the next step'); user harm: onboarding cannot be retaken.
- Status: fixed in #65 and #70 (an empty portfolio keeps its sample-data strip in #65; Take a Tour in the sidebar footer, on every page, in #70)

**A-07 · medium · 'Request gate review' drops focus to <body> and has no undo**
- Where: /dashboard
- Evidence: In the gate monitor, Enter on the first 'Request gate review' replaces the button with the status 'Review requested Dec 14, 2026'; activeElement becomes BODY (1440 light/dark, 375). The request is saved at once (still there after reload) and the dashboard offers no way to withdraw it. The four buttons also share one name with no project in it.
- Repro: 1. Sample data, /dashboard. 2. Tab to the first 'Request gate review', press Enter. 3. Press Tab: focus restarts at the top of the page.
- Rule: WCAG 2.4.3 Focus Order; user harm: an accidental press records a request that only a later gate decision clears.
- Status: fixed in #64

**A-08 · medium · Chart data tables that scroll sideways at 375 cannot be reached by keyboard**
- Where: /dashboard, /portfolio, /portfolio/review at 375
- Evidence: With 'Table' toggled, axe reports scrollable-region-focusable on 'figure > .overflow-auto.relative.w-full': /dashboard Portfolio Map table; /portfolio Strategic Buckets, Roadmap, Newness Matrix and Portfolio Map tables; /portfolio/review Strategic Buckets table. The wrappers scroll (scrollWidth > clientWidth) and have tabIndex -1 with no focusable content, so the right-hand columns (ECV, Resources remaining, Status) are out of keyboard reach in browsers without focusable scrollers.
- Repro: 1. 375x812, sample data, /portfolio. 2. Press each chart's 'Table' button. 3. Run axe: scrollable-region-focusable on 4 table wrappers.
- Rule: WCAG 2.1.1 Keyboard (axe scrollable-region-focusable).
- Status: fixed in #65

**A-09 · medium · Dark theme: a pressed 'Table' toggle loses its label on hover (1.21:1)**
- Where: /dashboard, /portfolio, /portfolio/review, /scenarios, dark theme
- Evidence: After pressing any ChartFrame 'Table' toggle, hovering it renders the label #0c1017 on #1d2330 (axe color-contrast 1.21:1). The class list has hover:text-accent-foreground (near-black in dark) while aria-pressed:bg-secondary overrides the hover background (shared/components/ChartFrame.tsx:68). Light theme is fine.
- Repro: 1. Dark theme, sample data, /dashboard. 2. Click 'Table' on Stage Funnel. 3. Keep the pointer on it: the 'Table' label is near-invisible.
- Rule: WCAG 1.4.3 Contrast (Minimum), in the hover state.
- Status: fixed in #65

**A-10 · medium · Several chart marks are under the 3:1 the chart rules require**
- Where: /dashboard, /portfolio, /scenarios at 1440
- Evidence: Mark vs card measured at 1440: Portfolio Map context bubbles rgb(157,168,184) on white = 2.41:1 (light) and rgb(84,98,118) on rgb(21,26,35) = 2.81:1 (dark); On Hold bubble rgb(225,146,56) = 2.51:1 (light) - all from fillOpacity 0.8 (PortfolioBubbleChart.tsx:301). Innovation Mix / Innovation Balance 'Incremental' bar #88ade0 = 2.31:1 (light). Roadmap projected bars 1.54-2.46:1 (light) and 1.82-2.41:1 (dark) from fillOpacity 0.55 (ProductRoadmapTimeline.tsx:283). Newness matrix context bubbles 2.59:1 (light). modules/projects/ui/chart-colors.ts documents the ramp's light end as '>= 2:1', below the rule.
- Repro: 1. Sample data, /portfolio at 1440 in light, then dark. 2. Compare the gray Active bubbles, the pale Incremental bar and the dashed roadmap bars against the card.
- Rule: AGENTS.md Charts: 'Check colors with the dataviz validator in both themes: marks 3:1 on the card'; WCAG 1.4.11 Non-text Contrast.
- Status: fixed in #65

**A-11 · medium · Optimizer infeasible message reads 'Try a budget ≥ $$1K.' and suggests the budget already entered**
- Where: /scenarios
- Evidence: Budget 1000 with 'MILP (exact optimum)' or 'MILP — Scenario Mean', Run: 'No feasible portfolio at this budget — every project's cost exceeds it. Try a budget ≥ $$1K.' OptimizerCompareCard.tsx:229 has a literal '$' before the template expression, and the amount is bindingConstraint.max, which is the entered budget, not the cheapest project.
- Repro: 1. Sample data, /scenarios. 2. Budget 1000, Algorithm 'MILP (exact optimum)'. 3. Run.
- Rule: User harm: wrong guidance (asks for the budget the user already typed) and a typo in a number.
- Status: fixed in #65

**A-12 · medium · A loaded saved scenario is overwritten by every checkbox click, although the page shows an 'Update' button**
- Where: /scenarios
- Evidence: Saved 'Untitled Scenario' with 9 projects; loaded another scenario, then loaded it back and unticked one project without pressing Update. localStorage prismos-scenarios changed at once from 'Untitled Scenario:9' to ':8'. ScenarioPageContent.tsx:73-76 writes through toggleProjectInScenario/updateScenario. Unsaved scenarios, by contrast, keep edits local until Save.
- Repro: 1. /scenarios, Save (name it). 2. Load 'New scenario', then load the saved one from 'Load saved scenario'. 3. Untick a project; do not press Update. 4. Reload and load it again: the project is still unticked.
- Rule: User harm: exploring a saved scenario silently changes it; there is no undo or revert.
- Status: fixed in #65

**A-13 · medium · Saved scenarios cannot be deleted**
- Where: /scenarios
- Evidence: No control on /scenarios has a delete/remove name (count 0) and the 'Load saved scenario' listbox has only options. deleteScenario exists in modules/scenarios/state/scenario-slice.ts:102 but no UI calls it, so every saved (or accidentally double-saved) scenario stays in the list until Settings > Clear All Data.
- Repro: 1. /scenarios, Save a scenario. 2. Look for a way to delete it on the page or in the Load list: none.
- Rule: User harm: the list of scenarios can only grow; the brief's 'saved scenarios load/delete' flow does not exist.
- Status: fixed in #65

**A-14 · medium · Focus is lost after running either optimizer**
- Where: /scenarios
- Evidence: Optimizer card: with 'MILP (exact optimum)' or 'MILP — Scenario Mean', Run -> activeElement BODY, because the focused Run button is disabled while loading (OptimizerCompareCard.tsx:164). Greedy keeps focus. Projects card 'Optimize' panel: Run (#optimize-panel) applies the selection, unmounts the panel and leaves focus on BODY with no message about what changed (ScenarioProjectList.tsx:54-61). Seen at 1440 light/dark and 375.
- Repro: 1. /scenarios, Budget 5000000, Algorithm MILP, focus Run and press Enter: focus goes to <body>. 2. Press 'Optimize', type 3000000, Enter on Run: panel closes, focus on <body>, 7 projects silently unticked.
- Rule: WCAG 2.4.3 Focus Order; WCAG 4.1.3 (the selection change is not announced).
- Status: fixed in #65

**A-15 · medium · Portfolio PI and Resource Utilization count resources of projects that have no ECV**
- Where: /scenarios
- Evidence: Sample data: Portfolio PI 1.45 with all ticked; untick 'AI Formulation Assistant' (AI adoption, ECV null) -> 1.48; untick 'Laser-Marking Additive' (Gate 1, ECV null) -> 1.51; Total ECV stays $20.8M throughout. scenario-engine.ts:21-26 sums ecv ?? 0 over every included project and divides by every resourcesRemaining, so a project with no ECV counts as worth $0.
- Repro: 1. Sample data, /scenarios. 2. Note Portfolio PI 1.45. 3. Untick 'AI Formulation Assistant': PI 1.48 though no ECV changed.
- Rule: AGENTS.md: 'AI-adoption projects have no ECV ... ECV null with no PI'; ECV is null at Gate 1; GLOSSARY: 'The optimizers rank by PI and skip projects without an ECV.' Treating null as 0 understates PI.
- Status: fixed in #65

**A-16 · medium · Cooper set: ThermalShield Pro Coating is a Lite project at Gate 4, a gate Lite does not have**
- Where: /portfolio/review, /dashboard, /scenarios
- Evidence: After Load Cooper Case Studies, /portfolio/review row 2 reads 'ThermalShield Pro Coating 4 Active $3.8M $280K 13.48'. composition/demo/demo-portfolio.ts:406-411: stage 'testing', gateNumber 4, processVariant 'lite'. Lite has gates 1, 3, 5 and opens Testing at Gate 3 (modules/projects/model/stage-gate-map.ts:43). Its ECV ($3.8M), PI (13.48, rank 2) and map position use the Gate 4 formula.
- Repro: 1. Settings > Data Management > Load Cooper Case Studies > Replace all data. 2. Open /portfolio/review: ThermalShield shows Gate 4.
- Rule: AGENTS.md: 'ECV depends on the gate'; Key fields: processVariant lite (1, 3, 5).
- Status: fixed in #65

**A-17 · medium · Bucket target validation contradicts itself and never marks the bad field**
- Where: /strategy
- Evidence: Targets 105, -5, 0, 0 show 'Total: 100% (must be 100%)' and Save toasts 'Bucket targets must sum to 100%' - the real problem (out of 0-100) is never stated. 45.4, 35, 15, 5 also shows 'Total: 100% (must be 100%)' because the total is rounded with toFixed(0). No input gets aria-invalid or a message (BucketTargetsCard.tsx:20-31, 58-68).
- Repro: 1. /strategy. 2. Set the four targets to 105, -5, 0, 0. 3. Read the total line, press Save.
- Rule: WCAG 3.3.1 Error Identification, 3.3.3 Error Suggestion.
- Status: fixed in #65

**A-18 · medium · Printing the scenario page shows every ticked project as unticked**
- Where: /scenarios (print) at 1440
- Evidence: Chromium print/PDF of /scenarios: all 9 ticked checkboxes print as empty boxes, while Total ECV prints $20.8M and Projects 9. The checked state is a bg-primary background with a white check icon; print drops backgrounds. The Save button prints as faded text.
- Repro: 1. Sample data, /scenarios. 2. Print to PDF (Letter).
- Rule: AGENTS.md UI: 'A color that must print as a background ... needs [print-color-adjust:exact]'. User harm: a printed scenario shows the opposite selection.
- Status: fixed in #65

**A-19 · medium · Ranking table columns have no gap at 375: numbers run together**
- Where: /portfolio/review at 375
- Evidence: Header reads 'GateStatus' and 'ECVRemaining'; cells read '$450K15.51', '$2.6M-0.31' (sample) and '$380K13.52', '$4.0M-0.02' (Cooper). Only the # column has padding (PortfolioReview.tsx:95-117).
- Repro: 1. 375x812, sample data, /portfolio/review. 2. Read the Ranked by Productivity Index table.
- Rule: User harm: PI and remaining resources misread on the review pack ('$2.6M-0.31' reads as a range).
- Status: fixed in #65

**A-20 · medium · Optimize panel ignores an invalid resource constraint without a message**
- Where: /scenarios
- Evidence: In the Projects card 'Optimize' panel, Run with '-5' or empty does nothing: the panel stays, no message, no aria-invalid, no toast (ScenarioProjectList.tsx:55-56 returns silently). The optimizer card's Run is disabled for 0 or -100 with no reason shown.
- Repro: 1. /scenarios, press Optimize. 2. Type -5, press Run: nothing happens.
- Rule: WCAG 3.3.1 Error Identification.
- Status: fixed in #65

**A-21 · medium · Header toggles do not expose their state**
- Where: all app routes (shell)
- Evidence: 'Toggle dark mode' keeps the same name in both themes and has no aria-pressed; the 'Toggle Sidebar' trigger has no aria-expanded/aria-controls (desktop collapse and mobile sheet). Screen-reader users cannot tell the current theme or whether the sidebar is open.
- Repro: 1. /dashboard. 2. Inspect the header buttons: <button aria-label="Toggle dark mode"> with no aria-pressed; <button data-sidebar="trigger"> with no aria-expanded.
- Rule: WCAG 4.1.2 Name, Role, Value (state of toggle controls).
- Status: fixed in #65

**A-22 · low · Printing /portfolio splits chart cards across pages**
- Where: /portfolio (print) at 1440
- Evidence: PDF of /portfolio (Letter): OKR Coverage starts at the foot of page 1 and continues on page 2; the Portfolio Map title is on page 2 and its plot on page 3; the roadmap prints without names (see A-01). The dashboard keeps cards whole (break-inside: avoid, tested in e2e/print.spec.ts); /portfolio does not.
- Repro: 1. Sample data, /portfolio. 2. Print to PDF (Letter).
- Rule: User harm: printed portfolio charts are cut in two.
- Status: fixed in #65

**A-23 · low · Minus signs print and render spaced ('- $807K', '- 0.31'): the 2026-12-09 P2 item has come back in the ranking table**
- Where: /portfolio/review
- Evidence: Ranking table: Strain-Indicating Pigment System shows '- $807K' and PI '- 0.31'; Cooper NovaBind '- $68K', '- 0.02'. The numeric cells use tabular-nums with an ASCII hyphen-minus, whose tabular width leaves a gap (PortfolioReview.tsx:111-117).
- Repro: 1. Sample data, /portfolio/review. 2. Read row 7's ECV and PI on screen or in print.
- Rule: Previous review P2: 'tabular-nums ... spaces the hyphens ... "- 0.31"'.
- Status: fixed in #65

**A-24 · low · Review pack prints on 3 pages with a third page holding only Key Results**
- Where: /portfolio/review (print) at 1440
- Evidence: PDF (Letter, light and dark): page 1 ends after Strategic Buckets, page 2 is ~60% full (End Markets, OKR Coverage), page 3 holds only the Key Results table.
- Repro: 1. Sample data, /portfolio/review. 2. Print to PDF (Letter).
- Rule: User harm: a 'one review pack' handout runs to an extra, mostly empty page.
- Status: fixed in #70 (compact chart rows and tighter print spacing: two Letter pages)

**A-25 · low · AI-adoption project shows ECV '—' and the note blames 'no ECV yet'**
- Where: /portfolio/review
- Evidence: Ranking table row 'AI Formulation Assistant 2 Active — $240K —'. The note says 'Projects without a PI (no ECV yet, or nothing left to spend) are listed last', but an AI-adoption project never gets an ECV.
- Repro: 1. Sample data, /portfolio/review. 2. Read row 9 and the note under the table.
- Rule: AGENTS.md: 'Say AI_ADOPTION_NO_ECV where the ECV would show.'
- Status: fixed in #65

**A-26 · low · Roadmap bar tooltips show launch dates a day early west of UTC, in another format**
- Where: /portfolio
- Evidence: With timezone America/Los_Angeles the bar <title> reads 'PCR-Ready Color Concentrate: 3/10/2025 → 1/31/2027 (projected)' while the table and data say Feb 1, 2027 (UV Stabilizer: 6/1/2025 vs Jun 2, 2025). ProductRoadmapTimeline.tsx:292-295 uses new Date(date-only).toLocaleDateString().
- Repro: 1. Browser timezone America/Los_Angeles, sample data, /portfolio. 2. Hover the PCR-Ready roadmap bar.
- Rule: AGENTS.md UI: 'A date-only string ... Show it with formatDate ... new Date("2026-02-24") is UTC midnight, the day before west of UTC.'
- Status: fixed in #65

**A-27 · low · Roadmap and Newness matrix: SVG names are not the chart titles, and at 375 the matrix hides its 'New market' column**
- Where: /portfolio at 375
- Evidence: The roadmap SVG is named 'Product roadmap timeline: project bars by quarter, grouped by innovation type' and the matrix 'Newness Risk Matrix: 3x3 grid ...', not their finding titles. At 375 the matrix region shows only the Base and Familiar columns; the 'New' column with the Very High Risk cell and the axis title ('Market Newne...') are cut off with no scroll cue.
- Repro: 1. 375x812, sample data, /portfolio. 2. Look at the Newness / Risk Matrix card.
- Rule: AGENTS.md Charts: 'Pass the title as the Recharts root's aria-label too ... An HTML or SVG chart takes it the same way'.
- Status: fixed in #65

**A-28 · low · Roadmap and Newness matrix empty states are unframed instruction text**
- Where: /portfolio
- Evidence: Empty portfolio: the roadmap shows a dashed box 'Set a Target Launch Date on at least one project to populate the roadmap.' and the matrix a blue info alert 'Set Technology Newness and Market Newness on projects to populate this view.' (also in the Cooper set). Neither renders ChartFrame with a title, unlike every other empty chart ('No Scored Projects to Map').
- Repro: 1. Start Fresh. 2. Open /portfolio.
- Rule: AGENTS.md Charts: 'With nothing to plot, render the frame with its title and notes'; UI: 'No taglines, helper text'.
- Status: fixed in #65

**A-29 · low · On-Time Gate Rate and Pipeline Balance show a warning with no reason**
- Where: /portfolio
- Evidence: Kill Rate and Hit Rate tiles state their band ('Below the 30-50% band'); On-Time Gate Rate 44% and Pipeline Balance 59% (Cooper set 63%) show only an amber warning icon ('Needs attention' for screen readers) with no visible criterion.
- Repro: 1. Sample data, /portfolio. 2. Read the On-Time Gate Rate and Pipeline Balance tiles.
- Rule: User harm: the tile flags a problem without saying what threshold it missed.
- Status: fixed in #65

**A-30 · low · Optimizer section title is a styled div and its results carry explanatory copy**
- Where: /scenarios
- Evidence: 'Cooper-extending Optimizer' is a CardTitle <div> (not in the heading outline, which lists only 'Projects' and 'Innovation Balance') styled unlike SectionHeader. Results add 'Greedy already found the optimum here. Cooper's heuristic is at its best on this portfolio.', 'SCENARIO-MEAN MILP (USES MONTE CARLO P10 / P50 / P90 PER-PROJECT ECV WHEN AVAILABLE)' over three identical P10/P50/P90 badges ($19.2M) when no Monte Carlo data exists, and 10-11px labels.
- Repro: 1. /scenarios, Budget 5000000, Algorithm 'MILP — Scenario Mean', Run.
- Rule: AGENTS.md UI: 'One heading rhythm ... a section title is SectionHeader'; 'No taglines, helper text'; WCAG 1.3.1.
- Status: fixed in #65

**A-31 · low · Resource Utilization shows 0% when there is nothing to utilise**
- Where: /scenarios
- Evidence: Empty portfolio (or 'None' ticked): Resource Utilization '0%' while Portfolio PI correctly shows '—'. ScenarioMetrics.tsx:85-89 falls back to '0' when totalActiveResources is 0.
- Repro: 1. Start Fresh. 2. Open /scenarios.
- Rule: AGENTS.md UI: 'a value that is missing or does not apply shows NO_VALUE'.
- Status: fixed in #65

**A-32 · low · Strategy layout: long objective titles squeeze into a narrow column at 375; bucket inputs misaligned**
- Where: /strategy at 375
- Evidence: A 150-character objective title wraps over 14 lines in a ~110px column because Edit and Delete sit beside it. Bucket target inputs start at x=409 except Transformational at 411 (label wider than min-w-[140px]).
- Repro: 1. 375x812, /strategy, add an objective with a long title. 2. View its card. 3. At 1440 compare the four bucket inputs' left edges.
- Rule: User harm/polish: unreadable card header at phone width; ragged form column.
- Status: fixed in #65

**A-33 · low · Escape or Cancel discards a filled New Objective form without asking**
- Where: /strategy
- Evidence: Filled title (180 chars), a key result with title, unit and numbers, then Escape: dialog closes, and reopening shows an empty form; nothing is kept or confirmed.
- Repro: 1. /strategy, Add Objective. 2. Fill the title and a key result. 3. Press Escape, reopen: all fields empty.
- Rule: User harm: typed work lost on one key press.
- Status: fixed in #65

**A-34 · low · Collapsed sidebar clips the brand tile**
- Where: all app routes (shell) at 1440
- Evidence: With the sidebar collapsed (icon mode), the 32px PrismOS tile plus px-2 padding is wider than the 48px rail: its right rounded corners are cut flush with the sidebar edge and the mark sits off-centre.
- Repro: 1. /dashboard at 1440, press Ctrl+B (or the header 'Toggle Sidebar'). 2. Look at the logo.
- Rule: Polish.
- Status: fixed in #65

**A-35 · low · Strip Dismiss and the sidebar trigger lack the 44px hit area other icon buttons get**
- Where: /dashboard (shell) at 375
- Evidence: At 375 the dialog Close and citation buttons hit-test 44x44 (U-09), but the strip's Dismiss (28x28) and the header 'Toggle Sidebar' (28x28) hit-test only at 24 px. They pass WCAG 2.5.8 at 24 px.
- Repro: 1. 375x812, /dashboard. 2. Hit-test a 44px square around Dismiss and the header sidebar button: corners miss.
- Rule: App promise U-09 (e2e/touch-targets.spec.ts): 'Icon buttons keep their icon and grow an invisible hit area' to 44 px.
- Status: fixed in #65

**A-36 · low · Tour popover adds a duplicate banner landmark and fits phones poorly**
- Where: /dashboard (tour) at 375
- Evidence: On steps 1-2 (all steps at 375) axe reports landmark-no-duplicate-banner (driver.js renders the title in a <header>). At 375 step 1's popover covers the High Risk and Pending Ideas tiles it describes; step 2 says 'Hover for details' on a touch device. Over an empty portfolio step 2 still describes bubbles on a map that has none.
- Repro: 1. 375x812, /dashboard, Take a Tour. 2. Run axe on step 1; look at what the popover covers.
- Rule: axe best-practice landmark-no-duplicate-banner; copy that does not match the screen.
- Status: fixed in #65 and #70 (the popover title is a heading and the copy fits touch and empty maps in #65; at 375 px the KPI cards are two across and start at the top, so the popover fits below them, in #70)

**A-37 · low · 'Start fresh' confirm is styled as a primary action, not a destructive one**
- Where: /dashboard
- Evidence: The Start Fresh dialog removes 11 projects, 3 ideas, 11 gate reviews, 4 objectives and 2 scorecards, yet 'Start fresh' is the navy primary button; 'Delete Objective' on /strategy uses the destructive red.
- Repro: 1. Sample data, /dashboard, Start Fresh.
- Rule: Consistency: destructive actions should look destructive.
- Status: fixed in #63

**A-38 · low · Finding titles read badly with counts of one**
- Where: /dashboard, /scenarios
- Evidence: Filter 'Radical': '1 Active, Most in Scoping', 'Radical Leads: 1 of 1 Projects', '0 of 1 Projects Are Pearls'. Filter 'Incremental': '2 Active, Most in Discovery and Launch' (1 each), '1 of 1 Projects Is a Pearl'. Scenarios compare delta: '-1 projects'.
- Repro: 1. Sample data, /dashboard, press the Radical chip. 2. Read the three chart titles.
- Rule: AGENTS.md Charts: 'The title states the finding'.
- Status: fixed in #65
