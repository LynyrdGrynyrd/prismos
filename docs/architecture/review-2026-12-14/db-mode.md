# DB mode: sign-in, roles, invites, two-factor and saving

> Dated audit (history, not instructions). Reviewer D of the 2026-12-14 UI/UX/AX walk, against a frozen production build of main at aae14ee with auth on and a seeded database. Findings were fixed as the walk went; each one says where. Screenshots stayed in the review session and are not in the repo.

28 findings: 1 critical, 7 high, 13 medium, 7 low; 28 fixed, 0 open or partly fixed.

## Findings

**D-01 · critical · Evaluators cannot save a PRISM score, and every visit to the PRISM page of an unscored project shows "Save failed"**
- Where: /pipeline/[id]/prism
- Evidence: Signed in as an Evaluator (role from a Team invite). Opening /pipeline/<id>/prism sends PATCH /api/dal/projects/<id> by itself and gets 403, and the page toasts "Save failed — your changes may not persist." with no user action. This happened on all 5 viewport/theme loads in sweep-evaluator.json. Clicking "Score 7 of 10" sends another PATCH, which also gets 403 (p7b-evaluator.json). After a reload the score is gone (aria-pressed=false). The role table gives evaluators 'run:prism' (platform/auth/permissions.ts:28), but PRISM scores live on the project record, and PATCH /api/dal/projects/[id] requires 'edit:projects' (app/api/dal/projects/[id]/route.ts:19). The automatic write comes from use-prism-scoring-session.ts:32-51, which creates an empty 'Initial Evaluation' and saves the project. p8.json shows that when a director opens the page, the same effect silently bumps updatedAt.
- Repro: 1. As the director, invite an Evaluator (Settings > Team) and sign up through the link. 2. As the director, create a project and do not open its PRISM tab. 3. As the evaluator, open /pipeline/<id>/prism: the toast "Save failed" appears. 4. Click any score button: a second "Save failed". 5. Reload: no score is kept.
- Rule: Concrete harm: the role that exists to score PRISM cannot score PRISM (a task impossible for some users). AGENTS.md 'Derived values are never edited by hand' / one way to save: a view should not write.
- Status: fixed in #61 and #64 (server in #61 (a PRISM-only change from run:prism), client in #64 (no write on a visit))

**D-02 · high · Read-only roles see every edit control, and refused writes report success and stay on screen until a reload**
- Where: /pipeline, /pipeline/[id], /settings, /dashboard
- Evidence: The Evaluator sees Add Project, Edit, Delete Project, Add customer, New Review, Request gate review, the Settings Save button, and on the dashboard the Start Fresh and Import buttons. No control is hidden or disabled; only the Team tab is hidden. When the server refuses the write: Add Project → POST 403, but the toasts say "Project added" and then "Save failed — your changes may not persist.", and the app navigates to the phantom project's page, which is gone after a reload. Edit → Save → PATCH 403 with the toasts "Project updated" and "Save failed", and "Packaging · Energy" stays on screen until a reload. Delete Project → DELETE 403 with "Project deleted" and "Save failed": the pipeline shows "No projects yet" until a reload brings the project back. Settings: discount rate → PUT /api/dal/portfolio 403 with "Settings saved" and "Save failed", and the field reverts after a reload (p7-evaluator.json, p7b-evaluator.json). No UI code reads the role: grep for hasPermission finds only app/api/dal/_helpers.ts.
- Repro: 1. Sign in as the Evaluator. 2. /pipeline → Add Project, fill the form, submit: "Project added" plus "Save failed", and the project page opens. 3. Reload /pipeline: the project is not there. 4. Open a project → Edit → toggle an end market → Save → reload: the change is gone. 5. Edit → Delete Project → type the name → Delete: the pipeline is empty until a reload.
- Rule: Concrete harm: viewers and evaluators are told their changes were saved when they were not, and lose that work. WCAG 3.3.4-style error prevention is not met for shared data.
- Status: fixed in #66

**D-03 · high · An evaluator's gate decision is half-saved: the review is stored but the project's status or stage change is refused**
- Where: /pipeline/[id] (New Review) at 1440, light theme
- Evidence: As the Evaluator I recorded Gate 1 'Hold' on proj-laser-mark. POST /api/dal/gate-reviews returned 201 and PATCH /api/dal/projects/proj-laser-mark returned 403. The toasts were "Gate 1: Hold. Project on hold." and "Save failed". The server now holds a review whose after.status is 'on-hold' while the project's status is 'active' (p16.json). After a reload the project page shows STATUS Active with a 'GATE 1 · Hold' review and an 'Undo decision' button. Reproduced twice, on D Review Low-Haze Film and on proj-laser-mark. The cause: recordGateDecision persists the review and the project separately (modules/gates/state/gate-review-slice.ts:93-140), and the two routes need different permissions ('run:prism' and 'edit:projects').
- Repro: 1. Sign in as the Evaluator. 2. Open /pipeline/proj-laser-mark → New Review → Hold → write a rationale of at least 20 characters → submit. 3. Reload: Status reads Active, and the review reads Hold.
- Rule: Concrete harm: the stage-gate history contradicts the project record, so the portfolio shows a decision that never took effect.
- Status: fixed in #61

**D-04 · high · A save the server rejects still shows "Project updated" and keeps the unsaved value on screen, and the value is lost on reload**
- Where: /pipeline/[id] at 1440, light theme
- Evidence: As the director, with the PATCH answered by 500 (simulated with page.route), Edit → add Healthcare → Save shows "Project updated" first and then "Save failed — your changes may not persist.". The page keeps showing "End markets Packaging · Healthcare", also after client-side navigation away and back. After a reload it reads "Packaging" (dbg-fail2 output, p5b-fail.json). The UI offers no retry and does not mark which change failed. The write is debounced and its failure only logs and toasts (modules/projects/state/prism-project-write.ts:23-26 and 129-136).
- Repro: 1. As the director, open any project. 2. In DevTools, block or return an error for PATCH /api/dal/projects/*. 3. Edit → toggle an end market → Save. 4. Both a success toast and a failure toast appear, and the value stays. 5. Remove the block and reload: the value is gone.
- Rule: Concrete harm: data loss with a success message. In DB mode every save is a network request that can fail.
- Status: fixed in #61

**D-05 · high · Two people (or tabs) editing one project: the second save silently overwrites the first**
- Where: /pipeline/[id] at 1440, light theme
- Evidence: I opened /pipeline/proj-long-glass-pp twice as the director. Copy A added Packaging and saved (PATCH 200). Copy B, still showing the old record, added Healthcare and saved (PATCH 200, toast "Project updated", no conflict warning). After a reload A shows "Healthcare · Transportation · Industrial", so A's Packaging is gone. Reproduced twice (p15.json); the test restored the record afterwards. PATCH sends the whole record and the server replaces the stored one (composition/data/dal-server.ts:153-155) without checking a version.
- Repro: 1. As the director, open the same project in two tabs. 2. In tab A: Edit → toggle Packaging → Save. 3. In tab B (not reloaded): Edit → toggle Healthcare → Save. 4. Reload tab A: Packaging is gone.
- Rule: Concrete harm: silent data loss in the multi-user mode that DB mode exists for.
- Status: fixed in #61

**D-06 · high · After Sign Out, the browser's Back button shows the previous user's whole portfolio**
- Where: any app page after Sign Out at 1440, light theme
- Evidence: Signed in as the Evaluator, I went Dashboard → Pipeline, chose User menu → Sign Out (which lands on /sign-in), then pressed Back. /pipeline renders the full project table: names, PRISM scores, Ps, ECV $8.1M and so on. Its 'Add Project' dialog opens, and a toast says "Failed to load saved data. Starting fresh." (store init 401). Only a later link click redirects to sign-in (p10b.json, p10-signin.json). Sign-out clears localStorage (UserMenu.tsx:27-32) but not the in-memory Zustand store, and the failed hydrate leaves the old store in place (composition/providers/StoreProvider.tsx:56-59).
- Repro: 1. Sign in, open /pipeline. 2. User menu → Sign Out. 3. On /sign-in, press the browser Back button. 4. The pipeline with every project is shown, signed out.
- Rule: Concrete harm: confidential portfolio data is visible on a shared computer after the user signed out, and the message says the opposite ('Starting fresh').
- Status: fixed in #62

**D-07 · high · DB mode tells users their data "stays in this browser" next to Start Fresh and Clear All, which wipe the team's shared database**
- Where: /dashboard, /settings (Data Management)
- Evidence: Dashboard strip: "Sample data: Specialty Materials. Your data stays in this browser. Export JSON to keep a copy.", followed by Start Fresh and Import (also shown to the Evaluator). Settings > Data Management > Danger Zone: "Permanently delete all portfolio data from this browser." above Clear All Data. In DB mode both go through POST /api/dal/replace-all, which replaces the data on the server for every member. Load Specialty Materials replaced the director's 1 project and 1 gate review on the server (p9-load-demo.json). The confirm dialog lists counts but does not say the data is shared.
- Repro: 1. Sign in as the director on 3016 with sample data loaded. 2. Read the dashboard strip. 3. Open Settings > Data Management and read the Danger Zone text.
- Rule: Concrete harm: a director can wipe everyone's portfolio believing it only affects their own browser. Copy must match the mode.
- Status: fixed in #63

**D-08 · high · Sign-in and sign-up validation errors are not tied to their fields**
- Where: /sign-in, /sign-up
- Evidence: After an empty submit, "Name is required", "Invalid email" and "Password must be at least 8 characters" render as plain <p class=text-destructive>. #name, #email and #password have no aria-invalid and no aria-describedby, and the messages have no role or live region (p1b-forms.json, light and dark). Focus moves to the first invalid field, but a screen reader announces only "Name, edit text". Server errors (wrong password, closed sign-up) appear only as a transient toast. Copy: an empty email reads "Invalid email", and sign-in enforces "Password must be at least 8 characters".
- Repro: 1. Open /sign-up. 2. Press Create Account with the fields empty. 3. Inspect #name: no aria-invalid, no aria-describedby.
- Rule: WCAG 1.3.1 Info and Relationships and 3.3.1 Error Identification (A), on the only way into DB mode.
- Status: fixed in #62

**D-09 · medium · When the session has ended, a save fails with a generic message and no way to sign back in, and the edit is lost**
- Where: /pipeline/[id] at 1440, light theme
- Evidence: With the session cookie gone (cleared in the context), Edit → toggle Energy → Save sends PATCH → 401. The toasts are "Project updated" and "Save failed — your changes may not persist." The page stays put with the unsaved value. The next link click goes to /sign-in?callbackUrl=%2Fpipeline, and the edit is gone (p5b-fail.json). apiFetch throws the same error for 401, 403 and 500 (composition/data/dal-api.ts:17-21).
- Repro: 1. As the director, open a project. 2. Clear the site cookies (or let the session expire). 3. Edit → change a field → Save. 4. Click any sidebar link: you are sent to sign in, and the change is gone.
- Rule: Concrete harm: work lost on session expiry (WCAG 2.2.5 Re-authenticating, AAA, is the reference practice).
- Status: fixed in #61

**D-10 · medium · Closing the two-factor and passkey dialogs drops keyboard focus to <body>**
- Where: /auth/mfa-setup
- Evidence: Opening either dialog with Enter on its button, then pressing Escape (or Cancel, Close or Done), leaves document.activeElement as <body> in all 5 viewport/theme combinations (p11a.json), and after Done on the backup-codes step (p11b.json). Both dialogs are controlled by useState with plain Buttons as openers, not DialogTrigger (app/(app)/auth/mfa-setup/mfa-setup-page-content.tsx:24-50).
- Repro: 1. /auth/mfa-setup. 2. Tab to 'Two-Factor Authentication' and press Enter. 3. Press Escape. 4. Press Tab: focus starts again from the skip link.
- Rule: WCAG 2.4.3 Focus Order (A); brief: focus never lost to <body> after a dialog closes.
- Status: fixed in #62

**D-11 · medium · Buttons that disable themselves during a request drop keyboard focus to <body>**
- Where: /sign-in, /sign-up, /settings (Team), /auth/mfa-setup
- Evidence: Focus is on <body> after: a failed Sign In or Create Account (p1c.json, p10-signin.json); Create invite and Revoke on the Team tab (dbg-team5 output: body at +30 ms and +1500 ms); Generate Secret with a wrong password and Verify & Enable with a wrong code, while the dialog is still open (p11b.json); Register new passkey (p13.json). The control gets disabled={busy} while its request runs, so the browser drops focus. In the open MFA dialog, focus leaves the dialog.
- Repro: 1. /sign-in, type a wrong password, press Enter on Sign In. 2. After the toast, press Tab: focus starts at 'Skip to main content'. Same on Settings > Team: Create invite with Enter, then Tab.
- Rule: WCAG 2.4.3 Focus Order (A) and 2.4.7 Focus Visible; a keyboard user must start again from the top after every failure.
- Status: fixed in #62

**D-12 · medium · Creating or revoking an invite gives no status message**
- Where: /settings (Team)
- Evidence: Create invite makes an 'Invite link' field appear and a table row added, with no toast and no live region. Revoke removes the row silently (only Copy toasts "Invite link copied"). After a revoke, the link field of that invite disappears with no explanation (p4-team.json afterRevoke). Together with D-11, a screen-reader user hears nothing and loses their place.
- Repro: 1. Settings > Team. 2. Create invite: no announcement. 3. Revoke the new row: no announcement.
- Rule: WCAG 4.1.3 Status Messages (AA).
- Status: fixed in #62

**D-13 · medium · The Security Settings page is wider than a phone (394 px at 375) and clips its dialogs and toasts**
- Where: /auth/mfa-setup at 375
- Evidence: scrollWidth 394 against innerWidth 375 at 375 px, in light and dark (sweep-owner-empty.json). The Passkeys button's secondary line "Passwordless sign-in with biometrics or hardware key" does not wrap (the Button is whitespace-nowrap) and runs past the button and the screen. The two-factor dialog and the toasts are positioned against the 394 px layout, so their right edges and the Close button are cut off (mfa-dialog-backup-codes-375-dark.png).
- Repro: 1. Sign in on a 375 px phone. 2. User menu → MFA Settings. 3. The page scrolls sideways, and the Passkeys text runs out of its button.
- Rule: WCAG 1.4.10 Reflow (AA).
- Status: fixed in #62

**D-14 · medium · The Security Settings page does not say whether two-factor is on, and two-factor cannot be turned off or its codes renewed**
- Where: /auth/mfa-setup
- Evidence: After two-factor was enabled, the page still reads "Two-Factor Authentication / Set up TOTP via authenticator app" (p11b.json pageAfter). Opening it again and entering the password gives the toast "TOTP is already enabled" on the 'Enable Two-Factor Authentication' step. The UI offers no Disable, no new backup codes and no remaining-code count. A user who lost their codes has no path. The passkey count shows only inside the passkey dialog.
- Repro: 1. Enable two-factor. 2. Reload /auth/mfa-setup: nothing shows it is on. 3. Open Two-Factor Authentication again → password → Generate Secret: "TOTP is already enabled".
- Rule: Concrete harm: account recovery and security state are invisible, and the only feedback is an error.
- Status: fixed in #69 (the Security page says whether two-factor is on; Turn Off and New Backup Codes, each with the password)

**D-15 · medium · The two-factor setup step is titled "Scan or Enter Secret" but shows no QR code, and Back silently replaces the secret**
- Where: /auth/mfa-setup (two-factor dialog)
- Evidence: The verify step shows only a 52-character base32 secret, to type into a phone app. No QR code is drawn, although the totpURI is in hand (MfaSetupDialog.tsx:129-139). Pressing Back and then Generate Secret again issues a new secret with no warning (p11b.json secretChangedAfterBack=true), so an authenticator set up from the first secret then fails with 'Invalid code'. The code input has no autocomplete=one-time-code and no inputMode=numeric (MfaSetupDialog.tsx:144-151), and Enter in the password field does nothing because the step is not a form.
- Repro: 1. /auth/mfa-setup → Two-Factor Authentication → password → Generate Secret. 2. There is no QR code. 3. Back → Generate Secret: the secret differs.
- Rule: Concrete harm: setting up two-factor on a phone means typing 52 characters by hand, and the step's title promises a scan it does not offer.
- Status: fixed in #62 and #69 (Enter submits and the secret survives Back in #62; a QR code in #69)

**D-16 · medium · Sign-up looks open after it has closed: the form shows, the sign-in page links to it, and only the final submit says "Sign-up is closed."**
- Where: /sign-up, /sign-in
- Evidence: Once the owner exists, /sign-up with no token still renders "Create an account" with the full form. /sign-in says "Don't have an account? Sign up". Filling in all three fields and submitting gives a 403 and the toast "Sign-up is closed." (p10-signin.json closedSignup). Before the owner existed, a non-owner email got the same toast after the whole form. A signed-in user can also open /sign-in and /sign-up and sees the forms again (proxy.ts:59 passes PUBLIC_AUTH_ROUTES through).
- Repro: 1. After the owner account exists, open /sign-in in a fresh browser and follow 'Sign up'. 2. Fill in Name, Email, Password → Create Account → "Sign-up is closed."
- Rule: Concrete harm: visitors fill in a form that cannot succeed. 'Fix the layout' rather than explain (AGENTS.md UI rules).
- Status: fixed in #62

**D-17 · medium · The user menu button's accessible name "User menu" does not contain its visible text, the user's name**
- Where: all app pages (sidebar)
- Evidence: The button shows "Dana Owner" (or "Eve Evaluator") but has aria-label="User menu" (platform/auth/ui/UserMenu.tsx:43), so a voice-control user saying "click Dana Owner" gets nothing. The menu itself works by keyboard: Enter opens it, focus goes to 'MFA Settings', ArrowDown reaches 'Sign Out', and Escape returns focus to the trigger (p3-usermenu.json).
- Repro: 1. Any app page in DB mode. 2. Inspect the sidebar footer button: visible text 'Dana Owner', name 'User menu'.
- Rule: WCAG 2.5.3 Label in Name (A).
- Status: fixed in #62

**D-18 · medium · The user's initial in the sidebar avatar is white on near-white (1.10:1) in light theme**
- Where: all app pages (sidebar), light theme
- Evidence: The avatar span is bg-muted rgb(241,245,249) with text inherited from the sidebar, rgb(255,255,255), a 1.10:1 ratio, at 1440 and 375 light (p3-usermenu.json). The 'D' cannot be seen; in the collapsed sidebar the user button is a blank white circle. Dark theme is fine (12.6:1).
- Repro: 1. Light theme, any app page in DB mode. 2. Look at the circle left of the user's name, or collapse the sidebar (Ctrl+B).
- Rule: WCAG 1.4.3 Contrast (Minimum) (AA); 1.4.11 for the control's only visible mark when the sidebar is collapsed.
- Status: fixed in #62

**D-19 · medium · The director cannot see who has joined, change a member's role or remove a member, and open invites cannot be told apart**
- Where: /settings (Team)
- Evidence: The Team tab has only 'Invite someone' and 'Open invites'. After Eve Evaluator signed up, her invite left the list, and the app shows no member list, role or remove action anywhere (p4-team.json, p6.json). Two invites of the same role created on the same day give identical rows and identical Revoke names ("Revoke the Viewer invite that expires Dec 21, 2026"). Once the role radio changes, the one-time 'Invite link' field does not say which role the link grants.
- Repro: 1. Invite an Evaluator and sign up through the link. 2. Settings > Team: the new member appears nowhere.
- Rule: Concrete harm: access cannot be withdrawn from a person who leaves, and a director invited by mistake cannot be demoted.
- Status: fixed in #62 and #69 (the invite link names its role in #62; members with role change and removal in #69)

**D-20 · medium · In DB mode, half of the Portfolio settings save only to this browser, under the same Save button and "Settings saved" toast**
- Where: /settings (Portfolio)
- Evidence: As the Evaluator, setting Gridlock threshold to 12 and pressing Save sent no request, toasted "Settings saved", and kept 12 after a reload (p7-evaluator.json). Annual portfolio revenue and Gridlock threshold are kept in localStorage 'prismos-portfolio-analytics' (modules/portfolio/state/prism-portfolio-slice.ts:5-6 and 207-223), while the discount rate goes to the team database (PUT /api/dal/portfolio). The director's revenue, and so the R&D intensity, is invisible to every other member, and each member can set different values.
- Repro: 1. As the director, set Annual portfolio revenue → Save. 2. Sign in as another member on another browser: the revenue reads 0 and R&D intensity reads —.
- Rule: Concrete harm: team members see different portfolio benchmarks with nothing telling them why.
- Status: fixed in #68 (revenue and the gridlock threshold are portfolio settings)

**D-21 · medium · The project brief's "Complete" status text is 3.49:1 (also in localStorage mode)**
- Where: /pipeline/[id], light theme
- Evidence: axe color-contrast ×5 on /pipeline/proj-hffr-pa6 at 375 and 1440 light: 10 px text-emerald-600 #009966 on #fafaf8 = 3.49:1 (sweep-owner-demo.json). The amber 'Required for Gate N' sibling uses text-amber-600 at the same size (modules/prism/ui/ProjectCanvas.tsx:298-313).
- Repro: 1. /pipeline/proj-hffr-pa6, light theme. 2. Run axe: color-contrast on '.text-[10px].not-italic.text-emerald-600'.
- Rule: WCAG 1.4.3 Contrast (Minimum) (AA).
- Status: fixed in #64

**D-22 · low · The "Or" divider sits on a mismatched patch, and at 375 px the auth card touches both screen edges**
- Where: /sign-in, /sign-up at 375
- Evidence: The 'OR' label uses bg-background (rgb 12,16,23 in dark) on the bg-card surface (rgb 21,26,35), which draws a visible box around the word in both themes (crops/or-divider-dark.png; SignInForm.tsx:121-127). At 375 px the card is w-full with no padding on <main>, so its border and rounded corners sit on x=0 and x=375 (crops/signin-375-edge.png; AuthPageShell.tsx:6).
- Repro: 1. /sign-in in dark at 1440: look at 'OR'. 2. /sign-in at 375: the card's borders touch the screen edges.
- Rule: Polish: visual consistency.
- Status: fixed in #62

**D-23 · low · Taglines and secondary labels on the Security Settings page and in its dialogs**
- Where: /auth/mfa-setup
- Evidence: Page: "Strengthen your account with two-factor authentication and passkeys.", plus secondary lines in the buttons: "Set up TOTP via authenticator app" and "Passwordless sign-in with biometrics or hardware key" (mfa-setup-page-content.tsx:20, 33, 46). Dialog descriptions: "Add an extra layer of security to your account using a TOTP authenticator app." (MfaSetupDialog.tsx:102) and "Register a passkey for passwordless sign-in using biometrics or a hardware key." (PasskeyEnrollDialog.tsx:117). The empty-codes text says "contact support if needed" (MfaSetupDialog.tsx:186), but a self-hosted app has no support desk.
- Repro: 1. Open /auth/mfa-setup and the two dialogs; read the text under each title.
- Rule: AGENTS.md: "No taglines, helper text or secondary labels. If a screen needs them to make sense, fix the layout."
- Status: fixed in #62

**D-24 · low · One page, four names, and a layout unlike every other app page**
- Where: /auth/mfa-setup
- Evidence: The user menu item says 'MFA Settings', the breadcrumb 'Home / Account / Two-factor setup' (Account is not a link, and /auth answers 404), the h1 and document title 'Security Settings', and the page also manages passkeys. The menu item is a plain <a href> (UserMenu.tsx:73), so it reloads the whole app. The page centres its PageHeader vertically in a min-h-screen box inside the app shell, so the page scrolls (1004 px tall at 1440×900) and the heading sits mid-screen, unlike every other page.
- Repro: 1. User menu → MFA Settings. 2. Compare the menu label, breadcrumb, h1 and tab title.
- Rule: AGENTS.md 'One heading rhythm'; WCAG 3.2.4 Consistent Identification (AA) for the same function named differently.
- Status: fixed in #62 and #65 (page in #62, breadcrumb in #65)

**D-25 · low · The invite sign-up page does not say it is an invite or which role it grants**
- Where: /sign-up?token=…
- Evidence: A valid evaluator link renders the same 'Create an account' card as the owner sign-up, with nothing about the team, the inviter or the role (p6.json pages). The invitee learns they are an Evaluator only when edits start failing (D-02).
- Repro: 1. Settings > Team → Create invite (Evaluator). 2. Open the link in a private window.
- Rule: Concrete harm: the user does not know what they will be able to do.
- Status: fixed in #62

**D-26 · low · Backup codes mix look-alike characters, and the only copy disappears on Escape with no warning**
- Where: /auth/mfa-setup (backup codes)
- Evidence: The codes are mixed case with 0/O, 1/l/I: "W3Lv2-0IS02", "DN0od-bANFZ", "SkFLl-4Sg9g" (mfa-dialog-backup-codes-*.png). Escape, the X or a click outside closes the step at once (p14.json afterEscape: dialog gone), and the codes are never shown again (D-14).
- Repro: 1. Enable two-factor. 2. On 'Save Your Backup Codes', press Escape.
- Rule: Concrete harm: codes written down by hand are easy to misread, and a stray Escape loses the only copy.
- Status: fixed in #62

**D-27 · low · In DB mode, the idea form asks the signed-in user to type their own name**
- Where: /ideas (Submit Idea) at 1440, light theme
- Evidence: As the signed-in Evaluator, the Submit Idea dialog's 'Submitted By *' field is empty (p13.json ideaSubmittedByPrefill ""), so anyone can submit under any name. The submit itself works (POST /api/dal/ideas 201).
- Repro: 1. Sign in as any member. 2. /ideas → Submit Idea: Submitted By is blank.
- Rule: Concrete harm: extra typing, and authorship of a shared record is unverified.
- Status: fixed in #63

**D-28 · low · Passkey failures read "Auth cancelled", and registering stays on "Registering..." with focus lost**
- Where: /sign-in (passkey) at 1440, light theme
- Evidence: 'Sign in with Passkey' with no authenticator toasts "Auth cancelled", which does not tell the user that no passkey exists for this site (p13.json pkSignin). In the passkey dialog, 'Register new passkey' stays on "Registering..." for over 13 s, and focus moves to <body> (p13.json pkRegistering, pkAfter).
- Repro: 1. /sign-in → Sign in with Passkey in a browser with no passkey for localhost. 2. /auth/mfa-setup → Passkeys → Register new passkey.
- Rule: Concrete harm: unclear error copy (WCAG 3.3.3 Error Suggestion, AA, for the sign-in case).
- Status: fixed in #62
