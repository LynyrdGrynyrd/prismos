# UX and showcase: keyboard, states, content, print, design ceiling, chart speed, showcase packaging

This spec covers the 2026-12-09 UI review findings that no other spec owns, the Monte Carlo and chart performance findings (PERF-1, PERF-3, PERF-4's Monte Carlo half, PERF-5), the PLAN "Open issues" UI leftovers, and the phase 7E showcase package (case-study page, walkthrough script, deploy checklist). It touches `modules/portfolio/ui` (dashboard, portfolio page, review pack), `modules/projects/ui` (pipeline, project page), `modules/onboarding/ui` (tour, landing, case study), `modules/financials/ui` (Monte Carlo, ECV cards), `modules/scenarios/ui`, `modules/methodology`, `composition/shell`, `composition/settings`, `composition/data/ui`, `composition/demo`, `shared/components`, `shared/ui`, `app/globals.css`, app routes and `docs/showcase/`. Every item assumes the ADR-0001 move has landed: "Today" cites current paths, "Change" names target paths. Items owned elsewhere are referenced, not specified: PRISM keyboard C6, calculator C8/D15, guidance anchors D3, Ps labels K2/K3 (prism-ai, P-); data safety S1/S4/S5 and the destructive token (platform, X-); gate and stage transitions (gates, G-); OKRs and buckets (strategy, S-); PERF-2 (X-). PERF-4's PRISM-scoring half is not in this spec. Shared test tools this spec adds, with no new dependency: `e2e/axe.ts` (injects the installed axe-core 4 and runs the WCAG 2.0-2.2 A/AA tags), `e2e/keyboard.spec.ts`, `e2e/reflow.spec.ts`, and `shared/ui/__tests__/theme-tokens.test.ts` (parses `app/globals.css` and computes WCAG contrast; jsdom cannot, so vitest-axe component tests cover names and roles, and contrast runs in the token test or e2e axe).

Sources: "Cooper C1-C18" are the feature candidates and N1-N36 the source inventory of the 2026-12-09 Cooper research, which P-12 commits as `docs/research/30-cooper-ai-era-2024-2026.md`. "UI" ids (C1, S3, K7, D2, ...), SM-, PERF- and F ids are findings in the 2026-12-09 review, in git history (`git show 80889d4:docs/architecture/review-2026-12-09/README.md`). Item ids: G- gates, P- PRISM and AI, S- strategy, X- platform, U- UX and showcase. "PLAN" ids (7A, 7C.4, Open issues, ...) name sections of the maintainer's working plan, which is not in the repo; each item restates what it needs. File paths and line numbers are as of commit 582e2ec, before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` gives each file's new path.

## Items

### U-01. Visible sidebar focus in the light theme
- Tier: 1
- Source: UI C1 (high).
- Today: light `--sidebar-ring: 213 53% 25%` (app/globals.css:202) on `--sidebar-background: 222 47% 24%` (:195) is 1.13:1, so focus on the 7 sidebar links shows nothing; dark uses amber (:256).
- Change: light `--sidebar-ring` becomes `38 92% 50%` (amber, 5.9:1 on the sidebar), matching dark. No other token changes.
- Data: none.
- UI: a 2 px amber ring on the focused sidebar link in both themes.
- Checks: theme-tokens test asserts ring vs sidebar background ≥ 3:1 in both themes (fails today at 1.13); keyboard.spec tabs to "Dashboard" and compares the link's focused and unfocused screenshots (identical today).
- Depends on: none.
- Effort: S

### U-02. Sort the pipeline table by keyboard
- Tier: 1
- Source: UI C2 (high).
- Today: each header is a `TableHead` with `onClick` and `aria-sort`, no button and no tab stop (components/pipeline/ProjectGridView.tsx:235-247); the info tooltip trigger is a span (:249-256).
- Change: each `th` keeps `aria-sort` and holds a `<button type="button">` (label + sort icon) that calls `handleSort`; the info icon becomes its own button (`aria-label="About PRISM Score"`) beside it, not nested; the `th` loses `onClick` and `cursor-pointer`. Target: `modules/projects/ui/ProjectGridView.tsx`.
- Data: none.
- UI: headers look the same and show the focus ring.
- Checks: component test (vitest-axe): `getByRole('button', { name: /PRISM Score/ })`, Enter, `th` has `aria-sort="ascending"` (fails: no button); keyboard.spec: Tab from search reaches a header, Enter reorders the rows.
- Depends on: none.
- Effort: S

### U-03. Add Project: focus comes back, the new project opens
- Tier: 1
- Source: UI C3 (medium).
- Today: the opener is a plain button that sets state (components/pipeline/PipelinePageContent.tsx:121); submit calls `addPrismProject` then closes with no toast and no navigation (AddPrismProjectModal.tsx:153-154); after create, Escape or Cancel, focus lands on body.
- Change: the opener is a `DialogTrigger asChild`, so Escape and Cancel return focus to it; on create: `toast.success('Project added')` and `router.push('/pipeline/' + id)`, where `RouteFocusManager` focuses the new h1 (RouteFocusManager.tsx:9-16).
- Data: none.
- UI: after create the visitor is on the new project's page.
- Checks: component test: open, Escape, `document.activeElement` is the Add Project button (fails: body); keyboard.spec: keyboard-create lands on `/pipeline/<id>` with focus on the h1 (fails: stays on /pipeline).
- Depends on: none.
- Effort: S

### U-04. Edit mode: focus where the user works, one render to open
- Tier: 1
- Source: UI C4 (medium), PERF-5 (low).
- Today: Edit only calls `setIsEditing(true)` (ProjectDetailView.tsx:495) and an effect then calls `form.reset` after commit, a second render (:298-322; INP 200 ms, performance.md M8); Enter on Edit leaves focus on Cancel (:476-481) and Save drops it to body (:414-417); name and description use `focus-visible:ring-0` (:446, :454), the variant and track selects `focus:ring-0` (:549, :622).
- Change: one `startEditing()` in `modules/projects/ui/project-page/use-project-edit-form.ts` calls `form.reset(values)` then `setIsEditing(true)`; the effect is deleted; a ref callback focuses the name input when the edit view mounts; Save and Cancel return focus to the Edit button; `EDIT_FIELD_CLASS` (:114) gains `focus-within:ring-2 focus-within:ring-ring` and the `ring-0` overrides go.
- Data: none.
- UI: entering edit mode puts the caret in the name field with a visible ring.
- Checks: component test: click Edit, active element is `#edit-name` (fails); Cancel, active element is Edit (fails); a render counter shows one render of the edit view per click (fails: 2); performance rerun of the review's `interactions.cjs` recorded in the PR, not CI.
- Depends on: U-19.
- Effort: S

### U-05. Name every control in edit mode
- Tier: 1
- Source: UI C5 (medium, known in PLAN 5.1 and 7C.3).
- Today: the stage, process variant, innovation type and track `SelectTrigger`s have no name (ProjectDetailView.tsx:532, :549, :608, :622; TRL, MRL and scale-up have ids at :662, :685, :709); TeamMemberEditor's remove button is icon-only (TeamMemberEditor.tsx:66-73) and its inputs have placeholders only (:45-63); the h1 becomes an input in edit mode (ProjectDetailView.tsx:441-459).
- Change: `aria-label` on each select ("Stage", "Process variant", "Innovation type", "Track"); remove buttons `aria-label={'Remove ' + (name || 'team member')}`; row inputs `aria-label` "Name", "Role", "Allocation (%)"; edit mode keeps one h1 (`sr-only` "Editing {name}").
- Data: none.
- UI: no visible change.
- Checks: vitest-axe on the project view in edit mode and on TeamMemberEditor: 0 violations (fails: button-name ×8).
- Depends on: U-19.
- Effort: S

### U-06. Gate review errors readable in dark
- Tier: 1
- Source: UI C7 (GateReviewForm surface, 3.99:1 in dark).
- Today: hard-coded `text-red-600` with no dark variant (components/gates/GateReviewForm.tsx:170, :227).
- Change: both use `text-destructive`, like `FormMessage`, so the darker destructive token (X-) fixes light and dark at once. Target: `modules/gates/ui/GateReviewForm.tsx`.
- Data: none.
- UI: same text, token color.
- Checks: e2e axe on the open gate review dialog with errors shown, dark, 1440: no color-contrast violation (fails today).
- Depends on: X- (destructive token).
- Effort: S

### U-07. Input borders and the selected Settings tab
- Tier: 2
- Source: UI C11 (low), C12 (medium, Settings is off the demo path).
- Today: `--input` is `214 32% 91%` in light (app/globals.css:169; 1.24:1 on white) and `220 20% 18%` in dark (:227; 1.23:1 on the card); Settings triggers carry `border bg-background` (components/settings/SettingsTabs.tsx:25) and the base active style is also `bg-background` (components/ui/tabs.tsx:32), so only text color marks the selected tab.
- Change: light `--input: 215 16% 57%` (3.3:1), dark `220 12% 42%` (3.1:1); Settings triggers add `data-[state=active]:bg-primary data-[state=active]:text-primary-foreground font-semibold` (fill, not hue alone).
- Data: none.
- UI: firmer field outlines; a filled selected tab.
- Checks: theme-tokens test: `--input` vs `--card` ≥ 3:1 in both themes (fails); component test: the active trigger's classes differ from an inactive one by its fill (fails).
- Depends on: none.
- Effort: S

### U-08. Name the focusable charts
- Tier: 1 (U-31 depends on it)
- Source: UI C13 (low).
- Today: the funnel `BarChart` (components/dashboard/PrismStageFunnelChart.tsx:110) and the map `ScatterChart` (PortfolioBubbleChart.tsx:264) render a focusable `role="application"` surface with no name; the mix passes a fixed string (InnovationTypePieChart.tsx:82).
- Change: every Recharts chart passes `aria-label` equal to its computed ChartFrame title; SVG charts from U-31 use `role="img"` with `aria-labelledby` on the title.
- Data: none.
- UI: none.
- Checks: e2e axe on /dashboard, /portfolio, /scenarios and …/prism: no unnamed focusable element (fails on /dashboard); unit: the funnel surface's name equals its headline.
- Depends on: none.
- Effort: S

### U-09. Touch targets
- Tier: 2
- Source: UI C14 (advice).
- Today: the citation trigger is a span with a 12 px icon behind a hover tooltip (components/shared/CitationLink.tsx:54-66), so a tap does not open it; dialog Close is 16 px (components/ui/dialog.tsx:47-48); the welcome-card close 20 px (components/tour/EmptyStateActions.tsx:30-36); edit selects `h-6` (ProjectDetailView.tsx:549, :622); filter chips `py-1` (components/dashboard/PrismDashboard.tsx:99).
- Change: hit areas of at least 44×44 px for citation and Close buttons (padding with negative margin, icons unchanged), 32 px for chips and edit selects; the citation trigger becomes a `<button>` whose sources also open on tap, with no new dependency (a controlled Tooltip or the installed DropdownMenu).
- Data: none.
- UI: same visuals, larger hit boxes.
- Checks: e2e at 375 measures each listed control's box ≥ the target (fails); keyboard.spec: Enter on a citation shows its source.
- Depends on: U-18 (the welcome card goes).
- Effort: S

### U-10. Reflow at 320, 375 and 768 px
- Tier: 1
- Source: UI C9 (medium); PLAN Open issues (7C.2 /pipeline overflow; /methodology/prism at 390).
- Today: the /pipeline header row is `flex justify-between` with no wrap (PipelinePageContent.tsx:88-124): +124 px at 375, +33 at 768; /methodology/prism reaches 534 px at 390, where `MathDisplay` renders KaTeX with no horizontal scroll (components/shared/MathDisplay.tsx:15-18) and the PRISM formula is the longest (data/methodology-frameworks.ts:70), and the calculator rows hold two `w-32` guidance columns beside the buttons (PrismCalculator.tsx:127-150); at 320 the PRISM header actions are `shrink-0` (PrismScoringHeader.tsx:30), the financials `TabsList` cannot scroll (FinancialModelingView.tsx:122), plus the charter's Download HTML (ProjectCharterCard.tsx:150), /scenarios and the review table (PortfolioReview.tsx:88-118); at 768 the PRISM h1 truncates (PrismScoringHeader.tsx:27); at 375 the landing header loses "Launch App" (LandingPage.tsx:55-80).
- Change: measure /methodology/prism at 390 first to confirm the cause; action rows `flex-wrap` (pipeline, PRISM, project, landing, where "GitHub" becomes icon-only with `aria-label` below `sm`); h1s wrap instead of truncating; `MathDisplay` sits in an `overflow-x-auto` region (`role="region"`, `aria-label="Formula"`, `tabIndex={0}`); the financials tab list and the review table scroll in the same kind of region; brief and charter headers stack below `sm`. The shared project header (U-20) carries these rules.
- Data: none.
- UI: no sideways page scroll at any listed width.
- Checks: reflow.spec asserts `scrollWidth - innerWidth === 0` for /pipeline at 375 and 768, /methodology/prism at 390, /, the flagship's overview, PRISM, financials, /scenarios and /portfolio/review at 320, and the landing at 375 (each fails today), and that the PRISM h1 is not truncated at 768.
- Depends on: P- (calculator rebuild, if the overflow is in the calculator), U-20.
- Effort: M

### U-11. Text-only zoom to 200%
- Tier: 2
- Source: UI C10 (low).
- Today: root font at 200% and a 1440 viewport overflow /pipeline +158 px, PRISM +155, methodology +126 and financials +224, where "ECV Two-Factor" clips to "$7,374,5" (EcvDashboard.tsx:143 two columns from `sm`; value span :82-85 with no `min-w-0`).
- Change: metric grids step up at `xl` instead of `sm` (EcvDashboard.tsx:143, PortfolioKpiCards.tsx:50, Phase2KpiCards.tsx:188); card values get `min-w-0 break-words`.
- Data: none.
- UI: cards stack sooner under large text.
- Checks: reflow.spec sets the root font size to 200% at 1440 and asserts no page overflow and no value element with `scrollWidth > clientWidth` on the four routes (fails).
- Depends on: none.
- Effort: S

### U-12. Empty portfolio states say so
- Tier: 1
- Source: UI S2, S3 (medium).
- Today: with 0 projects, /pipeline says "No projects match your filters" with no action (ProjectGridView.tsx:221-224); the dashboard shows "Average Ps 0.0%" (PortfolioKpiCards.tsx:73-74); /portfolio shows Pipeline Balance 50% (Phase2KpiCards.tsx:151-153) and Kill Rate 0% (:119-126); the bucket chart titles a 45-point gap over bars at 0 (StrategicBucketsChart.tsx:119-131); the map draws empty axes under "No Scored Projects to Map" (PortfolioBubbleChart.tsx:221-224, :263).
- Change: `PipelinePageContent` shows "No projects yet" and an Add Project button (U-03's dialog) when the store holds 0 projects; filtered-to-nothing keeps its message and gains Clear filters; a tile whose input is empty shows "—" (Average Ps) or is left out (Kill Rate, Pipeline Balance), as other empty tiles already are (Phase2KpiCards.tsx:118); a chart with no rows shows a ChartFrame title ("No Active Projects") with no plot and no Table toggle.
- Data: none.
- UI: empty pages show a message and the next action.
- Checks: component tests with empty input: Average Ps renders "—" (fails: "0.0%"); bucket chart and map render no `svg` (fail); the empty pipeline has an "Add Project" button in its empty state (fails); e2e after Clear All: no "0.0%" on /dashboard, no "50%" on /portfolio.
- Depends on: P- ("n of 7 scored" decides which projects count for Ps), S- (bucket actual = resource share), U-03, U-30.
- Effort: M

### U-13. One not-found view; no raw id while loading
- Tier: 2
- Source: UI S6, S7 (low).
- Today: the overview says "Project Not Found" in a `p` (ProjectDetailView.tsx:355-368), PRISM and financials say "Project not found." in a `p` (PrismScoringView.tsx:110, FinancialModelingView.tsx:88), the one-pager has an h1 (GateOnePager.tsx:45); app/not-found.tsx uses an h2 and the root title (app/layout.tsx:22); the breadcrumb shows "proj-hffr-pa6" until the store hydrates (components/shared/Header.tsx:36-57; StoreProvider.tsx:77-78).
- Change: one `modules/projects/ui/ProjectNotFound.tsx` (h1 "Project not found", link to Pipeline) used by all four views, or once by the U-20 layout; app/not-found.tsx gets an h1 and `metadata.title = 'Not Found | PrismOS'`; the breadcrumb renders a `Skeleton` bar for the id segment until hydrated, then the name or "Not found".
- Data: none.
- UI: consistent not-found pages.
- Checks: component tests: each view with an unknown id has a level-1 heading "Project not found" (3 of 4 fail); Header test before hydration contains no "proj-" text (fails).
- Built (backlog wave B2), where it differs from the above:
  - There is no project layout, so each of the four views renders `ProjectNotFound` itself. All four failed first: the one-pager's heading read "Project Not Found".
  - The overview's "does not exist or has been removed" line, the 404's "404" eyebrow and its "may have been moved" line are cut (no helper text).
  - The breadcrumb's placeholder is not a link; once loaded, an unknown id reads "Not found", also not a link.
  - The 404 title holds for an unmatched URL (e2e on `/nope`). With auth off, the auth pages call `notFound()` while rendering and get the root title back once they hydrate, so their e2e checks the h1 and the 404 status only.
- Depends on: X- (PERF-2 moves headers outside the hydration gate; the breadcrumb rule still applies), U-20.
- Effort: S

### U-14. The guided tour describes the screens that exist
- Tier: 1
- Source: UI K1 (high); review "Not checked: tour steps 5 and later".
- Today: step 1 promises "average PRISM score, and pipeline kill rate" (components/tour/GuidedTour.tsx:54) but the tiles are Active Projects, Total Pipeline Value, Average Ps, High Risk (Ps < 40%) and Pending Ideas (PortfolioKpiCards.tsx:52-93); step 2 is titled "Risk-Return Bubble Chart", says the x-axis is the PRISM score and that a click opens the project (:62-64), but the chart is "Portfolio Map" (PrismDashboard.tsx:163), x is Ps (PortfolioBubbleChart.tsx:266-279) and a click goes to a query nothing reads (:204); step 3's sorting is mouse-only today (U-02); step 4 says Ps is calculated "automatically" (:86), against the owner's no-Ps-until-7-scored rule; step 5 promises "a link to try it" on every framework (:97), but 6 of 13 have a calculator (CalculatorSection.tsx:26-31); closing leaves focus on body (:38-48).
- Change: six steps, the numbers computed from the data: (1) KPIs: "Active projects, total pipeline value (the sum of each project's gate-specific ECV), average Ps, projects under 40% Ps, and ideas waiting for review. The chips above filter them by innovation type." (2) Portfolio Map: "Each bubble is a project: probability of success (Ps) across, gate-specific ECV up, area for the resources still to spend. Gray is on track; amber and red name projects on hold or red-flagged. Click a bubble to open it." (3) Pipeline: "Every project in one table. Sort any column by click or keyboard, filter by stage, type or status, or switch to Portfolio on a Page." (4) PRISM: "Cooper's PRISM rates 7 criteria (20 sub-factors) on 1-10 buttons. The score and its Ps appear once all 7 are scored; Ps is an approximation from published validation data." (5) Gate one-pager and review pack: "Each project prints a one-page gate brief; the Portfolio page prints a review pack ranked by productivity index (ECV ÷ resources remaining)." (6) Methodology: "{13} frameworks with formulas and sources; {6} have a calculator." After close or finish, focus returns to the element that started the tour.
- Data: none.
- UI: same popovers, new copy.
- Checks: unit: step 1 names every KpiCard title rendered by PortfolioKpiCards (fails); step 2 contains "Ps" and not "PRISM score (x-axis)" (fails); step 6's numbers equal `METHODOLOGY_FRAMEWORKS.length` and the calculator count (fails: no numbers); e2e: start, Escape, focus is on the starter (fails: body); Next walks 6 steps.
- Depends on: U-02, U-18 (where the tour starts), U-26 (map name and click), P- ("n of 7" rule).
- Effort: S

### U-15. Copy: trademark, framework count, score range
- Tier: 1
- Source: UI K6 (trademark, on the landing hero), K4, K5 (low); PLAN Open issues (README, Cooper set description).
- Today: "Cooper's PRISM, ECV, and Stage-Gate frameworks" (LandingPage.tsx:104); "Agile-Stage-Gate" in methodology copy (data/methodology-frameworks.ts:425, :429, :432); the Cooper set description (data/demo-portfolio.ts:1432) and README; "12 innovation frameworks" (LandingPage.tsx:47) against 13 entries (methodology-frameworks.ts:60-494); "scores each criterion 0-10" (:68) where the app scores 1-10.
- Change: UI copy says "stage-gate process" in lowercase and "Cooper's agile–stage-gate hybrid"; citation titles and the two trademark notices (LandingPage.tsx:165-168, AboutTab.tsx:37-38) stay verbatim; the landing count reads `METHODOLOGY_FRAMEWORKS.length`; ":68" says 1-10.
- Data: the demo description string changes; no schema change.
- UI: copy only.
- Checks: unit scan of UI strings in `modules/`, `composition/` and `app/` (skipping citation `text` fields and the notices) finds no "Stage-Gate" (fails: 5 hits); landing test: the count equals the array length (fails: 12 vs 13); methodology test: PRISM theory has no "0-10" (fails).
- Depends on: none.
- Effort: S

### U-16. The flagship demo project shows its gate history and a complete brief
- Tier: 1
- Source: UI K7 (medium).
- Today: Halogen-Free FR PA6 (data/demo-materials.ts:197-323) embeds Gate 3 and Gate 4 decisions (:248-292), but demo sets carry only projects, ideas and a portfolio (data/demo-sets.ts:12-18) and seeding writes only those (store/prism-project-slice.ts:99-112), so the page says "No gate reviews recorded yet" (GateReviewHistory.tsx:213); it has no canvas, so it warns "Gate 4 needs: Target market, Value proposition, …" (ProjectCanvas.tsx:162; requirements in components/prism/canvas-validation.ts:37-60).
- Change: G-01 converts the embedded decisions into gate reviews and ships the demo sets with them, and G-10 makes the flagship's Gate 4 a Conditional Go with an open spec-approval condition. This item adds what those leave out: attendees from the team, that gate's `DEFAULT_GATE_DELIVERABLES` done and a rationale of 20+ characters on the flagship's two reviews. Every materials project at Gate 2 or later gets the canvas fields its gate and variant require (fictional text, no real company or product). First-visit seeding and Load demo write the reviews. The Robo-Picker fixture is untouched.
- Data: no schema change; seeded records in the gate-review store (`prismos-gate-reviews`, lib/dal-client.ts:46); they reach JSON export only once X- adds gate reviews to it (pre-launch F11); DB seed unchanged.
- UI: two reviews and "Brief complete" on the flagship.
- Checks: `composition/demo/__tests__/demo-sets.test.ts`: every materials project at Gate 2+ passes `getCanvasCompletionStatus` (fails) and the flagship has ≥ 2 reviews that parse with the review schema (fails); e2e demo-data: the flagship page has neither "No gate reviews recorded yet" nor "needs:" (fails).
- Depends on: G-01 (one gate-decision model and the demo reviews), G-10 (Conditional Go, optional), X- (replace path and export).
- Effort: M

### U-17. Print the dashboard without screen chrome
- Tier: 1
- Source: UI P1 (medium).
- Today: the welcome card, sample-data banner and filter chips have no print rule (PrismDashboard.tsx:81-125; only the shell hides, AppShell.tsx:14-21); the selected "All" chip prints white on white (`bg-foreground text-background`, :99); legend swatches are inline backgrounds with no `print-color-adjust` (PortfolioBubbleChart.tsx:368-380); Innovation Mix splits across pages; map labels clip at the right. ChartFrame's controls already have `print:hidden` (ChartFrame.tsx:59) although the audit PDF shows Table and Export, so confirm in print emulation first.
- Change: `print:hidden` on the first-visit strip (U-18) and the chips; `break-inside-avoid` on dashboard cards; `[print-color-adjust:exact]` on legend swatches; the map redraws at print width (remount on a `matchMedia('print')` change; after U-31 the SVG scales by `viewBox`).
- Data: none.
- UI: screen unchanged; print shows KPIs and three charts.
- Checks: print.spec on /dashboard with `emulateMedia({ media: 'print' })`: strip and chips not visible (fails), swatch `print-color-adjust` is exact (fails), no map label right of its figure; PDF of 2 pages or fewer from both themes.
- Depends on: U-18.
- Effort: S

### U-18. One slim first-visit strip on the dashboard
- Tier: 1
- Source: UI D1 (medium).
- Today: a welcome card with three tall buttons (components/tour/EmptyStateActions.tsx:29-77) stacks over an amber sample-data banner (DemoDataBanner.tsx:104-152) above the KPIs (PrismDashboard.tsx:81-90), about 650 px at 375 and heavy brown in dark; "Explore Demo Data" only hides the card over a loaded demo (:54-58); the dismissal is a localStorage read in the component (:17-24).
- Change: one strip in `composition/data/ui/DemoDataBanner.tsx` (ADR 0001 fix table and module map), absorbing EmptyStateActions (deleted): "Sample data: Specialty Materials" with Take the tour, Case study (U-33), Start Fresh, Import, Template and one dismiss; neutral surface (`bg-muted`, border), amber only on the tour icon; one line at 1440, at most two at 375; over an empty portfolio it offers Load sample data and Add Project (behavior from X- S1); `print:hidden`. The X- "data stays in this browser" notice (pre-launch F12) lives here.
- Data: the dismissal flag moves behind the settings slice (as `tourCompleted` is); the old `prismos-welcome-dismissed` key is read once and migrated.
- UI: KPIs start within the first screen at 375.
- Checks: component test: one status region, no "Explore Demo Data" over a loaded demo (fails); e2e at 375: the KPI row's top is within 200 px of `main`'s top (fails: about 650); axe in both themes.
- Depends on: X- (S1 confirm and empty-portfolio actions, F12), U-33.
- Effort: M

### U-19. Split ProjectDetailView.tsx before feature work
- Tier: 0
- Source: ADR-0001 "Simplifications that follow"; UI D2.
- Today: one 1,070-line component (components/pipeline/ProjectDetailView.tsx) holds the header, edit form, summary cards, PRISM/Ps/ECV cards (:735-800), tags and OKRs, the gate reviews section (:193-258), canvas, charter, nav cards and danger zone, and G-, P-, S- and U- items all edit it.
- Change: a pure move with no behavior change, right after the module move: `modules/projects/ui/project-page/` holds `ProjectDetailView.tsx` (composer), `ProjectSummaryCards.tsx`, `ProjectScoreCards.tsx`, `ProjectTagsCard.tsx`, `ProjectDangerZone.tsx` and `use-project-edit-form.ts`; `GateReviewsSection` moves to `modules/gates/ui/`; no file over 350 lines.
- Data: none.
- UI: none.
- Checks: existing unit and e2e tests pass with unchanged counts; the ADR screenshot sweep of the project page (view and edit, 375/768/1440, both themes) is identical before and after.
- Depends on: the ADR-0001 move; lands before any G-, P- or S- item that edits the project page.
- Effort: M

### U-20. Project sub-navigation
- Tier: 1
- Source: UI D2 (medium, L2); ADR-0001.
- Today: PRISM and Financials are reached only by two cards at the page bottom (ProjectDetailView.tsx:995-1012), about 2,400 px down at 1440; PRISM's back link goes to /pipeline (PrismScoringHeader.tsx:20-25) and Financials' to PRISM (FinancialModelingView.tsx:105-110); each sub-page builds its own header.
- Change: `app/(app)/pipeline/[id]/layout.tsx` renders `modules/projects/ui/ProjectHeader.tsx` over every project route: Pipeline back link, the project name as h1, `<nav aria-label="Project">` with Overview · PRISM · Financials · One-pager (`aria-current="page"` plus underline and weight on the current link), and the page's actions (Edit on Overview; the AI rater and prompt buttons move into the PRISM page body). The nav cards, per-page back links and headers go; the nav is `print:hidden`; not-found is handled once (U-13).
- Data: none.
- UI: every project page opens with the same header and tabs-like links.
- Checks: e2e: each of the four routes shows the nav with `aria-current` on its own link (fails: no nav); keyboard.spec: from the h1, Tab reaches "Financials" within 3 stops; one-pager print shows no nav; vitest-axe on ProjectHeader.
- Depends on: U-19.
- Effort: M

### U-21. KPI cards: one card, aligned values, status with an icon
- Tier: 2 (owner decision 2026-12-10: the backlog)
- Source: UI D4 (medium), D5 (low); PLAN Open issues (4d: KPI status by color only).
- Today: the citation icon sits inline in the label (components/shared/KpiCard.tsx:42-48), so "Total Pipeline Value" wraps and its value drops about 16 px; only Pending Ideas is a link and it is shorter (PortfolioKpiCards.tsx:85-92); status is a colored left border only (KpiCard.tsx:23-29; tones from Phase2KpiCards.tsx:60-115); Kill Rate's tone bands (below 15 or above 60, :60-61), hint (30-50% healthy, :124) and citation note ("20% threshold = PrismOS UX choice", CitationLink.tsx:155-160) disagree; Scenarios has its own card (ScenarioMetrics.tsx:34-62).
- Change: KpiCard label row is `flex items-start gap-1` with the citation `shrink-0`, the label clamped to two lines with a two-line minimum height so values align; card and link wrapper `h-full`; value `text-3xl xl:text-4xl`; a status icon from the tone beside the value (emerald CheckCircle, amber AlertTriangle, rose XCircle, slate none) with `sr-only` status text; Scenarios uses KpiCard (its delta becomes the hint with a trend icon). Kill Rate: one band drives tone, icon and hint, labeled "PrismOS convention" unless `docs/research/` confirms it as Cooper's published figure.
- Data: none.
- UI: one card style on dashboard, portfolio and scenarios.
- Checks: unit: an amber tile has an icon with accessible text (fails); e2e at 1440: the five dashboard values share one top within 2 px (fails by about 16); unit: kill rate 25% gives the same verdict in tone and hint (fails).
- Depends on: U-30.
- Effort: M
- Status: done (wave B12). KpiCard shows a status icon with screen-reader text (emerald On track, amber Needs attention, rose Off track, slate none), a two-line label row with the citation beside it, and `text-3xl xl:text-4xl` values; the dashboard, portfolio and scenarios use it. Kill Rate reads one band, 30-50% on the whole percent shown (`KILL_RATE_BAND`, `killRateVerdict` in `modules/portfolio/model/rd-metrics.ts`), labelled a PrismOS convention: report 17 recommends it and no Cooper source in `docs/research/` publishes it. Median TTM, which has no target, carries no status. Superseded 2026-12-15 (`docs/research/31-literature-pass-2026-12.md`): the band and `killRateVerdict` are gone; `calculateKillRates` splits the rate where Development starts, "Killed Before Development" carries no status and "Killed in Development or Later" is flagged above `LATE_KILL_MARK` (10%).

### U-22. One section title and one page header
- Tier: 2
- Source: UI D6, D16 (low).
- Today: section titles come in at least five styles: SectionHeader (components/shared/SectionHeader.tsx:6-20), uppercase card titles (ProjectDetailView.tsx:521), the Gate Reviews h2 (:212-214), /portfolio h2s (app/(app)/portfolio/portfolio-page-content.tsx:113-139), the Monte Carlo h2 (MonteCarloTab.tsx:198) and print `SECTION_TITLE` (PortfolioReview.tsx:16, GateOnePager.tsx:19); /scenarios adds `p-6` and a `text-2xl` h1 (app/(app)/scenarios/page.tsx:11, :13) where other pages use `text-3xl` (PipelinePageContent.tsx:90).
- Change: SectionHeader (`shared/components`) is the one h2 section title, serif per app/globals.css:147-148, with a print size; card labels stay labels, not headings; one `PageHeader` (h1 `text-3xl` and a wrapping actions row) on every app page; /scenarios drops its extra padding.
- Data: none.
- UI: one heading rhythm across pages.
- Checks: unit scan of `modules/**/ui` for a raw `<h2 className=` outside SectionHeader (fails); e2e: the /scenarios h1 has the /pipeline h1's font size (fails).
- Depends on: U-20.
- Effort: M
- Status: done (wave B13). `SectionHeader` is a single h2 (display serif, small caps-style, a rule to its right, smaller in print, `id` for `aria-labelledby`) used for every section title, the one-pager, portfolio review and case study included; its unused `badge` prop is gone. `PageHeader` (`shared/components/PageHeader.tsx`) gives every app page its h1 with a wrapping actions row; /scenarios lost its `p-6` and `text-2xl`. The idea card keeps its h2 as the card's own heading. `app/__tests__/one-heading-rhythm.test.ts` scans for hand-styled h2s and page h1s.

### U-23. Cut copy that explains the system
- Tier: 2
- Source: UI D7 (low).
- Today: the optimizer framing paragraph, also the /scenarios LCP element (OptimizerCompareCard.tsx:57-73; performance.md M1); the theme preview sentence (DisplayTab.tsx:42-44); nav-card descriptions (ProjectDetailView.tsx:1003, :1010); a "Key insight" that repeats the theory's first sentence (FrameworkDetail.tsx:23-26, :72-80); the recalibration disclaimer block (PrismRecalibrationTab.tsx:104-115).
- Change: delete the first four (nav cards go with U-20); the optimizer keeps its citation on the algorithm label; the recalibration block becomes one line, "PrismOS convention, not a Cooper method."
- Data: none.
- UI: less text.
- Checks: component tests assert the removed strings are absent (fail today); FrameworkDetail test: the theory's first sentence appears once (fails: twice).
- Depends on: U-20.
- Effort: S

### U-24. Money inputs show formatted amounts
- Tier: 2
- Source: UI D8 (low).
- Today: money fields are `<Input type="number">` showing "1400000" (FinancialsForm.tsx:149, :162, :175, :188, :319; CashFlowTable.tsx:123, :135).
- Change: `shared/components/MoneyInput.tsx`: a text input with `inputMode="decimal"` that shows "1,400,000" when not focused and plain digits while focused, and hands the form a number; Zod and the DAL see the same values as today.
- Data: none.
- UI: grouped digits in financial forms.
- Checks: unit: typing "1,400,000" yields 1400000 and blur shows "1,400,000" (fails: no component); FinancialsForm test: the flagship's development cost displays "1,400,000" (fails).
- Depends on: none.
- Effort: S

### U-25. ECV Two-Factor stays in Methodology
- Tier: 2
- Source: UI D9 (low, L3); owner question 2.
- Today: an "ECV Two-Factor" card sits beside Gate-Specific ECV on every project's financials (EcvDashboard.tsx:153-159); the framework has its own Methodology page (data/methodology-frameworks.ts:137-139).
- Change (if the owner agrees): EcvDashboard drops the Two-Factor card; Methodology keeps the page; `ecvTwoFactor` stays derived until a zero-caller check allows deleting it.
- Data: none.
- UI: one ECV per project, the gate's.
- Checks: EcvDashboard test: no "ECV Two-Factor" (fails); financials e2e still shows the gate-specific ECV.
- Depends on: owner question 2.
- Effort: S

### U-26. Portfolio Map: one name, status you can read, labels that don't collide, clicks that land
- Tier: 1
- Source: UI D10 (low, L2); PLAN Open issues (4h legend, 7C.2 label collision); found while writing this spec: chart clicks go nowhere.
- Today: "Portfolio Map" on the dashboard (PrismDashboard.tsx:163), "Risk-Return Bubble Chart" on /portfolio (portfolio-page-content.tsx:139) and in the tour (GuidedTour.tsx:62); legend swatches are color only (PortfolioBubbleChart.tsx:368-380) and amber or red bubbles carry no status text; labels go right, else left, else ellipsis, with no collision check (:70-99, 6.3 px per character, :63); a bubble click pushes `/pipeline?project=` (:204), a funnel bar `?stage=` (PrismStageFunnelChart.tsx:130), a mix bar `?type=` (InnovationTypePieChart.tsx:98), and /pipeline reads no query (PipelinePageContent.tsx:17-24).
- Change: "Portfolio Map" on both pages (both keep the chart) and in the tour; legend items show the StatusBadge icon and text; an on-hold or red-flag bubble's label adds its status ("NovaBind · Red flag"); greedy placement in a pure `placeBubbleLabels`: bubbles by area, largest first, try right, left, above, below, reject overlap with a placed label, another bubble, a quadrant label or the plot edge, else drop the label (hover title and table keep the name); a bubble opens `/pipeline/{id}`; /pipeline seeds its stage and type filters from `?stage=` and `?type=` (read the Next 16 `useSearchParams` guide in node_modules/next/dist/docs first).
- Data: none.
- UI: same chart; legend with icons; fewer cut labels.
- Checks: unit `placeBubbleLabels`: two bubbles 10 px apart get non-overlapping labels or one is dropped (fails: no function); unit: an on-hold bubble's label includes "On hold" (fails); e2e: clicking a bubble lands on its project (fails), clicking the Development bar shows only development rows (fails).
- Depends on: U-31 (placement moves with the chart if it becomes SVG), U-28.
- Effort: M

### U-27. Portfolio page: bucket labels and the roadmap on phones
- Tier: 2
- Source: UI D11 (low); PLAN Open issues (7C.2 roadmap on a phone).
- Today: the actual-share label is drawn 8 px past whichever ends further right, bar or target tick (StrategicBucketsChart.tsx:57-86), so it sits by the tick and reads as the target; the roadmap's label column is a fixed 180 px (ProductRoadmapTimeline.tsx:27), leaving about 150 px for bars at 375, and its scroller starts at the first quarter (:185-190), not today (:161-162).
- Change: the bucket label sits at the bar end + 6 px unless the tick is within label width + 12 px of it, then 12 px past the tick; the first row's label reads "38% actual" to pair with "Target" (:72-75). Roadmap label column 112 px below `sm` (ellipsis plus `<title>`); on mount the scroller puts today's line a third from the left.
- Data: none.
- UI: readable bucket values; a roadmap that opens on now.
- Checks: unit: bar end 100, tick 110, label width 24 gives label x 122 (fails: 118); e2e at 375: roadmap `scrollLeft > 0` with today's line in view (fails).
- Depends on: S- (resource-share actuals change the values).
- Effort: S

### U-28. Status colors agree; badges readable in dark
- Tier: 1 (U-26 depends on it)
- Source: PLAN Open issues (7A: badge vs chart colors); UI D12 (low).
- Today: two copies of `STATUS_TONE_MAP` (ProjectGridView.tsx:69-75, ProjectDetailView.tsx:74-80) make Active green, On hold gray and Red flag amber, while the map paints Active gray, On hold amber and Red flag red (PortfolioBubbleChart.tsx:53-60); budget badges are `bg-red-100` and `bg-blue-100` with no dark variant (BudgetVarianceCard.tsx:37, :45).
- Change: one `PROJECT_STATUS_TONE` in `modules/projects/ui`: active neutral, on-hold warning, red-flag danger, killed neutral, completed success; the map derives its fill from it (warning to `--viz-warning`, danger to `--viz-critical`, else `--viz-context`); budget badges take StatusBadge's dark classes (over rose, under slate) and keep their trend icons.
- Data: none.
- UI: one status color per status everywhere.
- Checks: unit: for every status the badge tone and the map fill name the same tier (fails for 3); e2e axe in dark on the flagship page.
- Depends on: none.
- Effort: S

### U-29. One brand mark; amber as accent in dark
- Tier: 2
- Source: UI D13 (low, L3); owner question 3.
- Today: the landing shows a Lucide Scale icon in amber (LandingPage.tsx:58), the sidebar a navy "P" tile (components/shared/Sidebar.tsx:52-54) and the favicon a navy prism with amber light (public/icon.svg; app/layout.tsx:53); dark `--primary` is amber (app/globals.css:216) while dark chart emphasis is light navy `#8dadd9` (:246).
- Change (if the owner agrees): the favicon prism is the one mark (inline SVG, `aria-hidden`, name in text) in sidebar and landing; dark `--primary` becomes the emphasis navy (about `215 49% 70%`) with a navy-black foreground; amber stays `--accent`, `--ring` and the sidebar ring.
- Data: none.
- UI: navy identity in both themes.
- Checks: theme-tokens: dark `--primary-foreground` on `--primary` ≥ 4.5:1 and `--primary` on `--background` ≥ 3:1; e2e: sidebar and landing contain the same mark (`data-testid="brand-mark"`); screenshot sweep both themes.
- Depends on: owner question 3.
- Effort: M
- Status: done (wave B15). `BrandMark` (`shared/components/BrandMark.tsx`) draws the favicon prism inline, `aria-hidden`, beside the name in text, in the sidebar and the landing header. Dark `--primary` is `215 49% 70%` with a navy-black foreground; amber stays `--accent`, `--ring` and `--sidebar-ring` (`app/__tests__/primary-contrast.test.ts`). The amber selected score buttons are an accent and stay.

### U-30. One format for empty values and numbers
- Tier: 1 (U-12 and U-21 depend on it)
- Source: UI D14, P2 (low).
- Today: empty values show "--" (ProjectGridView.tsx:306, :309, :324, :328; ProjectDetailView.tsx:790), "None" (PortfolioReview.tsx:108, :113) or "—"; ScenarioProjectList builds "$-0.8M ECV" by hand (ScenarioProjectList.tsx:146-150); `tabular-nums` on the whole review `tbody` spaces hyphens in names ("PCR- -Ready") (PortfolioReview.tsx:100).
- Change: `NO_VALUE = '—'` in `shared/lib/format-utils.ts` for every empty value; ScenarioProjectList uses `formatCurrencyShort` ("-$0.8M"); `tabular-nums` only on the numeric cells (#, ECV, Remaining, PI).
- Data: none; CSV export keeps raw values.
- UI: "—" everywhere a value is missing.
- Checks: unit: the grid shows "—" for an unscored project (fails: "--"); the review's name cell has no `tabular-nums` (fails); the scenario list shows "-$0.8M" (fails).
- Depends on: none.
- Effort: S

### U-31. Small charts without Recharts
- Tier: 2 (owner decision 2026-12-10: the backlog)
- Source: PERF-1 (high); owner question 1 (changes the AGENTS.md "Charts" rule).
- Today: /dashboard is ready at 1473 ms and at 681 ms with its three chart chunks blocked; /scenarios at 1174 ms and 679 ms without its one chart of 4 bars or fewer (performance.md M5, M6); the cost is library evaluation (159-177 ms), a ~300 ms reveal delay behind `dynamic(…, { ssr: false })` (PrismDashboard.tsx:19-41) and a mount that measures every tick label (60.5 ms); the category axes set no `interval` (PrismStageFunnelChart.tsx:116-122, InnovationTypePieChart.tsx:85-91, ScenarioMetrics.tsx:230-237); AGENTS.md "Charts" says "applied in Recharts 3".
- Change: step 1, whatever the answer: `interval={0}` on those three axes. Step 2, if approved: the scenario bars, the dashboard funnel, the innovation mix, the Portfolio Map and the Monte Carlo histogram (U-32) become plain SVG/HTML inside their components with no `dynamic()`, following OkrCoverage.tsx and NewnessRiskMatrix.tsx; a linear scale, round ticks and a text-width estimate go to `shared/components/charts/` once two charts use them; each keeps ChartFrame (computed title, table, notes), `--viz-*` tokens, direct labels, bars from zero and bubble area tracking value; bars and bubbles become links. Recharts stays for impact, radar, buckets, end markets and fuzzy triangles. AGENTS.md "Charts" gains: "Bar lists, the Portfolio Map and histograms are plain SVG/HTML; other charts use Recharts 3." No new dependency.
- Data: none.
- UI: the same charts, drawn with the page instead of 0.3-0.7 s later.
- Checks: existing title and table unit tests pass unchanged; new unit per chart: N bars with labels and a zero bar keeps "0"; e2e charts.spec selectors move from `.recharts-*` to roles; e2e: /dashboard and /scenarios contain no `.recharts-wrapper` (fails); the review's `firstload.cjs` rerun (ready −40% on both routes) recorded in the PR.
- Depends on: owner question 1, U-08, U-26.
- Effort: L
- Status: done (waves B16 and B17). `BarList` (`shared/components/charts/BarList.tsx`) draws the dashboard funnel, the innovation mix and the scenario balance as HTML bar lists; funnel and mix rows are links to the filtered pipeline (no viewport prefetch). The Monte Carlo histogram is HTML (bars, $0, P10, P50 and P90 lines and ticks placed by percent). The Portfolio Map is SVG drawn at its container's measured width, with a `viewBox` so print and PNG export scale it whole; each bubble is a link to its project, named by its quadrant, Ps and ECV, and hover or focus shows its details. `shared/components/charts/scale.ts` holds the linear scale and the round ticks the histogram and the map share. Every one is a static import, so /dashboard and /scenarios load no Recharts. `perf/firstload.cjs` is not in this repository, so the ready-time rerun is not recorded.

### U-32. Monte Carlo: instant tab, one render per run
- Tier: 2 (owner decision 2026-12-10: the backlog)
- Source: PERF-3 (medium), PERF-4 Monte Carlo half (low).
- Today: MonteCarloTab is a `dynamic()` import (FinancialModelingView.tsx:47-57) whose 4 KiB chunk arrives at 30 ms while the skeleton stays to about 339 ms; the histogram is a second `dynamic()` (MonteCarloTab.tsx:38-43) fetched on the first run (done 580 ms vs 172 ms on the second); every run renders twice: `setRunning(true)`, then a `setTimeout` that simulates and sets the result (:95-112).
- Change: import MonteCarloTab statically; `handleRun` simulates in the click handler and sets the result once (`running` and the `setTimeout` go; the run takes 22-27 ms); with question 1 approved the 30-bin histogram is SVG inside MonteCarloTab from the bins it already computes and the second `dynamic()` goes, otherwise the Recharts histogram is imported statically.
- Data: none; a saved run is stored as today.
- UI: no "Loading Monte Carlo" or "Running..." states.
- Checks: e2e: the tab never shows "Loading Monte Carlo" (fails); unit: one run commits the results once (render counter, fails: 2); monte-carlo.spec's existing P10/P50/P90 and histogram tests pass; `interactions.cjs` rerun in the PR.
- Depends on: U-31 (SVG histogram).
- Effort: M
- Status: done (wave B14), before U-31's SVG histogram: MonteCarloTab is imported statically, and `handleRun` simulates in the click and sets the result once (no `running`, no `setTimeout`). The Recharts histogram loads when the tab mounts rather than statically, so the financials page's first load carries no Recharts (it opens on ECV). Gate 1 shows "Too early for ECV" instead of $0 results, and Save stores the inputs the run used. Measured: a first run takes 57 ms to the next frame, and 238-419 ms at 4x CPU throttling, mostly the simulation and the chart render. A unit test counts one commit per run (two before) and an e2e watches the page for "Loading Monte Carlo" (it showed before). `interactions.cjs` is not in this repository, so it was not rerun. Since U-31 part 1 (wave B16) the histogram is HTML and imported statically.

### U-33. Case-study page
- Tier: 1
- Source: PLAN 7E.
- Today: no page says what PrismOS does or works an example; the landing lists four features (LandingPage.tsx:26-48).
- Change: `app/(app)/case-study/page.tsx` (no store, no hydration gate) renders `modules/onboarding/ui/CaseStudy.tsx`, given the flagship from `composition/demo` as a prop. Sections: what PrismOS does (one paragraph); the Cooper methods it implements, each with its citation (PRISM; gate-specific ECV; PI = ECV / resources remaining; the portfolio map's quadrants after Cooper, Edgett and Kleinschmidt; strategic buckets; the stage-gate process); the worked example, Halogen-Free FR PA6 at Gate 4: three raters' PRISM score, Ps with the AGENTS.md disclaimer, `S × Pc × Pv − C × Pv − V` with its numbers filled in, PI, top strengths by weighted impact, customer qualification stage and gate history; links to the project and the dashboard. Every number comes from the model functions at render (`calculateAllFinancials(financials, 4)`, `calculateAllPrism`, `rankCriteriaByImpact`), never typed. No employer names; lowercase "stage-gate process"; nothing that implies a link to ITONICS Prism. Linked from the landing hero and the dashboard strip (U-18); title "Case Study | PrismOS"; prints light on 2 pages or fewer.
- Data: none; reads the static demo set, not the visitor's storage.
- UI: one public page between the landing and the app.
- Checks: unit: the page's ECV and PI equal the formatted results of `calculateAllFinancials` (fails: no page); vitest-axe; e2e: one h1, 0 console errors, both links navigate, print preview of 2 pages or fewer; U-15's trademark scan covers it.
- Depends on: U-16, P- (one Ps disclaimer constant; weighted strengths). U-18 comes after it and adds the strip's link.
- Effort: M

### U-34. Two-minute walkthrough script
- Tier: 1
- Source: PLAN 7E.
- Today: none.
- Change: `docs/showcase/walkthrough.md`, eight beats, each a time mark, a screen, one action and a line to say (25 words or fewer), written for a first-time visitor: 0:00 landing, open the case study; 0:15 dashboard, the KPI row and the Pearls on the Portfolio Map; 0:30 pipeline, sort by PI with the keyboard and open the flagship; 0:45 overview, gate history and qualification; 1:00 PRISM, 7 criteria and Ps with its disclaimer; 1:15 Financials, the Gate 4 ECV and one Monte Carlo run; 1:30 the one-pager's print preview; 1:40 the Portfolio review pack; 1:55 close on the case study.
- Data: none.
- UI: none.
- Checks: `e2e/walkthrough.spec.ts` follows the beats in order by the link and heading names the script uses, so a renamed screen fails it (fails today: no case study, no sub-nav); `npm run lint:docs` passes; one timed dry run by the owner under 2:15.
- Depends on: U-14, U-16, U-20, U-33.
- Effort: S

### U-35. Deploy-ready localStorage build checklist
- Tier: 1
- Source: PLAN 7E and Phase 7 defaults ("ask before any push or deploy"); pre-launch F3-F18.
- Today: no checklist; the gaps are listed in docs/architecture/review-2026-12-09/pre-launch.md.
- Change: `docs/showcase/deploy-checklist.md`, ticked in the release PR. (1) Build: `npm ci`, `npm run verify`, `npm run test:e2e` green on a production build with no auth or DB variables. (2) Config, each line pointing to its X- item: auth flag read as `=== 'true'` and `.env.example` lines commented (F4); HSTS, no `X-Powered-By`, no echoed nonce (F5); Zod jitless (F6); auth pages 404 without auth (F7); `app/global-error.tsx` and an uptime check on /api/health (F8); `images.unoptimized` and a host spend cap (F9); sharp and libvips excluded and logged (F10); data-in-browser notice (F12); Clear All removes the reviewer name (F13); robots, `metadataBase`, card type (F14); `.observer.lock` (F16); dependency check (F17); startup work off the first paint (PERF-2); data safety (S1, S4, S5, F1, F11, F18). (3) Content: tier-1 U- items closed; scans for "Stage-Gate" outside the notices, for employer names, and `git status --short | grep 09-competitive` empty; repo visibility matches the GitHub links (F3). (4) After deploy: /api/health reports `localStorage` and `authEnabled: false`; a header curl; a fresh browser seeds the demo; walkthrough.spec passes against the URL. (5) The owner's sign-off: no push or deploy without it.
- Data: none.
- UI: none.
- Checks: the checklist's commands run clean on a local production build, output pasted in the PR; `npm run lint:docs` passes.
- Depends on: X- (the config items above), U-34.
- Effort: S

### U-36. The project brief says when it is complete, in every variant
- Tier: 2
- Source: Wave 5 PR A finding (2026-12-11).
- Today: "Project brief complete — ready for gate review." (modules/prism/ui/ProjectCanvas.tsx:159) renders only while the brief is closed and empty or incomplete (:263), so a complete brief never shows it. The status line, the gate's missing fields and the "Complete" markers (:301) apply only to scope `commercial-full`; `getCanvasCompletionStatus` also returns `commercial-lite`, `commercial-xpress` and `td` (modules/prism/ui/canvas-validation.ts:171), which show no status at all.
- Change: the closed brief shows one status line for every scope with requirements: missing fields ("Gate 5 needs: ...") or complete; the "Complete" markers and the Gate Reviews badges use the same scope test.
- Data: none.
- UI: lite, Xpress and TD projects get the same brief status as full ones.
- Checks: component tests: a complete full brief shows the complete line when closed (fails); a lite project at Gate 5 with a missing field shows "Gate 5 needs:" (fails); axe.
- Built (backlog wave B1), where it differs from the above:
  - `hasBriefRequirements` (`modules/prism/ui/canvas-validation.ts`) is the one scope test; the gate review form's "Project brief incomplete" warning uses it too, so an XPress project is warned against its own Gate 3 fields.
  - The complete line carries a check icon, as the incomplete line carries its alert icon.
- Depends on: none.
- Effort: S

### U-37. PRISM criterion rows fit at 320 px
- Tier: 2
- Source: Wave 5 PR A reflow probe (2026-12-11).
- Today: on /pipeline/proj-hffr-pa6/prism at 320 px, each criterion's toggle row (modules/prism/ui/PrismScoringForm.tsx:140) puts its histogram and score 3-7 px past the card into the page padding. The page doesn't scroll sideways, so reflow.spec passes, but a wider font would tip it over, as the Gate Reviews header did in CI.
- Change: the row's name block can shrink (`min-w-0`, the name wraps) and the histogram drops below a breakpoint, so the score and chevron stay inside the card.
- Data: none.
- UI: same row; narrower screens lose the histogram.
- Checks: e2e at 320 px: every criterion row's `scrollWidth` equals its `clientWidth` and no row child ends past the card (fails: 7.3 px).
- Built (backlog wave B1), where it differs from the above:
  - No `min-w-0`: the names already wrap at spaces, and the overflow came from single long words ("Attractiveness"). With `min-w-0` such a word spills over the histogram instead of past the card.
  - The histogram shows from `sm` (640 px) up, the breakpoint the app already uses to hide labels.
  - The e2e also checks that each name holds its text, which catches that spill.
- Depends on: none.
- Effort: S

### U-38. Ps shows the same precision on every screen
- Tier: 2
- Source: Wave 5 PR B walkthrough (2026-12-11); owner decision 2026-12-11 (backlog).
- Today: the flagship's PRISM Ps reads 68.5% on its PRISM page (`modules/prism/ui/PsDisplay.tsx:73`, one decimal) and 69% on the case study (`modules/onboarding/ui/CaseStudy.tsx:94`), its score cards (`modules/projects/ui/project-page/ProjectScoreCards.tsx:102`) and the pipeline grid (`modules/projects/ui/ProjectGridView.tsx:322`), all whole numbers. The dashboard's average and the AI rater modal use one decimal (`formatPercent`, `shared/lib/format-utils.ts:109`).
- Change: one precision for a project's Ps, through `formatPercent`, on every screen; whole numbers fit a value the disclaimer calls an approximation. `docs/showcase/walkthrough.md` and its spec follow the screen.
- Data: none.
- UI: Ps reads the same wherever it shows.
- Checks: unit: the four components render the flagship's Ps as the same string (fails today: "68.5%" and "69%"); e2e walkthrough passes with the script's figure.
- Built (backlog wave B1), where it differs from the above:
  - Owner decision (2026-12-11): whole numbers. `formatPs` (`modules/prism/model`) formats every PRISM Ps on screen: the four above, the one-pager, the AI jury table, the AI rater modal, the group scoring panel, the gate monitor (its Ps change in whole points), the dashboard's average and the methodology calculator.
  - `ps-wording.test.ts` fails on a Ps formatted by hand in a component; the ECV's Ps (Pc × Pt), shown to four decimals, is exempt by file.
  - The AI prompt text keeps one decimal: it is not a screen.
  - The PRISM scoring e2e reads 49% (48.9 before), and the empty dashboard's guard looks for an exact "0%".
  - Bands read the whole percent shown: PsDisplay's High/Moderate/Low, the methodology calculator's colors (now 60% and up, as PsDisplay) and the dashboard's High Risk count. The gate monitor's Ps change is the difference of the two percents shown, with no signed zero.
  - The Portfolio Map's table and tooltip use `formatPs`; the guard catches names that end in `ps`, not `d.x`.
- Depends on: none.
- Effort: S

### U-39. Clear out what the first-visit strip left behind
- Tier: 2
- Source: Wave 5 PR B (U-18) findings; owner decision 2026-12-11 (backlog).
- Today:
  - `ReplaceAllDialog`'s `onApplied` prop (`composition/data/ui/ReplaceAllDialog.tsx:75-86`) has no callers since the welcome card went.
  - `tourCompleted` is saved by the settings slice (`composition/store/settings-slice.ts:29`, set by the tour's completion) but no component reads it.
  - The strip's Template link dropped the old card's tooltip ("Download a CSV template to fill in with Excel or Google Sheets").
- Change: show each is unused with a search, then remove `onApplied` and stop storing `tourCompleted` (a stored value with no reader; old saved settings keep parsing). The Template link gets its purpose back in its accessible name, not a tooltip, if the label alone doesn't say it.
- Data: `prismos-ui-settings` loses `tourCompleted`; the schema still accepts it in older saves.
- UI: none, beyond the Template link's name.
- Checks: `git grep` shows no reader before each removal; settings-slice tests load a save that still holds `tourCompleted`; the strip's axe test passes.
- Built (backlog wave B2), where it differs from the above:
  - `completeTour` goes with `tourCompleted`: setting the value was its only job, so the tour no longer reads the store.
  - A save without `tourCompleted` used to fail the schema and fall back to the defaults, losing its theme; it now loads.
  - The Template link's name is "Template for CSV import": the visible label, then its purpose in screen-reader text.
  - `applyReplaceAll` still resolves a boolean that only `onApplied` read; it is left for the next list.
- Depends on: none.
- Effort: S

## Open questions for the owner

1. PERF-1: may small charts leave Recharts for plain SVG/HTML, changing the AGENTS.md "Charts" rule? Default: yes, for the five charts in U-31 (funnel, innovation mix, scenario bars, Portfolio Map, Monte Carlo histogram), which makes /dashboard, /scenarios and the first Monte Carlo run Recharts-free (measured upper bound −679 ms and −495 ms); Recharts stays for the other charts; `interval={0}` ships now either way.
2. D9: take "ECV Two-Factor" off the project financials? Default: yes. ECV depends on the gate (AGENTS.md), and two ECVs side by side ask the visitor which one is right; Two-Factor keeps its Methodology page and calculator.
3. D13: one brand mark (the favicon prism) and, in dark mode, a light-navy primary with amber kept for accents and focus? Default: yes; dark charts already emphasize in light navy, so the amber primary is the odd one out.
