# PrismOS UI/UX audit (report-only)

> Dated audit (history, not instructions). Run on 2026-12-09 against the production build of `claude/phase7-showcase`; report only, nothing was fixed in the run. Evidence files (`<audit-evidence>/...`) stayed in the audit session and are not in the repo. Commit hashes are remapped to the rewritten history.

## Scope

On 2026-12-09 I audited the production build of `claude/phase7-showcase` at HEAD 69250a1, served at http://localhost:3100 in localStorage mode, with headless Chromium (Playwright). Every run used fresh browser contexts seeded with the specialty-materials demo. I followed the copybook.page prompt "UI/UX audit as a senior designer" in report-only mode, so I changed no code; its design-system note is at <audit-evidence>/design-system-note.md.

The sweep covered all 14 routes, with Settings counted as 5 tabs (18 views), at 375, 768 and 1440 px in light and dark: 108 full-page screenshots, plus overflow and touch-target measurements. Axe-core 4 (WCAG 2.0, 2.1 and 2.2 A/AA tags) ran at 375 and 1440 in both themes, with the mouse parked and a 600 ms wait before each scan. I also ran:
- a focus-visibility scan that pixel-diffs every Tab stop focused against unfocused (12 routes, light and dark, plus edit mode);
- keyboard-only runs of three flows: create a project, score PRISM, and edit and save a project;
- focus-trap checks on the Add Project dialog, the gate review dialog and the delete confirm;
- 200% page zoom (720×450 at DPR 2), 200% text-only zoom and 320 px reflow;
- print to PDF from both themes;
- loading (CPU throttled 6×), empty (Clear All and Start Fresh), not-found and corrupt-storage states.

I looked at the screenshots myself. Everything is under <audit-evidence>/:
- scripts in scripts/;
- raw results in the *.json files;
- screenshots in shots/, crops/, focus/ and print/.

The browser console showed 0 errors on every route in both themes. Axe found only the contrast items listed below.

## Taste baseline (step 1)

- **Who:** innovation and R&D portfolio managers and gatekeepers at a specialty-materials firm.
- **What for:** deciding what to fund, kill or advance at a gate, with Cooper's PRISM, gate-specific ECV and buckets, and preparing the gate meeting (one-pager, review pack).
- **Character:** a calm, credible decision instrument with a board-pack editorial feel: navy, serif headlines, quiet dense numbers, the method shown with citations. At its best each view has one focal number or finding, gray context with one emphasized mark, and nothing that explains itself.
- **The docs as hypotheses:** the AGENTS.md UI and chart rules (no helper text, never color alone, start gray and color the point, print is light) hold up well; the 7B/7C charts and the print views meet them. The drift is in older surfaces: three KPI-card styles, four section-title styles, helper text, two scoring UIs. The dark theme turns the primary from navy to amber, which changes the product's personality rather than just its lighting. Whether amber should be an accent only is a hypothesis to test (D13).

## Findings

Severity: critical blocks a core flow or loses user data; high fails WCAG A/AA on a core path or badly hurts the first impression; medium is visible and worth fixing before the demo; low is polish. "Known" means listed in PLAN.md Open issues or the Decisions log. Paths below are relative to the repo or to <audit-evidence>/.

### A. Correctness floor

**C1 · high · new · Sidebar navigation has no visible keyboard focus in light theme**
- Evidence: the focus scan found 0 changed pixels for all 7 sidebar links on all 12 routes scanned, light theme at 1440 (focus-light.json). A 4× side-by-side is in crops/sidebar-focus-compare.png. Cause: app/globals.css:202 `--sidebar-ring: 213 53% 25%` on app/globals.css:195 `--sidebar-background: 222 47% 24%` gives 1.13:1. Dark is fine (amber ring, 8.4:1).
- Repro: light theme, any app route, press Tab 3 times. Focus is on "Dashboard" with no visible change.
- Fix: set light `--sidebar-ring` to `38 92% 50%` or `0 0% 100%`.

**C2 · high · new · Sorting the pipeline table is mouse-only**
- Evidence: all 9 th elements have tabIndex -1 and no button (kb-flows-light.json → thTabbable). Tab goes from Add Project to search, the 3 filters, then the rows, and skips the headers. The column-info tooltips are hover-only spans. Source: components/pipeline/ProjectGridView.tsx:235-262. Seen at /pipeline, 1440, light.
- Repro: /pipeline, Tab through the page. No header takes focus.
- Fix: a `<button>` inside each th (keep aria-sort on the th), and a focusable tooltip trigger for the info icon.

**C3 · medium · new · The Add Project dialog loses focus on close and confirms nothing**
- Evidence: the trap works (40 Tabs stay inside, Shift+Tab wraps), and an empty submit focuses Project Name and lists 4 errors. But after a create, Escape or Cancel, focus lands on body. No toast appears and the page does not navigate (kb-create-light.json). The opener is a plain button, not a DialogTrigger (components/pipeline/PipelinePageContent.tsx:121).
- Repro: /pipeline, keyboard-create a project, then press Tab. Focus restarts at the top of the page.
- Fix: wrap the opener in `<DialogTrigger asChild>`, or use onCloseAutoFocus with a ref. Toast "Project added" with a link to it.

**C4 · medium · new · Keyboard edit-and-save on the project page**
- Evidence (kb-flows-light.json):
  - Enter on Edit leaves focus on Cancel, so a second Enter throws the edit away.
  - After Save, focus falls to body. The toast does appear.
  - The name and description fields use `border-0 … focus-visible:ring-0` (components/pipeline/ProjectDetailView.tsx:446,454). crops/edit-name-focus-zoom.png shows no indicator; description focus changed only the caret, 42 px (focus-light-edit.txt #7).
  - The variant and track selects use `focus:ring-0` (:549,:622) and show only a faint ring (crops/focus-edit-track.png).
- Repro: /pipeline/proj-hffr-pa6, 1440, light. Tab to Edit, Enter, Tab around, Save.
- Fix: focus #edit-name when entering edit mode, and return focus to Edit after Save or Cancel. Put `focus-within:ring-2 ring-ring` on the EDIT_FIELD_CLASS wrapper (:114).

**C5 · medium · known · Unnamed controls in edit mode**
- Axe reports button-name ×8 in edit mode at /pipeline/proj-hffr-pa6, 1440, light: the Select triggers and the TeamMemberEditor remove buttons (kb-flows-light.json → editAxe). Already in PLAN (5.1, 7C.3).

**C6 · medium · new · PRISM score buttons claim radio semantics without radio keyboard behavior**
- Evidence: components/shared/ScoreButtonGroup.tsx:33-55 uses role="radiogroup" and role="radio", yet every button is a tab stop: 30 for the first criterion, about 200 with all 7 open. ArrowRight does nothing, and reaching the first score takes 22 Tabs. A score saves on Space with no confirmation or undo (74.4 → 71.8, kept after reload) (kb-flows-light.json).
- Repro: /pipeline/proj-hffr-pa6/prism, Tab to "Score 1 of 10", press ArrowRight.
- Fix: a roving tabindex with arrow keys, or drop the radio roles and use aria-pressed. Optionally an Undo toast.

**C7 · medium · known root cause, new surfaces · Red text and buttons below 4.5:1**
- Add Project validation text: 8 nodes at 4.45:1 in light and 4.35:1 in dark (--destructive) (kb-create-light.json, dialogs.json; shots/dlg-add-errors-light-375.png).
- Settings › Data Management "Clear All Data" button: 4.37:1 in dark at 375 and 1440 (sweep-dark.json).
- Gate review "Rationale is required": 3.99:1 in dark, from hard-coded text-red-600 with no dark variant (components/gates/GateReviewForm.tsx:170,227; shots/dlg-gr-errors-dark-1440.png).
- Fix: add `dark:text-red-400` in GateReviewForm. For --destructive, see the known token decision.

**C8 · medium · new (PLAN says the calculator "passes axe" because the scan ran collapsed) · PRISM calculator on /methodology/prism**
- With a criterion expanded, axe reports color-contrast ×6. The guidance text, text-slate-400 on white, is 2.63:1 in both themes (components/methodology/calculators/PrismCalculator.tsx:128,148; misc.json).
- The accordion triggers have no focus style (components/ui/accordion.tsx:26), and the item's overflow-hidden (PrismCalculator.tsx:103) clips the outline. In dark, 6 of 7 triggers change 0 pixels on focus (focus-dark.txt; crops/focus-dark-calc.png).
- Fix: change the guidance to text-slate-600, and add `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset` to AccordionTrigger.

**C9 · medium · partly known · Reflow at narrow widths**
- Known: /pipeline overflows 124 px at 375 and 33 px at 768; /methodology/prism overflows to 534 px at 375.
- New, at 320 px (zoom.json):
  - Project page +14 px (Download HTML).
  - PRISM +33 px, the header buttons (crops/reflow320-prism-top.png).
  - Financials +42 px, the tab list.
  - Scenarios +35 px.
  - Review table +22 px.
- New, at 768:
  - The PRISM header truncates the name to "Hal…" (crops/prism768d.png).
  - The project-brief chevron wraps below its chips (crops/proj768l_bottom.png).
- New, at 375:
  - The Brief and Charter headers squeeze into a narrow column (crops/proj375l_3.png).
  - The landing header overflows 8 px and cuts off "Launch App" (crops/home375l_0.png).
- Fix: flex-wrap on the header action rows, and overflow-x-auto on the financials TabsList.

**C10 · low · new · Text-only zoom to 200%**
- Page zoom at 200% passes on all 12 routes (WCAG 1.4.4 met).
- With the root font size at 200% and the viewport at 1440, these overflow: /pipeline +158 px, PRISM +155, methodology +126, and financials +224, where "ECV Two-Factor" is clipped to "$7,374,5" (crops/text200-fin-top.png; zoom.json).
- Fix: move the metric-card grids from sm: to xl: breakpoints, and add min-w-0 and break-words to card values.

**C11 · low · new · Input borders 1.24:1 in both themes**
- Light --input on white and dark --input on the card both compute to 1.24:1 (app/globals.css). Fields read as faint boxes, for example on /pipeline/proj-hffr-pa6/financials.
- Fix (L1): light about 214 20% 68%, dark about 220 15% 35%.

**C12 · medium · new · Settings tabs: the selected tab is hard to tell apart**
- The active and inactive tabs differ only in text color, #243342 vs #5c6b7f (probe.js output; shots/settings-display__1440__light.png).
- Fix: components/settings/SettingsTabs.tsx:25, active tab bg-primary text-primary-foreground or an underline.

**C13 · low · new · Unnamed focusable charts**
- The dashboard Stage Funnel and Portfolio Map SVGs are role="application" tabindex="0" with no name (probe.js).
- Fix: pass the ChartFrame title as aria-label, or turn off accessibilityLayer if the Table toggle is the accessible alternative.

**C14 · low · advice · Touch targets**
- Nothing fails WCAG 2.2 2.5.8 at 24 px once spacing is counted (sweep-light.json → small).
- Below the 44 px advice:
  - citation icons, 12 px;
  - scenario checkboxes and dialog Close buttons, 16 px;
  - the welcome-card close, 20 px;
  - the edit-mode selects, 24 px;
  - filter chips, 28 px.
- The score buttons are 44 px. Enlarge the hit areas of the citation icons and the Close buttons.

### B. States

**S1 · high · new (no-confirm is known for Import/Load Demo; Start Fresh and the broken recovery are new) · One click empties the demo and onboarding cannot bring it back**
- Start Fresh takes the projects from 10 to 0 with no confirm, and the 4 OKRs remain (start-fresh.js output; shots/after-start-fresh.png; components/dashboard/DemoDataBanner.tsx:27-40).
- Then "Explore Demo Data" only hides the welcome card, leaving 0 projects (explore-demo.js; components/tour/EmptyStateActions.tsx:53-57).
- "Create Your First Project" goes to /pipeline without opening the dialog (:67).
- The only way back is Settings › Data Management.
- Repro: fresh context, /dashboard, Start Fresh, then Explore Demo Data.
- Fix: put Start Fresh behind an AlertDialog. Make Explore Demo Data load the demo when the portfolio is empty. Make Create Your First Project open the Add Project dialog.

**S2 · medium · new · The empty pipeline gives the wrong message and no action**
- /pipeline with 0 projects and no filters says "No projects match your filters", with no CTA (components/pipeline/ProjectGridView.tsx:223; shots/empty_pipeline__1440.png).
- Fix: when projects.length is 0, show "No projects yet" and an Add Project button.

**S3 · medium · new · Empty states that show numbers as if they were data**
- After Clear All (states.json; shots/empty_dashboard__1440.png, shots/empty_portfolio__1440.png):
  - The dashboard shows "Average Ps 0.0%" (components/dashboard/PortfolioKpiCards.tsx:73-74).
  - /portfolio shows "Pipeline Balance 50%" (components/dashboard/Phase2KpiCards.tsx:151-153).
  - The bucket chart is titled "Incremental Is 45 Points Under Target" with every bar at 0.
  - The map draws empty $0–$4 axes.
- Fix: when n=0, show "—" and a "No active projects" title, and skip the empty plot.

**S4 · medium · new · Corrupt storage shows an empty portfolio with no message**
- With invalid JSON in prismos-prism-projects, the dashboard shows the demo banner over 0 projects and no toast; only a console.warn records it (lib/dal-client.ts:55-77; states.json → corrupt; shots/state-corrupt-dashboard.png).
- Fix: report the read failure up from the DAL and show a banner offering export or reset. Don't overwrite the raw value until the user picks.

**S5 · low · new · Demo OKRs outlive Clear All Data and Start Fresh**
- /portfolio then reads "4 of 4 OKRs Have No Project Behind Them", and there is no OKR editor (known 7C.4) to remove them.
- Fix: clear settings.okrs in both paths, or say in the dialog that they stay.

**S6 · low · new · The not-found states are inconsistent**
- The four not-found views differ (states.json → errors; shots/error_pipeline_nope.png):
  - /pipeline/nope shows "Project Not Found" with no h1.
  - /prism and /financials show plain "Project not found.".
  - /one-pager shows an h1.
- The 404 page uses the landing page's document title.
- Fix: one NotFound component with an h1 and its own title.

**S7 · low · new (pass with a note) · Loading**
- The skeleton appears at once under a 6× CPU throttle, and there is no theme flash.
- The breadcrumb shows the raw "proj-hffr-pa6" until hydration (crops/loading-grid.png).
- Fix: a skeleton bar in the breadcrumb.

### C. Content shown to first-time visitors

**K1 · high · new · The guided tour misdescribes the dashboard**
- Step 1 promises "average PRISM score, and pipeline kill rate". The tiles are Active Projects, Total Pipeline Value, Average Ps, High Risk and Pending Ideas.
- Step 2 says the bubbles are plotted by "PRISM score (x-axis)". The axis is Ps (components/tour/GuidedTour.tsx:54,64; shots/tour-1.png).
- After Escape, focus goes to body.
- "Take a Tour" is the first button on the dashboard.
- Fix: rewrite both steps from the current tiles and chart.

**K2 · medium · new · Two different "Ps" for the same project**
- The project page shows Ps 69% and PRISM 68.5%; financials shows "Ps = Pc x Pt … 0.5600" (shots/pipeline_proj-hffr-pa6__1440__light.png, crops/fin1440d_0.png).
- Fix (L1): label them "Ps (PRISM estimate)" and "Ps (Pc × Pt)".

**K3 · low · new (known only for the dashboard tile) · The Ps disclaimer wording varies**
- components/pipeline/ProjectDetailView.tsx:777 and components/prism/PsDisplay.tsx:101 leave out "The exact algorithm was not disclosed."
- Fix: one constant with the AGENTS.md sentence.

**K4 · low · new · Framework count mismatch**
- The landing page says "12 innovation frameworks" (components/landing/LandingPage.tsx:47); the hub lists 13.

**K5 · low · new · Methodology says 0-10**
- data/methodology-frameworks.ts:68 says "scores each criterion 0-10"; the app scores 1-10.

**K6 · low · new (known for README and the demo description) · "Stage-Gate" capitalized in copy**
- components/landing/LandingPage.tsx:104; data/methodology-frameworks.ts:425,429,432.

**K7 · medium · new · The flagship demo project shows gaps**
- The Halogen-Free PA6 project page (Gate 4, Testing) shows "No gate reviews recorded yet" and a "Gate 4 needs: Target market, Value proposition, …" warning (shots/pipeline_proj-hffr-pa6__1440__light.png).
- Fix: add 1-3 past gate reviews and fill in the brief in data/demo-materials.ts.

### D. Print

**P1 · medium · new · Printing the dashboard prints screen chrome**
- The welcome card, banner, filter chips and Table/Export buttons all print, and the "All" chip prints white on white. The legend dots vanish, Innovation Mix splits across pages, and map labels are cut off at the right (print/dark_dashboard-all.png).
- The one-pager (1 page) and review (2 pages) print light from dark: pass (print/dark_pipeline_proj-hffr-pa6_one-pager-1.png, print/dark_portfolio_review-all.png).
- Fix: print:hidden on EmptyStateActions, DemoDataBanner, the filter bar and the ChartFrame controls; break-inside-avoid on cards; print-color-adjust:exact on the legend dots.

**P2 · low · new · tabular-nums on whole table bodies spaces the hyphens**
- It renders "PCR- -Ready", "- 0.31" and "- -" (components/portfolio/PortfolioReview.tsx:100, components/pipeline/ProjectGridView.tsx:304-328; crops/review-hyphens.png).
- Fix: apply it to numeric cells only.

### E. Design ceiling (authority level)

**D1 · medium · L2 · The dashboard opens with two competing amber boxes**
- The welcome card and demo banner take the first 650 px at 375 and are heavy brown blocks in dark. "Explore Demo Data" makes no sense over a loaded portfolio (crops/dash375l_0.png, shots/dashboard__1440__dark.png).
- Merge into one slim strip.

**D2 · medium · L2 · The project page buries its sub-pages**
- PRISM and Financials are linked only by helper-text cards 2,400 px down at 1440 and 4,000 px at 375 (components/pipeline/ProjectDetailView.tsx:995-1012). Financials' back link goes to PRISM (components/financials/FinancialModelingView.tsx:109).
- Add a sub-nav: Overview · PRISM · Financials · One-pager.

**D3 · medium · L1 · PRISM guidance anchors are hard to read**
- They are 10 px uppercase with wide tracking, the low and high anchors run together, and the high anchor is not right-aligned (components/prism/PrismScoringForm.tsx:239; crops/prism-guidance-1440.png). The tooltip repeats the same text.
- Fix: text-xs, sentence case, gap-4, text-right; drop the tooltip.

**D4 · medium · L1 · The KPI row is misaligned**
- The Total Pipeline Value icon wraps and drops "$20.8M" about 16 px below the other numerals. The Pending Ideas tile is shorter, and only that tile is a link (shots/dashboard__1440__light.png).
- Fix: keep the icon on the label line, stretch tiles to equal height, use xl:text-4xl.

**D5 · low · L2 · Three KPI-card styles** (dashboard/portfolio, Scenarios, print). Move Scenarios onto KpiCard.

**D6 · low · L1 · Section-title drift** (4 styles on the project page alone, 24 px sans in Settings, ruled and unruled serif titles). Pick one section-title component.

**D7 · low · L1 · Copy that explains the system**
- components/scenarios/OptimizerCompareCard.tsx:59.
- components/settings/DisplayTab.tsx:42.
- components/pipeline/ProjectDetailView.tsx:1003,1010.
- The duplicated Key insight in components/methodology/FrameworkDetail.tsx:23-26,77.
- The Recalibration disclaimer.
- Cut them.

**D8 · low · L1 · Money inputs show raw numbers** ("1400000"). Show them formatted.

**D9 · low · L3 · Two ECVs side by side** ("ECV Two-Factor" next to Gate-Specific ECV; components/financials/EcvDashboard.tsx:153-159). Keep Two-Factor in Methodology only.

**D10 · low · L2 · One chart, two names** ("Portfolio Map" and "Risk-Return Bubble Chart").

**D11 · low · L1 · Bucket value labels sit beside the target tick** (crops/port1440l_0.png).

**D12 · low · L1 · A light badge in dark** ("Under Budget" bg-blue-100, components/pipeline/BudgetVarianceCard.tsx:45; crops/proj1440d_0.png).

**D13 · low · L3 · Brand drift** (the landing scales icon vs the app's "P" tile; amber primary in dark).

**D14 · low · L1 · Formats** ("$-0.8M ECV" in components/scenarios/ScenarioProjectList.tsx:148; nulls shown as "--", "None" and "—"). Use "—" everywhere.

**D15 · low · L2 · A second scoring UI** (the methodology calculator; shots/calc-expanded-dark.png). Reuse ScoreButtonGroup; this also clears the known white-card and card-in-card items.

**D16 · low · L1 · Scenarios page padding** (extra p-6 and a text-2xl h1; app/(app)/scenarios/page.tsx:11,13).

### Known items confirmed in passing
- Status shown by color only on the /portfolio KPIs.
- No full Ps disclaimer on the dashboard tile.
- Settings bucket swatches do not match the charts.
- The Ps model badge label.
- The calculator stays white in dark, and is a card in a card.
- Top Strengths ranks raw scores.
- A bucket share can go negative (-4%).
- Load Demo and Import replace data with no confirm.
- Stage and gate can disagree in Add Project.

## Correctness table

| Page | Viewport | Issue | Sev | Status |
|-|-|-|-|-|
| All app routes | all, light | Sidebar focus invisible (C1) | high | open |
| /pipeline | all | Sort headers not keyboard operable (C2) | high | open |
| /dashboard | all | Start Fresh wipe; Explore Demo Data no-op (S1) | high | open |
| /dashboard tour | 1440 | Wrong tour copy (K1) | high | open |
| /pipeline dialog | 1440 | Focus lost, no confirmation (C3) | medium | open |
| /pipeline/[id] edit | 1440 | Focus on Cancel, lost after Save, ring-0 (C4) | medium | open |
| /pipeline/[id] edit | 1440 | Unnamed controls (C5) | medium | known |
| /pipeline/[id]/prism | all | Radio roles without arrow keys (C6) | medium | open |
| dialogs, settings | light/dark | Red at 3.99–4.45:1 (C7) | medium | root known |
| /methodology/prism | light/dark | 2.63:1 text; no focus in dark (C8) | medium | open |
| several | 320/375/768 | Reflow (C9) | medium | partly known |
| /settings | all | Weak selected tab (C12) | medium | open |
| pipeline/dashboard/portfolio | empty | Wrong empty copy, fake numbers (S2, S3) | medium | open |
| /dashboard | corrupt storage | Silent failure (S4) | medium | open |
| /dashboard print | Letter | Chrome prints (P1) | medium | open |
| financials, PRISM, pipeline | text 200% | Overflow, clipping (C10) | low | open |
| forms | all | 1.24:1 borders (C11) | low | open |
| /dashboard | all | Unnamed application charts (C13) | low | open |
| many | 375 | Targets under 44 px (C14) | low | advice |

## L3 proposals
1. A project sub-nav as an app-wide information-architecture change (D2).
2. Remove ECV Two-Factor from the project financials (D9).
3. One "Ps" per project, with a named source (K2).
4. One brand mark, with amber as an accent only (D13).
5. Decide whether both the dashboard map and the portfolio bubble chart should stay (D10).

## Not checked
- Screen-reader output (no AT available; checked DOM roles and names only).
- Firefox, WebKit and real touch devices.
- Real browser zoom (emulated two ways).
- forced-colors, prefers-reduced-motion, and numeric CLS.
- Flows outside the requested ones:
  - the Ideas dialogs and idea review;
  - the Scenario optimizer run;
  - the Monte Carlo and Fuzzy tabs;
  - Group scoring, the AI rater and the prompt modals;
  - the post-launch review and the Portfolio-on-a-Page view;
  - the mobile sidebar sheet's focus trap;
  - tour steps 5 and later.
- Chart-mark contrast with the dataviz validator.
- Print in other browsers and with background graphics on.
- DB mode and auth.