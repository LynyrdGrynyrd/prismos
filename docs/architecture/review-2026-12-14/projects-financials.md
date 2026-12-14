# Pipeline, project page, PRISM, financials and gates

> Dated audit (history, not instructions). Reviewer B of the 2026-12-14 UI/UX/AX walk, against a frozen production build of main at aae14ee in localStorage mode. Findings were fixed as the walk went; each one says where. Screenshots stayed in the review session and are not in the repo.

34 findings: 1 critical, 5 high, 15 medium, 13 low; 34 fixed, 0 open or partly fixed.

## Findings

**B-01 · critical · One invalid financial input silently blocks every later save: no error shown, ECV stays stale, edits lost on leave**
- Where: /pipeline/[id]/financials
- Evidence: Pc (commercial success) typed as 70 (a percent instead of 0.7), Tab: no message, 0 [aria-invalid] fields, ECV card still '$8,124,537'. Then Commercialization Cost changed 900,000 -> 300,000 and Tab: the field shows 300,000 but the ECV card still reads $8,124,537 and nothing is stored. Leaving the page and coming back shows Pc 0.7 and C 900,000: both edits are gone. Same with Pc 1.5, Development Cost -5. Cause: handleFieldBlur runs FinancialsFormSchema.safeParse over the whole form and does nothing on failure; RHF validation never runs, so FormMessage stays empty.
- Repro: 1. Fresh context, /pipeline/proj-hffr-pa6/financials. 2. Pc field: type 70, Tab. 3. Commercialization Cost: type 300,000, Tab. 4. ECV card unchanged, no error anywhere. 5. Click Overview, then Financials: Pc 0.7, C 900,000.
- Rule: AGENTS.md 'Numbers that must be right: A mistake here is a wrong ECV shown to a user'; WCAG 3.3.1 Error Identification; user harm: silent data loss
- Status: fixed in #60

**B-02 · high · Cash flows: a duplicate year is accepted, Remove deletes every row of that year, and the table then shows a ghost row the PV no longer counts**
- Where: /pipeline/[id]/financials
- Evidence: Add Row with Year 3, Amount 100,000 on HFFR (year 3 already $3,900,000): stored cashFlows gain a second 3:100000, table shows two Year 3 rows, PV $17,040,915. Click 'Remove year 3' (first): storage drops BOTH year-3 entries (1,2,4,5,6 left) and PV becomes $13,585,564, but the table still shows '3  $3,900,000' (stale row: rows are keyed by year, CashFlowTable.tsx:88). Also accepted silently: year -2, year 1.5 (stored as 1). Add Row with empty fields does nothing and says nothing.
- Repro: 1. /pipeline/proj-hffr-pa6/financials. 2. Year 3, Amount 100000, Add Row. 3. Click the first 'Remove year 3'. 4. Table still lists Year 3 $3,900,000; PV $13,585,564 excludes it; reload shows no year 3 at all.
- Rule: AGENTS.md 'Numbers that must be right' (PV/ECV shown must match the inputs); WCAG 3.3.1
- Status: fixed in #60

**B-03 · high · Fuzzy Pay-Off NPV fields drop the minus sign and decimal point while typing; negative-ECV and Gate 1 projects open in an error state that cannot be fixed by typing**
- Where: /pipeline/[id]/financials (Fuzzy Pay-Off)
- Evidence: Typing -2500000 into Pessimistic NPV shows '2,500,000'; typing 1500000.5 shows '15,000,005' (10x the intended value). Each keystroke is re-parsed with parseFloat(...)||0 and reformatted (FuzzyPayoffTab.tsx:21-22,113). Strain-Indicating Pigment (ECV -$807K) opens with '-403,549.562 / -807,099.123 / -1,614,198.246' (inverted, raw decimals) and 'Pessimistic must be ≤ most-likely ≤ optimistic.'; the user cannot type a negative to fix it. Laser-Marking (Gate 1) opens 0/0/0 with the same error, although 0 ≤ 0 ≤ 0 satisfies the sentence (the check at :62-63 requires optimistic > pessimistic).
- Repro: 1. /pipeline/proj-hffr-pa6/financials, Fuzzy Pay-Off tab. 2. Select all in Pessimistic NPV, type -2500000: shows 2,500,000. 3. Type 1500000.5: shows 15,000,005. 4. Open /pipeline/proj-strain-pigment/financials, Fuzzy Pay-Off: error on load.
- Rule: Concrete harm: a wrong NPV is saved and drives ROV/possibilistic mean; WCAG 3.3.1/3.3.3
- Status: fixed in #60

**B-04 · high · Edit mode saves an empty project name: blank h1, blank pipeline row, 'Project updated' toast**
- Where: /pipeline/[id]
- Evidence: Edit, clear Project Name, Save: toast 'Project updated', h1 is '' and stays '' after reload; the pipeline row and breadcrumb lose the name. With an empty name the Danger Zone's 'Type  to confirm' matches the empty input, so Delete Project is enabled without typing.
- Repro: 1. /pipeline/proj-hffr-pa6, Edit. 2. Clear Project Name. 3. Save. 4. Reload: h1 empty.
- Rule: WCAG 3.3.1 Error Identification; concrete harm: a nameless project in every list
- Status: fixed in #60

**B-05 · high · Unsaved project edits are discarded without warning by the project tabs and sidebar links**
- Where: /pipeline/[id]
- Evidence: Edit, change the name to 'Renamed but not saved', click the 'PRISM' tab in the project nav: navigates immediately, no prompt; Back shows the old name and view mode. Same with the sidebar 'Dashboard' link and a changed description. Only a full reload warns (beforeunload).
- Repro: 1. /pipeline/proj-hffr-pa6, Edit. 2. Change Project Name. 3. Click PRISM in the Overview/PRISM/Financials/One-pager nav. 4. Back: edit gone.
- Rule: Concrete harm: loss of typed edits (several fields, team members, tags) with no warning
- Status: fixed in #60

**B-06 · high · Dark theme: team member name, role and allocation inputs are light gray with light text, 2.63:1**
- Where: /pipeline/[id] (edit mode), dark theme
- Evidence: axe color-contrast ×9 in edit mode, dark only: input[aria-label='Team member 1 name'] etc., foreground #e1e7ef on background #8d8e92 = 2.63:1. The inputs use bg-white/50 with no dark variant (TeamMemberEditor.tsx:50,57,67).
- Repro: 1. Dark theme, /pipeline/proj-hffr-pa6. 2. Edit. 3. Scroll to Team: the three member rows are pale gray boxes with near-white text.
- Rule: WCAG 1.4.3 Contrast (Minimum)
- Status: fixed in #64

**B-07 · medium · Brief 'Complete' labels are 10px emerald-600 at 3.49:1 on every project page**
- Where: /pipeline/[id], light theme
- Evidence: axe color-contrast ×5 on /pipeline/proj-hffr-pa6 (also killed, completed projects, and behind every dialog opened there): .text-[10px].text-emerald-600 '#009966 on #fafaf8, 3.49:1'. The amber-600 'Required for Gate N' label beside it uses the same pattern (ProjectCanvas.tsx:300).
- Repro: 1. Light theme, /pipeline/proj-hffr-pa6. 2. Run axe: 5 color-contrast nodes on the Innovation Project Brief labels.
- Rule: WCAG 1.4.3 Contrast (Minimum)
- Status: fixed in #64

**B-08 · medium · Gate decision radio group: every option is a tab stop and the arrow keys do nothing; the selection is announced as a raw enum**
- Where: /pipeline/[id] (gate review dialog)
- Evidence: role=radiogroup 'Gate decision' with 5 role=radio buttons: Tab goes Go -> Conditional Go -> Kill -> Hold -> Recycle; ArrowRight on Go leaves focus on Go and checks nothing. The Supply/Eco checklists in the same dialog rove correctly (one 'Yes' stop each). The sr-only line reads 'Selected: conditional-go' (GateReviewForm.tsx:320).
- Repro: 1. /pipeline/proj-hffr-pa6, New Review. 2. Tab to Go, press ArrowRight: nothing. 3. Tab: moves to Conditional Go.
- Rule: WCAG 4.1.2 Name, Role, Value (radio role promises arrow-key behaviour); same class as the 2026-12-09 finding C6 that was fixed for the PRISM score buttons
- Status: fixed in #64

**B-09 · medium · Focus falls to <body> after status changes, gate decisions, undo and qualification actions**
- Where: /pipeline/[id]
- Evidence: Measured activeElement = BODY after: Put On Hold (button replaced by Reactivate); Mark Complete confirm; Record Review for Kill and for Go/Conditional Go at Gate 5 (New Review disappears); Undo decision confirm; Post-launch review submit; 'Add condition' (button disables once the fields clear); clicking 'Log trial for …' (its trigger hides, the form gets no focus); Cancel in Add customer and Log trial; removing a trial; Escape on the 'Skip Spec Approval?' dialog. Each time the next Tab starts from the top of the page.
- Repro: 1. /pipeline/proj-hffr-pa6, Edit. 2. Press Enter on Put On Hold. 3. document.activeElement is body. Repeat with New Review > Kill > Record Review.
- Rule: WCAG 2.4.3 Focus Order
- Status: fixed in #64

**B-10 · medium · AI Prompt Generator and Add AI Rater dialogs drop focus to <body> when closed**
- Where: /pipeline/[id]/prism
- Evidence: Open either dialog from its toolbar button with Enter, press Escape: activeElement is BODY at 375, 768 and 1440, light and dark. Both are mounted only while open ({promptModalOpen ? <PromptGeneratorModal …/> : null}, PrismScoringView.tsx:132-148; same pattern in GroupScoringPanel.tsx for Add AI Rater) and opened from plain buttons, not DialogTrigger.
- Repro: 1. /pipeline/proj-hffr-pa6/prism. 2. Focus Generate AI Prompt, Enter. 3. Escape. 4. Tab starts at the skip link.
- Rule: WCAG 2.4.3 Focus Order
- Status: fixed in #64

**B-11 · medium · Scrolling regions that cannot be reached from the keyboard: the AI prompt text and, at 375, the AI jury table**
- Where: /pipeline/[id]/prism
- Evidence: axe scrollable-region-focusable (serious) on .max-h-[55vh] in the PRISM score tab of the AI Prompt Generator, all viewports and themes. The prompt runs well past the box (shots show it cut at 'Name: Halogen-Free…'). Second instance: Group tab at 375 (light and dark), axe scrollable-region-focusable on the AI jury table wrapper div.relative.w-full.overflow-auto (scrollWidth 478, clientWidth 343): its 'Stated SD' and 'Pasted' columns are only reachable by touch or mouse scrolling.
- Repro: 1. /pipeline/proj-hffr-pa6/prism, Generate AI Prompt. 2. Tab through the dialog: the prompt box is never focused, arrow keys cannot scroll it. 3. At 375, Group tab: Tab never lands on the AI jury table, so its hidden columns cannot be scrolled into view.
- Rule: WCAG 2.1.1 Keyboard
- Status: fixed in #64

**B-12 · medium · View toggle is pushed off the left edge on phones: Grid view at x=-15 (375), both buttons off-screen at 320**
- Where: /pipeline at 375
- Evidence: The toolbar row is 'flex justify-end' with no wrap (PipelinePageContent.tsx:127). At 375 the Grid view button spans x -15..25 (cut in half); at 320 Grid view is at left -70 and Page view at -30, so neither is visible and the page cannot be scrolled to them (overflow to the left).
- Repro: 1. /pipeline at 375x812 (or 320 wide). 2. Look at the row above the filters: the Grid/Page toggle is cut off on the left.
- Rule: WCAG 1.4.10 Reflow
- Status: fixed in #64

**B-13 · medium · Edit mode overflows the phone screen: a long key-result chip is 335px wide in a 295px card**
- Where: /pipeline/[id] (edit mode) at 375
- Evidence: Markets & Goals in edit mode: the key-result toggle 'Grades approved by Tier 1 battery-pack suppliers' (whitespace-nowrap from the Button base) ends at x=402 at 375; documentElement.scrollWidth 402, and the mobile viewport zooms out to 402 wide.
- Repro: 1. /pipeline/proj-hffr-pa6 at 375. 2. Edit. 3. Scroll to OKRs: the selected key-result chip runs past the card and the page scrolls sideways.
- Rule: WCAG 1.4.10 Reflow
- Status: fixed in #64

**B-14 · medium · Portfolio-on-a-Page view: rows open a project by mouse only; the Discontinued row fails contrast; wrong empty message**
- Where: /pipeline (Page view)
- Evidence: Rows are TableRow onClick with no tabindex or link (PortfolioOnAPageView.tsx:26-29), so a keyboard user cannot open a project from this view (Tab skips all rows). The Discontinued row is opacity-60: axe color-contrast 3.69:1 (#79838c on #f8fafc, light). axe scope-attr-valid ×11: scope='row' on <td>. A search with no match shows 'No projects yet.' instead of the no-match state the Grid view shows.
- Repro: 1. /pipeline, click Page. 2. Tab: no row takes focus. 3. axe: color-contrast on 'Low-Emission Interior Compound'. 4. Search 'zzzz': 'No projects yet.'
- Rule: WCAG 2.1.1 Keyboard; WCAG 1.4.3 Contrast; WCAG 1.3.1
- Status: fixed in #64 and #67 (the no-match message in #64; keyboard rows, contrast and row headers in #67)

**B-15 · medium · Stage sorts and filters alphabetically by internal key, not in process order; 'Post Launch' vs 'Post-Launch'; RAPID stage sorts and filters as 'Development'; '—' rows jump to the top only for ECV/PI**
- Where: /pipeline
- Evidence: Stage ascending: Business Case, Business Case, Development, Development, 'Acquisition and Testing (Stage 2)', Discovery, Launch, Post-Launch, Scoping, Scoping, Testing (getSortValue returns project.stage, ProjectGridView.tsx:78-79). The Stage filter lists Business Case, Development, Discovery, Launch, Post Launch, Scoping, Testing (labelize + .sort(), PipelinePageContent.tsx:60), and 'Development' also matches the RAPID project shown as 'Acquisition and Testing (Stage 2)'. ECV/PI ascending put the '—' projects first (-Infinity, :92-94) while PRISM, Ps, TRL put '—' last. Each filter menu closes after every tick, so picking 3 stages takes 3 openings.
- Repro: 1. /pipeline. 2. Click the Stage column header. 3. Open the Stage filter.
- Rule: Concrete harm: the pipeline cannot be ordered by stage progress; labels disagree between filter and table
- Status: fixed in #64

**B-16 · medium · Group mode: an AI rater is deleted by one click on a 14×14 '×' with no confirm or undo, and focus is lost**
- Where: /pipeline/[id]/prism (Group)
- Evidence: RaterBadge remove buttons measure 14×14 ('Remove Sample run (Claude)'). Enter removes the rater and its scores at once (4 → 3 remove buttons), no dialog, no toast, activeElement BODY. The VBS 'Remove' on the same page asks 'Remove … and their scores?'.
- Repro: 1. /pipeline/proj-hffr-pa6/prism, Group tab. 2. Tab to the × on 'Sample run (Claude)', Enter. 3. Rater gone, focus on body.
- Rule: Concrete harm: one mis-tap deletes an AI run that changes the AI consensus; WCAG 2.4.3
- Status: fixed in #64

**B-17 · medium · 'Team vs AI Consensus' bars break the chart rules, and the Team bars are near-invisible in dark (1.4:1)**
- Where: /pipeline/[id]/prism (Group)
- Evidence: DebateZonePanel draws bars with bg-navy-800 and bg-warm-amber-500 (DebateZonePanel.tsx:42,49), not --viz tokens; it is not in ChartFrame, its title 'Team vs AI Consensus' names the chart instead of stating a finding, and both series are colored. In dark the Team bar rgb(30,58,95) on its track rgb(29,35,48) is about 1.4:1. No print-color-adjust on the HTML bars.
- Repro: 1. Dark theme, /pipeline/proj-hffr-pa6/prism, Group tab. 2. Scroll to Team vs AI Consensus.
- Rule: AGENTS.md Charts: 'Frame every chart in ChartFrame. The title states the finding', 'Start gray, color the point', 'Colors come from the --viz-* tokens', 'marks 3:1 on the card'; WCAG 1.4.11
- Status: fixed in #64

**B-18 · medium · A stray click outside the Gate Review dialog throws away the whole draft without asking**
- Where: /pipeline/[id] (gate review dialog)
- Evidence: With Hold chosen, a rationale, one attendee and minutes typed, a click on the overlay closes the dialog; reopening shows an empty rationale and no attendees. Escape does the same. A reload gives no beforeunload warning.
- Repro: 1. /pipeline/proj-hffr-pa6, New Review. 2. Choose Hold, type a rationale, add an attendee. 3. Click the dimmed page. 4. New Review again: all empty.
- Rule: Concrete harm: loss of a long gate-meeting record (decision, rationale, attendees, sign-offs, minutes)
- Status: fixed in #64

**B-19 · medium · Most section titles are styled divs, not headings; the project page has one h1 and two h2s**
- Where: /pipeline/[id], /pipeline/[id]/financials
- Evidence: Project page headings: H1 name, H2 Customer Qualification, H3 two customers, H2 Gate Reviews. Team, Key Dates, Markets & Goals, Budget Status, Time to Market, Innovation Project Brief and Project Charter (PDMA Investment Case) are CardTitle divs in three different styles (small sans caps, sans caps with icon, serif rule). Financials has no h2: 'Financial Inputs', 'Cash Flow Projections', 'NPV Scenario Inputs', 'Probability Distributions' are divs, next to the SectionHeader 'ECV Distribution'. Group tab: axe heading-order.
- Repro: 1. /pipeline/proj-hffr-pa6. 2. List headings (screen reader H key or devtools): only 4 sections reachable.
- Rule: AGENTS.md 'One heading rhythm. A section title is SectionHeader'; WCAG 1.3.1 Info and Relationships, 2.4.6
- Status: fixed in #64

**B-20 · medium · Restore is disabled with the reason only in a title tooltip; the confirm promised a 30-day restore and nothing says it has passed**
- Where: /pipeline/[id] (killed project, edit)
- Evidence: Low-Emission Interior Compound (killedAt 2026-03-18): Edit shows a greyed 'Restore' button, title='Restore window expired'; disabled buttons take no focus and title is not shown on touch, so most users get no reason, and the project has no other way back. Stage select is disabled too.
- Repro: 1. /pipeline/proj-low-voc-interior. 2. Edit. 3. Status card: Restore is grey, no text explains why.
- Rule: WCAG 3.3.2 Labels or Instructions / 1.3.1 (information only in title); concrete harm: confusing dead end
- Status: fixed in #64

**B-21 · medium · Qualification stage chips do not expose reached/skipped state, and stage moves and trial deletions are one click with no confirm or undo**
- Where: /pipeline/[id] (customer qualification)
- Evidence: Accessible names of the Tier 1 chips: 'Sample Request', 'Lab Trial', 'Plant Trial' (aria-current=step), 'Spec Approval', 'First Order'; the reached state is only an aria-hidden check icon and a fill. Clicking 'Lab Trial' moves the customer back from Plant Trial immediately (no toast, no undo; linked gate conditions read this stage). The trash on a trial row deletes it instantly, while removing a customer asks first.
- Repro: 1. /pipeline/proj-hffr-pa6. 2. Screen reader on the Tier 1 chips: no 'reached'. 3. Click Lab Trial: stage drops at once. 4. Click a trial's trash: gone.
- Rule: WCAG 1.3.1 Info and Relationships; concrete harm: accidental change of a stage that gate conditions depend on
- Status: fixed in #64

**B-22 · low · A negative ECV in the score card overflows its card and the page at 768**
- Where: /pipeline/[id] at 768
- Evidence: Low-Emission Interior Compound at 768: '-$508K' at text-4xl ends at x=775; scrollWidth 775 > 768 (overflow offender p.text-4xl.text-rose-700).
- Repro: 1. /pipeline/proj-low-voc-interior at 768x1024. 2. ECV card: the value runs past the card edge.
- Rule: WCAG 1.4.10 Reflow (spirit); visual clipping of the key number
- Status: fixed in #64

**B-23 · low · Raw Zod validation text in Add Project (TRL) and Add AI Rater (pasted JSON); clearing TRL shows 0**
- Where: /pipeline (Add Project), /pipeline/[id]/prism (Add AI Rater)
- Evidence: TRL 0 or empty: 'Too small: expected number to be >=1'; TRL 12: 'Too big: expected number to be <=9'; TRL 2.5: 'Invalid input: expected int, received number'. Clearing the field displays '0' (onChange Number('')). Add AI Rater with {"scores":{"PA1":8,"PA2":12}} shows 'Schema error: Too big: expected number to be <=10 (path: scores.PA2)' and does not say that 18 sub-factor scores are missing.
- Repro: 1. /pipeline, Add Project. 2. TRL: 2.5. 3. Add Project. 4. /pipeline/proj-hffr-pa6/prism, Group, Add AI Rater, paste {"scores":{"PA1":8,"PA2":12}}.
- Rule: WCAG 3.3.3 Error Suggestion
- Status: fixed in #64

**B-24 · low · Stage card says 'Gate 1 · Next: Gate 1' for a discovery-stage project**
- Where: /pipeline/[id]
- Evidence: Laser-Marking Additive (discovery, lite): Stage card reads 'Gate 1 · Next: Gate 1 · Lite process' — the gate passed and the next gate are the same number.
- Repro: 1. /pipeline/proj-laser-mark. 2. Stage card.
- Rule: GLOSSARY/AGENTS 'gateNumber: Last gate passed … Reading it as the next gate' is the common mistake; the copy makes both readings at once
- Status: fixed in #64

**B-25 · low · A new project with no financials shows ECV '$0' with a green up-trend icon**
- Where: /pipeline
- Evidence: Created a project at Development (Gate 3) with no financial data: its pipeline row shows '↗ $0' in emerald and PI '—'.
- Repro: 1. /pipeline, Add Project, Stage Development, fill required fields. 2. Back to /pipeline: ECV $0 with the positive icon.
- Rule: AGENTS.md 'Empty values… a value that is missing or does not apply shows NO_VALUE'
- Status: fixed in #64

**B-26 · low · Monte Carlo inputs show floating-point noise, and an out-of-range value silently rewrites the other two fields**
- Where: /pipeline/[id]/financials (Monte Carlo)
- Evidence: On first load Pc Min shows '0.5499999999999…' and Pv Max '0.9500000000000…' (375: '0.549999', '0.950000'). Typing 99999999 into Pc Min turns Min, Mode and Max all into 1 with no message.
- Repro: 1. /pipeline/proj-hffr-pa6/financials, Monte Carlo. 2. Read Pc Min and Pv Max. 3. Type 99999999 in Pc Min, Tab.
- Rule: Concrete harm: probabilities look corrupted; WCAG 3.3.1 for the silent clamp
- Status: fixed in #64

**B-27 · low · Page titles never name the project, and not-found pages keep them**
- Where: /pipeline/[id], /pipeline/[id]/prism, /financials, /one-pager
- Evidence: Every project shows 'Project Detail | PrismOS', 'Project Scoring | PrismOS', 'Financial Modeling | PrismOS' or 'Gate One-Pager | PrismOS'; /pipeline/does-not-exist (h1 'Project not found') is still titled 'Project Detail | PrismOS'.
- Repro: 1. Open two projects in two tabs: identical tab titles.
- Rule: WCAG 2.4.2 Page Titled
- Status: fixed in #64

**B-28 · low · Helper text the UI rules forbid**
- Where: /pipeline/[id], /pipeline/[id]/financials, /pipeline/[id]/prism
- Evidence: Financials: 'Risk-free rate (e.g., 0.05 = 5%). Cooper specifies probabilities carry the project risk.', 'Probability of commercial success given technical success. This is NOT Ps.', 'Go-forward costs only — sunk costs excluded.'; Fuzzy: 'Pre-populated from ECV ($8,124,537). Adjust as needed.'; collapsed brief: 'Complete your project brief to improve AI-PRISM scoring accuracy.' (deprecated AI-PRISM name, also shown on the SPARK-scored AI-adoption project); Group tab callout 'Group Mode enables multi-rater PRISM evaluation…'; gate review warning '…recommended but not required.'
- Repro: 1. Visit the three pages and read the grey sentences under fields and cards.
- Rule: AGENTS.md UI rules: 'No taglines, helper text or secondary labels. If a screen needs them to make sense, fix the layout.'
- Status: fixed in #64

**B-29 · low · Missing values read 'Not set' or blank instead of '—'**
- Where: /pipeline/[id]
- Evidence: Key Dates 'Target Launch: Not set', Markets & Goals 'Sustainability Not set', 'LCA status Not set', 'OKRs Not set'; a trial with no note leaves the Note cell blank (Connector manufacturer, Oct 2, 2026).
- Repro: 1. /pipeline/proj-ai-formulation: Target Launch, OKRs. 2. /pipeline/proj-hffr-pa6: Connector manufacturer trial table.
- Rule: AGENTS.md 'Empty values. On screen, a value that is missing or does not apply shows NO_VALUE ("—")' (note: unit tests currently assert 'Not set', so the rule and tests disagree)
- Status: fixed in #64

**B-30 · low · 'Clear filters' in the no-match state drops focus to <body>**
- Where: /pipeline (empty filter state)
- Evidence: Search 'zzzzqqq', activate 'Clear filters': the button unmounts with the empty state and activeElement is BODY.
- Repro: 1. /pipeline. 2. Search zzzzqqq. 3. Enter on Clear filters. 4. Tab restarts at the top.
- Rule: WCAG 2.4.3 Focus Order
- Status: fixed in #64

**B-31 · low · First arrow press on the autofocused Review type radio moves focus without selecting**
- Where: /pipeline/[id] (post-launch review) at 1440, light theme
- Evidence: Dialog opens with focus on 'Initial' (unchecked). ArrowRight moves focus to 'Final' but both stay aria-checked=false; the next arrow does select. A keyboard user who arrows once and submits gets 'Choose a review type'.
- Repro: 1. /pipeline/proj-uv-stabilizer, Edit, Reopen, Save. 2. Complete Post-Launch Review. 3. ArrowRight: Final focused, unchecked.
- Rule: WCAG 4.1.2 / APG radio group (arrow selects)
- Status: fixed in #64

**B-32 · low · A long project name spills out of the top bar breadcrumb**
- Where: /pipeline/[id] at 1440
- Evidence: A 290-character name wraps to three lines in the breadcrumb and runs out of the 56px header (first line cut at the top); the name has no maximum length.
- Repro: 1. Add Project with a very long name. 2. Open it.
- Rule: Concrete harm: clipped, overlapping header text
- Status: fixed in #65

**B-33 · low · Pipeline header: the Ps column's sort icon is squeezed to 9px wide**
- Where: /pipeline
- Evidence: In 'PS (PRISM ESTIMATE)' (the only wrapping header) the ArrowUpDown svg measures 8.77×14 while the others are 14×14.
- Repro: 1. /pipeline at 1440. 2. Compare the sort icons.
- Rule: Polish: inconsistent icon
- Status: fixed in #64

**B-34 · low · The technology-development variant is labelled 'Td'**
- Where: /pipeline (Add Project), /pipeline/[id] (edit)
- Evidence: Process Variant options read 'Full, Lite, Xpress, Td'.
- Repro: 1. /pipeline, Add Project, open Process Variant.
- Rule: Concrete harm: unclear label (GLOSSARY calls it technology development)
- Status: fixed in #64
