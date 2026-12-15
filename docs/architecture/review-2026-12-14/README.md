# Review, 2026-12-14: UI/UX in both modes, and agent experience

> Dated audit (history, not instructions). Four reviewer agents walked frozen production builds of main at aae14ee (#58): A to C in localStorage mode, and D in DB mode, with auth on and a seeded database. Each finding was fixed, in PRs #59 to #70, and each one names its PR. The first pass left seven; the owner asked for all of them the same day (#68 to #70). A fifth pass checked agent experience from a fresh clone ([ax.md](ax.md)).

Every reviewer used the same method on every page, state and dialog in their area:
- **Browser and widths:** Chromium at 375, 768 and 1440 px, in light and dark themes; 200% text (a 720 × 450 viewport) and print.
- **Accessibility:** axe on each page and open dialog, with WCAG 2.2 AA as the floor; a keyboard-only run of the main journeys.
- **States:** empty, loaded, long text, invalid input, double submit and refresh.
- **Rules and errors:** the UI and chart rules in AGENTS.md, plus console errors and touch-target sizes.

The main journeys were the beats in `e2e/walkthrough.spec.ts`.

| Report | Area | Findings | Critical | High | Medium | Low | Still open |
|-|-|-|-|-|-|-|-|
| [A](dashboard-portfolio.md) | Dashboard, portfolio, strategy, scenarios, the shell | 38 | 0 | 3 | 18 | 17 | 0 |
| [B](projects-financials.md) | Pipeline, project page, PRISM, financials, gates | 34 | 1 | 5 | 15 | 13 | 0 |
| [C](ideas-methodology-settings.md) | Ideas, methodology, settings, data, public pages | 36 | 0 | 2 | 20 | 14 | 0 |
| [D](db-mode.md) | DB mode: sign-in, roles, invites, two-factor, saving | 28 | 1 | 7 | 13 | 7 | 0 |
| **Total** | | **136** | **2** | **17** | **66** | **51** | **0** |

"Still open" counts both open findings and partly fixed ones.

## The critical and high findings

| ID | Finding | Fixed in |
|-|-|-|
| B-01 | One invalid financial input silently blocked every later save, and the ECV stayed stale | #60 |
| D-01 | Evaluators could not save a PRISM score, and opening the PRISM page of an unscored project showed "Save failed" | #61 (server), #64 (no write on a visit) |
| A-01 | The roadmap opened scrolled to today, with no project or lane name in view | #65 |
| A-02 | OKR coverage bars inverted: the objective with the most projects got the shortest bar | #65 |
| A-03 | The phone sidebar stayed open after choosing a page | #65 |
| B-02 | A duplicate cash-flow year was accepted, and Remove deleted every row of that year | #60 |
| B-03 | Fuzzy Pay-Off NPV fields dropped "-" and "." while typing | #60 |
| B-04 | Edit mode saved an empty project name | #60 |
| B-05 | The project tabs and the sidebar discarded unsaved edits without a warning | #60 |
| B-06 | Dark theme: team member inputs were light text on light gray, 2.63:1 | #64 |
| C-01 | The Fuzzy Pay-Off calculator computed with the wrong NPVs after "-" or "." was dropped | #60 |
| C-02 | "Reset this data" deleted the stored data in one click | #60 |
| D-02 | Read-only roles saw every edit control, and a refused write looked saved until a reload | #66 |
| D-03 | An evaluator's gate decision was half-saved: the review was stored, but the project change was refused | #61 |
| D-04 | A save the server refused still showed "Project updated", and the value was lost on reload | #61 |
| D-05 | When two people edited one project, the second save silently overwrote the first | #61 |
| D-06 | After Sign Out, Back showed the previous user's portfolio | #62 |
| D-07 | DB mode said the data "stays in this browser", next to actions that wipe the team's database | #63 |
| D-08 | Sign-in and sign-up errors were not tied to their fields | #62 |

## What each PR fixed

| PR | Scope | Findings |
|-|-|-|
| #59 | Agent experience: e2e in an agent's container, one DB-mode e2e command, deploy rules in AGENTS.md | [ax.md](ax.md) |
| #60 | Data loss and the first high findings; agent worktrees left out of typecheck and tests | 8 |
| #61 | DB-mode saves: permissions, refused saves put back, version conflicts (409) | 5 |
| #62 | Auth screens, sign-out, two-factor backup codes | 15, and 2 in part |
| #63 | Ideas, calculators, settings, data import, public pages | 32 |
| #64 | Project page, gates, PRISM, financials | 33 |
| #65 | Dashboard, portfolio, scenarios, strategy, the shell | 37, and 2 in part |
| #66 | Every control follows the signed-in role; one Group-tab evaluation; `harness:doctor` | 1 |
| #67 | The Portfolio on a Page view from the keyboard; this audit | 1 |
| #68 | Revenue and the gridlock threshold become shared portfolio settings | 1 |
| #69 | Two-factor status, Turn Off and New Backup Codes; a QR code at setup; team members | 3 |
| #70 | Take a Tour on every page; the tour on a phone; the review pack on two pages | 3 |

A finding fixed across two PRs is counted under both.

Three more came up while fixing, none on a reviewer's list:
- **PRISM Group tab (#66).** Opening the tab could make two evaluations. Radix Tabs asks twice before React re-renders, so the session now reads the store.
- **Demo data (#65).** The demo held a Gate 4 decision on a Lite project, which has no Gate 4. A test now checks every demo decision's gate against its variant.
- **Breadcrumb (#65).** The truncated breadcrumb made the page scroll sideways by 11 px at 200% text. The reflow e2e caught it before merge.

## Themes

1. **Saved or not.** The screen said "saved" when nothing was stored (B-01, B-04, C-17, D-02, D-04, D-05, D-20).
   - A success toast now waits for the write.
   - A refused save puts the stored copy back and says why.
   - A base-version header turns a lost update into a 409, which shows the other person's version.
2. **Roles in DB mode.** The API checked roles, but the screens did not (D-01, D-02, D-03). The role now loads with the data, and each control asks for the permission its route checks.
3. **Typing numbers.** Inputs dropped "-" and "." or accepted a duplicate year (B-02, B-03, C-01). Money is typed in one `MoneyInput` everywhere, and CSV import checks each row (C-19).
4. **Destructive actions and unsaved work.** Resetting stored data and leaving unsaved edits now ask first (C-02, B-05), and a confirm that deletes looks like it (A-37).
5. **Focus and keyboard.**
   - Focus returns to the control that opened a dialog, or to the page heading (A-04, B-09, D-10).
   - Errors are tied to their fields (D-08).
   - Every table row a mouse can open, a keyboard can open too (B-14).
6. **Charts and contrast.**
   - Bars are honest (A-02), and the roadmap opens with names in view (A-01).
   - Series colors keep 3:1 in both themes (A-10).
   - Dark-theme inputs are readable (B-06).

## Fixed on the second pass

The first pass left these seven, since each needed a migration, a dependency or a feature. The owner asked for all of them:

| ID | Severity | What changed | PR |
|-|-|-|-|
| D-20 | medium | Revenue and the gridlock threshold are portfolio settings, shared in DB mode (no table change: the settings column holds them) | #68 |
| D-14 | medium | The Security page says whether two-factor is on; Turn Off and New Backup Codes, each behind the password | #69 |
| D-15 | medium | A QR code at setup, beside the key; `uqr` (MIT) encodes it | #69 |
| D-19 | medium | Members on the Team tab: role change and removal, never your own | #69 |
| A-06 | medium | Take a Tour in the sidebar footer, on every page; it starts on the dashboard | #70 |
| A-24 | low | The review pack prints on two Letter pages | #70 |
| A-36 | low | At 375 px the KPI cards sit two across and start at the top, so the first popover fits below them | #70 |

Also seen in code: `/api/dal/optimize` is a 501 stub with no auth check. It returns nothing, so it is harmless, but it should be removed or gated.

## Owner decisions

- **Project name length** (2026-12-15: trim on save, #71). A name holds at most 120 characters (`PROJECT_NAME_MAX`): both name inputs stop there, and every save, add and CSV import cuts a longer name. The schema still takes any length, so a stored record over it loads, and it is cut on its next save.
