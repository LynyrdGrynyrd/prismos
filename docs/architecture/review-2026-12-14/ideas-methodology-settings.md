# Ideas, methodology, settings, data and public pages

> Dated audit (history, not instructions). Reviewer C of the 2026-12-14 UI/UX/AX walk, against a frozen production build of main at aae14ee in localStorage mode. Findings were fixed as the walk went; each one says where. Screenshots stayed in the review session and are not in the repo.

36 findings: 0 critical, 2 high, 20 medium, 14 low; 36 fixed, 0 open or partly fixed.

## Findings

**C-01 · high · Fuzzy Pay-Off inputs drop '-' and '.' while typing, so the calculator silently computes with the wrong NPVs**
- Where: /methodology/fuzzy-payoff
- Evidence: Selecting the Pessimistic NPV field and typing "-3500000" leaves "3,500,000" (the minus is lost); typing "12000000.75" in Optimistic leaves "1,200,000,075" (the dot is dropped and the digits kept). The result then reads "The Whole Pay-Off Range Is Above $0", ROV $203.92M, Case All-Positive, with no warning. Clearing a field shows "0" at once, and typing letters gives 0. inputMode="numeric" also hides the minus key on phone keypads. Cause: every keystroke goes through parseInput = parseFloat(v.replace(/[^-\d.]/g,'')) || 0 and is immediately re-rendered by toLocaleString, so a lone '-', '0-' or a trailing '.' parses to 0 or is stripped.
- Repro: 1. Open /methodology/fuzzy-payoff (any viewport). 2. Select the text in Pessimistic NPV ($) and type -3500000. 3. The field shows 3,500,000 and the chart says the whole range is above $0. 4. Select Optimistic NPV and type 12000000.75; it shows 1,200,000,075.
- Rule: Concrete harm: a wrong ROV and success factor are shown as valid results (AGENTS.md 'Numbers that must be right'). The pessimistic NPV is usually negative, so the main input of this calculator cannot be typed as normal.
- Status: fixed in #60

**C-02 · high · 'Reset this data' wipes the stored data in one click, with no confirmation or undo**
- Where: storage error banner (any app page, e.g. /ideas)
- Evidence: With prismos-prism-projects set to broken JSON, the banner reads "Saved projects could not be read, so changes to them are not saved." with "Download raw data" and "Reset this data" side by side. One press of Reset writes "[]" to prismos-prism-projects, toasts "Saved projects reset" and removes the banner. The raw value, which a user could have repaired (for example a single bad character), is gone unless it was downloaded first. Every other replace-all action (Clear All Data, Load demo, Import JSON or CSV, Start Fresh) asks first through ReplaceAllDialog, which lists what will be removed. Focus also drops to <body> after the reset because the banner unmounts.
- Repro: 1. Open /ideas. 2. In DevTools run localStorage.setItem('prismos-prism-projects','[{"id": broken') and reload. 3. Press 'Reset this data' on the projects banner. 4. localStorage now holds '[]'; the original text cannot be recovered.
- Rule: Data loss: an irreversible destructive action with no confirmation, inconsistent with the app's other destructive actions.
- Status: fixed in #60

**C-03 · medium · React hydration error #418 on every load of the Fuzzy Pay-Off page**
- Where: /methodology/fuzzy-payoff
- Evidence: pageerror on every load in all 5 viewport/theme runs: "Minified React error #418 ... args[]=text". The server HTML renders the compact amounts as "-$2.00M", "$5.00M", "$15.00M", "$5.50M", while Chromium renders "-$2M", "$5M", "$15M", "$5.5M" (chart labels, ROV and Possibilistic Mean). formatCurrencyCompact uses Intl.NumberFormat with notation 'compact' and only maximumFractionDigits: 2, so the minimum digits come from each engine's ICU data (Node 22 / ICU 78 gives $5.00M). React throws away the server HTML and re-renders on the client, and the same row shows mixed precision ($5.34M next to $5.5M).
- Repro: 1. Open /methodology/fuzzy-payoff with the console open. 2. Minified React error #418 is logged on load. 3. Compare curl http://localhost:3015/methodology/fuzzy-payoff ("$5.00M") with the rendered page ("$5M").
- Rule: AGENTS.md: 'A console error is a failure.'
- Status: fixed in #60

**C-04 · medium · Focus falls to <body> after every Ideas dialog closes, and the Decline panel does not take focus**
- Where: /ideas
- Evidence: Keyboard-only: after Submit an Idea closes (Escape, Cancel or a successful submit), after Review Idea closes (Escape, Save Draft, Confirm Decline, Promote to Project) and after Reopen, document.activeElement is BODY, so the next Tab starts from the skip link. Pressing Decline unmounts the Decline button and focus lands on the dialog container, not on the 'Reason for declining' field further down. A successful submit shows no toast either, so nothing confirms the new idea. Cause: both dialogs are controlled with open state and have no DialogTrigger or onCloseAutoFocus, and after a status change the opener button itself is replaced (Start Review becomes Continue Review).
- Repro: 1. /ideas, Tab to 'Submit Idea', press Enter. 2. Press Escape. 3. Press Tab: focus goes to 'Skip to main content'. 4. Same after Start Review > Escape, Save Draft, Promote to Project, and after Reopen on a declined card.
- Rule: WCAG 2.4.3 Focus Order; brief: focus must never be lost to <body> after a dialog closes.
- Status: fixed in #63

**C-05 · medium · Focus falls to <body> after the Replace-all dialog closes (Load demo, Import JSON/CSV, Clear All)**
- Where: /settings (Data Management)
- Evidence: The AlertDialog opens with focus on Cancel and traps Tab correctly, but after Escape, Cancel or confirming ("Replace all data", "Yes, clear everything") document.activeElement is BODY in every case. The dialog is controlled by a request object and has no trigger, so Radix has nothing to return focus to.
- Repro: 1. /settings > Data Management. 2. Tab to 'Load Cooper Case Studies', press Enter. 3. Press Escape: focus is on <body>. 4. Repeat with Clear All Data > Yes, clear everything, and with Import JSON > Replace all data.
- Rule: WCAG 2.4.3 Focus Order; brief: focus must never be lost to <body> after a dialog closes.
- Status: fixed in #63

**C-06 · medium · Form errors are not tied to their fields, and Review/Decline errors appear only as transient toasts**
- Where: /ideas (Submit Idea and Review Idea dialogs)
- Evidence: Submit Idea with empty fields shows 'Title is required.' etc. under each field, but the inputs get no aria-invalid, no aria-describedby and no required/aria-required (the '*' is plain text), focus stays on the Submit button, and there is no live region, so a screen reader user hears nothing. In Review Idea, clearing the title and pressing Promote or Save Draft only toasts 'Title cannot be empty'; Confirm Decline with an empty reason only toasts 'Decline reason is required'. No inline message, no aria-invalid, no focus move.
- Repro: 1. /ideas > Submit Idea > Submit Idea with empty fields: inspect #idea-title (no aria-invalid / aria-describedby), focus stays on the button. 2. Start Review on any idea, clear Title, press Promote to Project: only a toast appears. 3. Decline > Confirm Decline with no reason: only a toast appears.
- Rule: WCAG 3.3.1 Error Identification and 1.3.1 Info and Relationships.
- Status: fixed in #63

**C-07 · medium · Status filter chips claim tab semantics without tab behaviour**
- Where: /ideas
- Evidence: The chips are role="tab" in a role="tablist", but there is no tabpanel and no aria-controls, every chip is its own Tab stop, and ArrowRight does nothing (focus stays on 'All 3', selection unchanged). A screen reader announces 'tab 1 of 5' and the user expects arrow keys.
- Repro: 1. /ideas, Tab to the 'All' chip. 2. Press ArrowRight: nothing moves. 3. Inspect: no [role=tabpanel] on the page.
- Rule: WCAG 4.1.2 Name, Role, Value (ARIA tabs pattern not implemented).
- Status: fixed in #63

**C-08 · medium · A long word in an idea title or tag overflows the card and adds horizontal page scroll**
- Where: /ideas
- Evidence: An idea titled 'Ultra-Long Idea Title PolyamidePolyamide...' (one long word) pushes the h2 and the status badge past the card; at 1440 the page becomes 1880 px wide (horizontal scrollbar). A long tag ('averyveryverylongtag...') also runs out of the card. The same title is clipped inside the Review dialog's title input, which is fine.
- Repro: 1. /ideas > Submit Idea, title 'Test ' + 'Polyamide' repeated 12 times, any description and name, Submit. 2. The new card's title and badge run off to the right; document.documentElement.scrollWidth = 1880 at a 1440 viewport.
- Rule: WCAG 1.4.10 Reflow; brief: no horizontal scroll.
- Status: fixed in #63

**C-09 · medium · The required decline reason, reviewer notes and reviewer are never shown again, and Decline drops the reviewer's edits**
- Where: /ideas
- Evidence: Confirm Decline requires a reason and stores it (declineReason: 'Not a fit'), but the declined card shows only the 'Declined' badge and 'Reopen'; no screen in the app renders declineReason, reviewNotes or reviewedBy for a declined or promoted idea (grep finds them only in the dialog). After Reopen the old reason stays in storage but the Decline panel starts empty. Edits made in the Review dialog before declining (title, description, tags, notes) are discarded: handleDeclineConfirm writes only status, reason, reviewer and date (the title change in the test was lost).
- Repro: 1. /ideas > Start Review on an idea, change the Title, press Decline, type a reason, Confirm Decline. 2. The card shows the old title and no reason anywhere. 3. Reopen > Start Review: the reason is not shown.
- Rule: Concrete harm: the decision record the form demands cannot be read back; reviewer edits are silently lost.
- Status: fixed in #63

**C-10 · medium · A decimal idea score is invisible in the Review dialog's 0-10 integer buttons**
- Where: /ideas (Review Idea dialog)
- Evidence: Submit Idea accepts 'Initial Score 0-10' with step 0.1 (the demo ideas carry 7.2 and 6.9; the card shows 'Score: 7.5/10'). Opening Review on such an idea shows the 0-10 integer buttons with none pressed, and because the score is not undefined the 'Score recommended before promoting' hint is also hidden, so the reviewer sees no score at all; the hidden 7.5 is saved unless a button is pressed. The group is also a separate implementation with 11 Tab stops instead of the shared ScoreButtonGroup (one Tab stop, arrows, supports min 0).
- Repro: 1. /ideas > Submit Idea with Initial Score 7.5, submit. 2. Start Review on it: no score button is pressed and no hint is shown. 3. Save Draft: the stored score is still 7.5.
- Rule: Concrete harm: the dialog misrepresents the stored score; AGENTS.md 'Reuse what exists'.
- Status: fixed in #63

**C-11 · medium · 'Score recommended before promoting' is 3.78:1 in dark**
- Where: /ideas (Review Idea dialog), dark theme
- Evidence: axe color-contrast on p.text-amber-700 'Score recommended before promoting': foreground #bb4d00 on #0c1017, 3.78:1, 12 px text (needs 4.5:1). Seen at 375 and 1440 in dark on an unscored idea (Fluorine-Free Processing Aid).
- Repro: 1. Dark theme, /ideas. 2. Start Review on 'Fluorine-Free Processing Aid'. 3. Run axe on the dialog: color-contrast on the footer hint.
- Rule: WCAG 1.4.3 Contrast (Minimum).
- Status: fixed in #63

**C-12 · medium · PI calculator rating text fails contrast (Fair, Good, Best-in-class in light; Poor in dark)**
- Where: /methodology/productivity-index
- Evidence: axe color-contrast on the 'Rating' label: 'Fair' text-amber-600 3.19:1, 'Good' and 'Best-in-class' text-green-600 3.21:1 on white (14 px semibold, needs 4.5:1); in dark, 'Poor' text-red-600 4.22:1. The colours have no dark variants (getColor) and the Rating Scale legend dots use the same classes.
- Repro: 1. /methodology/productivity-index (light). 2. ECV 400000, Resources Remaining 500000: 'Fair' at 3.19:1. 3. Dark theme, ECV 100000: 'Poor' at 4.22:1.
- Rule: WCAG 1.4.3 Contrast (Minimum).
- Status: fixed in #63

**C-13 · medium · Calculators accept impossible inputs and show a confident result**
- Where: /methodology/ecv-gate-specific, /methodology/ecv-standard, /methodology/productivity-index, /methodology/npvi
- Evidence: No input is validated beyond the HTML min/max attributes: ECV Gate-Specific with Pc 1.5 and Pd -2 shows 'Derived Probabilities Pt = -1.6000, Ps = -2.4000' and ECV -$17.6M; ECV Standard with Pts 5 shows $23.9M; negative costs and PV are accepted; PI with Resources Remaining -500000 shows '-2.0x Poor'; NPVI with new-product revenue of $5M on $1M total sales shows 500.0% 'Best-in-class', and -$50M sales shows -2.0%. No message says an input is out of range.
- Repro: 1. /methodology/ecv-gate-specific, Gate 3. 2. Pc 1.5, Pd -2. 3. The calculator shows negative probabilities and ECV -$17.6M with no warning.
- Rule: AGENTS.md 'Numbers that must be right'; WCAG 3.3.1 Error Identification (out-of-range values are not identified).
- Status: fixed in #63

**C-14 · medium · Selected toggle buttons (Gate 2-5, lookback years, Light/Dark) do not expose their state**
- Where: /methodology/ecv-gate-specific, /methodology/npvi, /settings (Display)
- Evidence: The ARIA tree shows button "Gate 3" with no pressed state while it is selected; the same for '3 years / 5 years / 10 years' and the Display tab's 'Light' / 'Dark'. aria-pressed is null on all of them; the choice is shown only by the button variant. The 'Gate' and 'Lookback Period' labels are <label> elements with no control (no htmlFor, no role=group/aria-labelledby).
- Repro: 1. /methodology/ecv-gate-specific. 2. Inspect the Gate 3 button: no aria-pressed. 3. Same on /methodology/npvi (5 years) and /settings > Display (Light).
- Rule: WCAG 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships.
- Status: fixed in #63

**C-15 · medium · Copy buttons give no feedback, claim success on failure, and copy 'N/A' / 'undefinedx'**
- Where: /methodology/ecv-standard, /methodology/ecv-gate-specific, /methodology/npvi, /methodology/productivity-index, /methodology/fuzzy-payoff
- Evidence: ECV Standard, ECV Gate-Specific and NPVI 'Copy Values' show nothing after a click (no toast, no label change). With the clipboard refused, PI still switches to 'Copied', and ECV Standard, NPVI, Fuzzy and PI throw an unhandled rejection (pageerror 'Write permission denied.'). PI with Resources Remaining 0 copies 'PI: undefinedx'; the others copy 'N/A' for an empty result. Only the PRISM calculator uses the shared copyToClipboard with a toast ('Scores copied.').
- Repro: 1. /methodology/ecv-standard > Copy Values: no feedback. 2. /methodology/productivity-index, Resources Remaining 0 > Copy Values: clipboard holds 'PI: undefinedx'. 3. With clipboard permission denied, PI shows 'Copied' and the console logs an uncaught rejection.
- Rule: Concrete harm: the user cannot tell whether a copy worked, and the copied text can be wrong; AGENTS.md 'Empty values ... NO_VALUE ("—")', 'Reuse what exists'.
- Status: fixed in #63

**C-16 · medium · Settings section titles are not headings; the page's only heading is the h1**
- Where: /settings (all tabs); also /methodology/<id>, /methodology, /
- Evidence: Across all five Settings tabs the heading outline is just H1 'Settings': 'Financial Defaults', 'Portfolio Benchmarks', 'Ps Conversion Model', 'Export', 'Import', 'Demo Data', 'Danger Zone', 'Theme', 'About PrismOS' and 'Per-criterion suggestions' are CardTitle <div>s styled 24 px sans. The same CardTitle div carries 'Formula / Key Relationships' on every framework page and the four feature titles on the landing page. Screen reader users cannot jump between sections. The previous review (D6) flagged the 24 px sans titles in Settings; they are still there.
- Repro: 1. /settings, open each tab. 2. List h1-h6: only 'Settings'.
- Rule: WCAG 1.3.1 Info and Relationships and 2.4.6 Headings and Labels; AGENTS.md: 'One heading rhythm. A page's h1 is PageHeader and a section title is SectionHeader'.
- Status: fixed in #65

**C-17 · medium · Save toasts 'Settings saved' even when the save failed**
- Where: /settings (Portfolio)
- Evidence: With prismos-prism-portfolio unreadable (banner shown), changing the discount rate to 9 and pressing Save shows two toasts at once: 'Save failed — your changes may not persist.' and 'Settings saved'. After reload the rate is back to 5.0. The success toast is unconditional (PortfolioSettingsTab save()).
- Repro: 1. /settings, run localStorage.setItem('prismos-prism-portfolio','nope'), reload. 2. Set Discount rate to 9, Save. 3. Both toasts appear; reload shows 5.0.
- Rule: Concrete harm: a false success message for a change that was not stored.
- Status: fixed in #65

**C-18 · low · Portfolio settings validation is toast-only, truncates decimals silently, and tab switches drop unsaved edits**
- Where: /settings (Portfolio)
- Evidence: Discount 150, lookback 0, revenue -5 or capacity 0 each give one toast (e.g. 'Pipeline capacity must be at least 1'); the field gets no aria-invalid or inline message and focus stays on Save. Gridlock threshold '2.7' saves as 2 with 'Settings saved' while the field still shows 2.7. Typing 33 in Gridlock threshold, switching to About and back shows the saved 12 again: the edit is dropped without a prompt.
- Repro: 1. /settings > Portfolio, Gridlock threshold 2.7, Save: toast 'Settings saved', stored value 2. 2. Capacity 0, Save: toast only, field not marked. 3. Type 33, click About, click Portfolio: 33 is gone.
- Rule: WCAG 3.3.1 Error Identification (toast only, transient); concrete harm: silent truncation and lost edits.
- Status: fixed in #65

**C-19 · medium · CSV import: bad values pass the preview then fail with a bare 'Import failed.', and gates are not checked against stages (the shipped template does it)**
- Where: /settings (Data Management > Import CSV)
- Evidence: (a) A CSV in the template layout with prob_technical_success 7, prob_commercial_success -2, prob_market_validation 80 opens the confirm dialog ('Replace all data with badvalues.csv? ... Projects Added 1'); confirming toasts only 'Import failed.' (console: ZodError). The user is not told which row or column is wrong. (b) gate_number is taken as written, whatever the stage. The template from 'Download Template' (public/prismos-import-template.csv) imports 'Example Project Beta' with stage business-case and gateNumber 3; in the full process business-case is opened by Gate 2, so ECV uses the Gate 3 formula for a project still in Business Case.
- Repro: 1. /settings > Data Management > Download Template, then Import CSV with that file > Replace all data: Beta is stage business-case, gate 3. 2. Edit a row's probabilities to 7 and -2, Import CSV: the confirm dialog opens; confirm: 'Import failed.' only.
- Rule: AGENTS.md Key fields: 'gateNumber: Last gate passed, the one that opened the current stage ... picks the ECV formula'; WCAG 3.3.1 Error Identification.
- Status: fixed in #63

**C-20 · medium · On the landing page the focused skip link is hidden behind the sticky header**
- Where: /
- Evidence: The first Tab focuses 'Skip to main content' (fixed, top-2 left-2, z-50), but the landing header is sticky top-0 z-50 with backdrop-blur and comes later in the DOM, so it paints over the link. In light only a blurred smudge shows behind 'PrismOS'; in dark nothing is visible. On /case-study and app pages the skip link shows correctly.
- Repro: 1. Open / and press Tab once. 2. document.activeElement is the skip link, but the top-left corner shows only the header.
- Rule: WCAG 2.4.7 Focus Visible.
- Status: fixed in #63

**C-21 · medium · A long reference URL widens the page to 424 px on phones**
- Where: /methodology/design-thinking at 375
- Evidence: The second reference link 'https://ssir.org/articles/entry/design_thinking_for_social_innovation' does not wrap, so document.documentElement.scrollWidth is 424 at 375 and at 320; the page scrolls sideways and the screenshot is 424 px wide. Other framework pages pass.
- Repro: 1. Open /methodology/design-thinking at 375 px. 2. Scroll right: the page is 424 px wide; the culprit is the References link.
- Rule: WCAG 1.4.10 Reflow.
- Status: fixed in #63

**C-22 · medium · Horizontally scrolling tables cannot be reached by keyboard**
- Where: /methodology/strategic-buckets, /methodology/innovation-ambition-matrix, /settings (PRISM Recalibration) at 375
- Evidence: axe scrollable-region-focusable on '.pt-0 > .overflow-x-auto' (framework variables table) at 375 on strategic-buckets and innovation-ambition-matrix, and on the Recalibration table's '.overflow-x-auto' (CardContent) at 375 when suggestions exist. The tables are wider than the screen, but the scroll container has no tabindex and holds no focusable content, so a keyboard user cannot scroll to the hidden columns.
- Repro: 1. /methodology/strategic-buckets at 375. 2. Run axe: scrollable-region-focusable on the variables table wrapper.
- Rule: WCAG 2.1.1 Keyboard.
- Status: fixed in #64

**C-23 · medium · ECV Standard defines Pts three different ways**
- Where: /methodology/ecv-standard
- Evidence: The variable table says 'Pts — Probability of technical success', the calculator label says 'Pts — Probability of Success (0–1)', the copied text says 'Pts (probability)', and the model behind it (calculateEcvStandard) documents pts as 'Overall probability of success (Ps)'. A reader who follows the table enters technical success only, which overstates ECV (PV is multiplied by a larger probability and no commercial risk is applied). ECV Two-Factor's table also calls Pts 'Probability of technical success'.
- Repro: 1. Open /methodology/ecv-standard. 2. Compare the 'Pts' row of the variable table with the calculator's 'Pts' label.
- Rule: AGENTS.md 'Pc is not Ps ... Putting PRISM's Ps where Pc belongs doubles the error in ECV' (the same class of mix-up).
- Status: fixed in #63

**C-24 · low · The top-level 404 page has no landmarks and a dead skip link**
- Where: /no-such-page (any unknown top-level URL)
- Evidence: axe: landmark-one-main, region (x2) and skip-link: the page has no <main>, and 'Skip to main content' points to #main-content, which does not exist, so Enter on it does nothing. The page has no brand or navigation, only 'Return to dashboard'. A 404 inside the app (/methodology/nope) renders in the app shell with sidebar and breadcrumb, so there are two different not-found views. The console error is the expected 404 resource.
- Repro: 1. Open /no-such-page. 2. Press Tab, Enter: nothing happens. 3. Run axe: landmark-one-main, region, skip-link.
- Rule: WCAG 2.4.1 Bypass Blocks (broken skip link) and axe best-practice landmark rules.
- Status: fixed in #63

**C-25 · low · 'Why It Matters' paragraphs run together because the prose classes do nothing**
- Where: /methodology/<id>
- Evidence: FrameworkDetail renders the theory paragraphs in a div with 'prose prose-slate dark:prose-invert', but no typography plugin is loaded (no @plugin in app/globals.css), so the <p> elements have no margins; on /methodology/prism the three paragraphs read as one block.
- Repro: 1. Open /methodology/prism. 2. The paragraphs under Why It Matters have no space between them.
- Rule: Readability of the main body text.
- Status: fixed in #63

**C-26 · low · Idea status badges and tag chips stay light in dark; the review buttons lose their outline**
- Where: /ideas, dark theme
- Evidence: In dark the 'Under Review' (bg-amber-100), 'Promoted' (bg-green-100) and 'Declined' (bg-red-100) badges and all tag chips (bg-slate-100 text-slate-700) are bright light pills on the dark cards; 'Continue Review' / 'Start Review' use border-navy-800, which is nearly invisible on the dark card, while 'Reopen' shows a normal outline. Contrast inside the pills passes.
- Repro: 1. Dark theme, /ideas with ideas in several statuses.
- Rule: Visual consistency in dark (same pattern as the previous review's D12, on a new surface).
- Status: fixed in #63

**C-27 · low · Helper text and taglines on calculators and the landing page**
- Where: /methodology/productivity-index, /methodology/ecv-gate-specific, /
- Evidence: The PI calculator is a card inside the calculator card with its own h3 'Productivity Index Calculator' and the sentence 'PI ranks projects by expected value per dollar of remaining investment.' (repeating the page description); the other five calculators have neither. The ECV Gate-Specific calculator adds 'Gate 1: Too early for ECV — use PRISM scorecard only' under the gate buttons. The landing hero has the tagline 'No signup. No credit card. Just innovation math.'
- Repro: 1. Open /methodology/productivity-index and compare the calculator with /methodology/npvi.
- Rule: AGENTS.md: 'No taglines, helper text or secondary labels. If a screen needs them to make sense, fix the layout.'
- Status: fixed in #63

**C-28 · low · Landing copy says '5 formula variants', and the feature cards lift on hover though they are not links**
- Where: /
- Evidence: The ECV Calculator feature reads 'Gate-specific Expected Commercial Value with 5 formula variants', but gates 2-5 have four formulas and Gate 1 has none (AGENTS.md ECV table). The four feature cards take hover:shadow-lg and hover:-translate-y-0.5, which reads as clickable, but they are plain divs.
- Repro: 1. Open / and read the ECV Calculator card. 2. Hover a feature card: it lifts; clicking does nothing.
- Rule: Accuracy of product claims; affordance (a hover lift signals a link).
- Status: fixed in #63

**C-29 · low · Export file names use the UTC date**
- Where: /settings (Data Management)
- Evidence: Both exports name the file with new Date().toISOString().slice(0,10). In Los Angeles at 8:30 pm on Dec 14 the files are 'prismos-export-2026-12-15.json' and 'prismos-projects-2026-12-15.csv'.
- Repro: 1. Set the browser time zone to America/Los_Angeles, time 20:30 local. 2. /settings > Data Management > Export JSON: the file is dated tomorrow.
- Rule: AGENTS.md Dates: 'take today from todayIso (shared/lib/format-utils.ts)'.
- Status: fixed in #63

**C-30 · low · 'Try the calculator' links to the calculator directly above it**
- Where: /methodology/fuzzy-payoff
- Evidence: The full-width CTA at the bottom of the Fuzzy Pay-Off page goes to /methodology/fuzzy-payoff#calculator, the same page; the calculator is the section just above. Every other framework's CTA goes to an app page.
- Repro: 1. Open /methodology/fuzzy-payoff, scroll to the bottom, press 'Try the calculator'.
- Rule: Confusing navigation (a self-link presented as the next step).
- Status: fixed in #63

**C-31 · low · Framework pages print their screen-only controls**
- Where: /methodology/<id> at 1440
- Evidence: Printed (emulated print, Letter) from dark: the page prints light (pass), but 'Back to Methodology Hub', the 'Copy Values' button and the full-width navy 'Try the calculator' / 'Score a project' bar are printed.
- Repro: 1. Open /methodology/fuzzy-payoff, print preview.
- Rule: AGENTS.md: 'screen-only controls take print:hidden'.
- Status: fixed in #63

**C-32 · low · Calculator money inputs show raw numbers and results are not announced**
- Where: /methodology/<calculator pages>
- Evidence: ECV Standard, ECV Gate-Specific, PI and NPVI take money as type=number with values like '8000000' and '50000000', while project forms use MoneyInput ('1,400,000'). None of the six calculators has a live region, so changing an input updates ECV / PI / NPVI / ROV silently for screen reader users.
- Repro: 1. Open /methodology/ecv-gate-specific: S shows 8000000. 2. With a screen reader, change S: the new ECV is not announced.
- Rule: Previous review D8 (money inputs show raw numbers) on a new surface; WCAG 4.1.3 Status Messages (advisory).
- Status: fixed in #63

**C-33 · low · Recalibration table starts at the card edge and uses 10 px badges**
- Where: /settings (PRISM Recalibration)
- Evidence: With suggestions present (imported test data with 11 reviewed projects), the table sits in CardContent p-0 with only right padding on cells, so 'Criterion' and the criterion names touch the card border while the card title is indented 24 px; the 'Med' confidence badges are text-[10px]. At 375 the table scrolls sideways with no visual cue (see the keyboard finding).
- Repro: 1. Import a JSON with 10+ post-launch reviewed projects, open /settings > PRISM Recalibration.
- Rule: Alignment and legibility polish.
- Status: fixed in #64

**C-34 · low · Storage banner: identical button names, a misleading empty state, and optimistic adds that are not saved**
- Where: storage error banner (any app page)
- Evidence: With projects and ideas both unreadable, the page has two 'Download raw data' and two 'Reset this data' buttons with the same accessible names. The Ideas page under the banner says 'No ideas yet. Submit the first one!' although ideas exist but cannot be read. Submitting an idea in that state adds it to the list, toasts 'Save failed — your changes may not persist.', and the idea disappears on reload or after Reset.
- Repro: 1. Break prismos-prism-projects and prismos-prism-ideas, reload /ideas. 2. Note the duplicate button names and the empty-state text. 3. Submit an idea: it is listed, the toast says save failed.
- Rule: WCAG 2.4.6 Headings and Labels (ambiguous names); concrete harm: the list shows an idea that was not stored.
- Status: fixed in #63

**C-35 · low · The Clear All confirm button is not styled as destructive**
- Where: /settings (Data Management)
- Evidence: 'Clear All Data' is the red destructive button, but the dialog's confirm 'Yes, clear everything' uses the primary style (navy in light, light blue in dark), the same as 'Replace all data'. The irreversible choice looks like the safe default.
- Repro: 1. /settings > Data Management > Clear All Data.
- Rule: Concrete harm: an irreversible action is not visually marked as such at the point of confirmation.
- Status: fixed in #63

**C-36 · low · A hand-typed Ps disclaimer sits next to PS_DISCLAIMER**
- Where: /methodology/prism
- Evidence: The PRISM formula notes say 'Ps is an approximation — the exact algorithm is undisclosed.' while the calculator below shows PS_DISCLAIMER ('Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.'). Two wordings of the same disclaimer on one page.
- Repro: 1. Open /methodology/prism and read the formula notes and the calculator header.
- Rule: AGENTS.md: 'Render it as PS_DISCLAIMER ... a test fails on a hand-typed copy in a component' (this copy lives in the data file, so the test misses it).
- Status: fixed in #63
