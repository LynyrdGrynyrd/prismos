> **Historical document (Phase 1).** Written against the Clerk + Turso stack.
> Auth is now Better Auth; persistence is Drizzle/libsql (Phase 4).
> Findings below reflect the original audit — some have been resolved.

# Design Audit Findings — PIC InnovationOS

Date: 2026-03-13
Auditors: 5 specialized agents (UX/IA, Product/Domain, Frontend Architecture, Accessibility, Security)

---

## UX/IA Findings (7)

1. **Role-differentiated entry points** — Board members land on same Dashboard as Director. Consider a `/board` read-only executive summary route that auto-redirects on login.

2. **PRISM cognitive load for evaluators** — Full PRISM (7 criteria + ECV) is overwhelming for occasional evaluators. Consider a task-link pattern ("You've been asked to score Project X") with a stripped linear wizard.

3. **Empty pipeline state** — No design for what Pipeline looks like before projects exist. Need seed data auto-load or actionable empty state prompt.

4. **Ideas buried in secondary nav** — Ideas is a core Director workflow but reads as lower priority in "secondary" tier. Consider promoting to primary nav.

5. **Health strip click destinations ambiguous** — Each indicator needs a defined target route documented before build.

6. **Stacked drawers (project + PRISM)** — Focus trapping across two stacked overlays is a WCAG failure if not explicitly managed. Need a rule: does PRISM close project drawer or stack above it?

7. **No onboarding or contextual help** — New users (especially board members) have no first-run experience or role-specific guidance.

---

## Innovation Portfolio Management / Domain Findings (8)

1. **Stage-gate mismatch with consortium control model** — Consortium doesn't own project execution. Partners control milestone completion. Need "gated by partner" concept for partner-controlled progression vs director-controlled progression.

2. **Missing compliance/audit trail for federal reporting** — $85.25M federal funding requires immutable, timestamped decision evidence. Need "compliance event" entity capturing gate decisions, fund allocations, risk acceptances. Audit trail must be tamper-proof.

3. **Partner engagement health beyond listing** — Need early warning signals: days since last update, milestone completion rate, risk count, personnel changes. Render as green/yellow/red health metric.

4. **Portfolio balance/composition not defined** — No way to answer "are we overweight in materials?" Need KPI projection curves by project/sector/funding source. Highlight when one source >50% of projected outcomes.

5. **Multi-source funding not modeled** — Projects can draw from multiple grants. `fundingSource` needs to become `fundingSources[]` with allocation amounts. Affects dashboard, reports, compliance.

6. **No off-ramp for failed/pivoted projects** — Stage-gate has no exit path. Need Project Status (Active/Paused/Pivoted/Closed) with closure reports and lessons learned.

7. **No coupling between consortium-level and partner-level risks** — Risk escalation rules missing. Three active "staffing" risks at partner level should auto-flag portfolio risk "talent shortage."

8. **Ideas pipeline doesn't connect to portfolio strategy** — PRISM scores ideas but doesn't answer "does this idea fill a gap?" Need portfolio coverage heatmap showing which sectors/TRLs are represented.

---

## Frontend Architecture Findings (8)

1. **Server-to-client hydration boundary undefined** — localStorage is browser-only; server components can't call `createLocalStorageRepo()`. Need to specify which pages are `'use client'` vs server components.

2. **PRISM session data loss on accidental close** — Multi-rater evaluation can take 15+ minutes. Accidental drawer close or tab kill loses all work. No auto-save or resume mechanism.

3. **localStorage as multi-user shared state is incoherent with Clerk auth** — localStorage is per-browser, not per-user. Two directors on different machines see divergent data.

4. **No error handling for localStorage failures** — QuotaExceededError, private browsing mode, SecurityError not handled.

5. **Repository abstraction misaligned with Next.js patterns** — Server actions + revalidatePath may be more natural for Turso than client-side repo wrapper.

6. **Project entity is a God Object** — Full `repo.projects.list()` serializes every nested array for every project. Kanban only needs id, name, stageId, priority.

7. **No offline or optimistic update strategy** — When persistence moves server-side, every mutation becomes async with potential failure.

8. **Bundle size unaddressed** — Clerk (~200KB) + Recharts (~150KB) + shadcn/ui + Zustand + Zod. No code-splitting strategy for viewer-only users.

---

## Accessibility Findings (8)

1. **Drawer-on-drawer stacking** — WCAG 2.4.3 Focus Order. Nested modals break focus management. Need strict focus stack or single-drawer-at-a-time rule.

2. **Kanban drag-and-drop** — WCAG 2.1.1 Keyboard. No keyboard alternative for stage transitions. Need button context menu ("Move to Stage") + arrow key navigation.

3. **Health strip color-only indicators** — WCAG 1.4.1 Use of Color. Already has ✓/⚠/✕ icons from PIC audit — carry forward.

4. **Focus visibility in dark mode** — WCAG 2.4.7. Recharts components ship with minimal focus rings. Need consistent focus ring styling.

5. **PRISM range sliders** — WCAG 2.1.2 No Keyboard Trap. Need proper ARIA attributes + companion numeric input field.

6. **Radar chart and risk matrix data** — WCAG 1.1.1 Non-Text Content. Need accessible data table fallback below visual charts.

7. **Collapsible sidebar focus order** — WCAG 2.4.3. Collapse/expand may break tab order. Use `aria-expanded` and maintain hamburger in tab order.

8. **Mobile touch targets** — WCAG 2.5.5. Health strip indicators and risk matrix markers may be <44px. Expand interactive elements to 44×44 minimum.

---

## Security Findings (8)

1. **HIGH — localStorage stores unencrypted federal financial data.** Mitigation: Clear on sign-out, accelerate Turso migration.

2. **HIGH — AI API keys stored client-side in plaintext.** Mitigation: Proxy AI calls through Next.js API routes; never persist keys in localStorage.

3. **HIGH — Role enforcement is client-side only (Phase 1).** Mitigation: Server-side validation in API routes when added; document as accepted risk for Phase 1.

4. **MEDIUM — Audit trail has no tamper protection.** Mitigation: Separate append-only table in Turso; document Phase 1 logs are not compliance-grade.

5. **MEDIUM — PRISM scores lack access segmentation.** Mitigation: Viewers see aggregate only; rater identities anonymizable in exports.

6. **MEDIUM — No data retention/deletion policy for federal records.** Mitigation: Define retention periods per funding source; soft-delete only.

7. **LOW — Seed data exposes real GAC portfolio on unauthenticated fresh browser.** Mitigation: Gate seed data behind Clerk sign-in.

8. **LOW — No transport controls on BYOK AI API calls.** Mitigation: Proxy through API routes; validate target URL; log AI interactions.

---

## Phase 1 Accepted Risks (document, don't block)

- localStorage unencrypted (clear on sign-out, small user pool)
- Client-side role enforcement only (Clerk audit log as compensating control)
- Audit trail not compliance-grade until Turso
- No offline/optimistic update strategy
- Bundle size unoptimized (acceptable for <100 concurrent users)

---

## Design Questions — All Resolved

All 8 questions resolved 2026-03-13. See `decisions.md` ADR-012 through ADR-019.

| # | Question | Decision | ADR |
|-|-|-|-|
| 1 | Drawer stacking | PRISM replaces project drawer (breadcrumb back) | 012 |
| 2 | Stage transition control | Hybrid — partners self-advance non-gated, Director approves gated | 013 |
| 3 | Multi-source funding | Design `FundingAllocation` type now, single-source UI Phase 1 | 014 |
| 4 | PRISM score visibility | Aggregate-only for viewers + AI scorecard import for Director | 015 |
| 5 | Ideas nav placement | Secondary nav with submission count badge | 016 |
| 6 | Portfolio composition | Dashboard widgets (sector donut, stage bar, funding chart) | 017 |
| 7 | Project off-ramps | Status field + closure report (reason, lessons, funding disposition) | 018 |
| 8 | Partner health metrics | Computed health (days since update) + manual Director override | 019 |

---

## Deferred Design Items — Approved 2026-03-13

Items from the audit not requiring ADRs. Approved by project owner to handle during implementation or defer to v2.

| Item | Decision | When |
|-|-|-|
| Empty pipeline state | Seed data prevents Day 1. Add actionable empty state prompt when Pipeline is built | Phase 2 |
| PRISM auto-save on accidental close | Save draft to `pic-ios-prism-session` localStorage key. Restore on re-open | Phase 3 |
| Onboarding / first-run experience | Defer to v2. Phase 1 user is the Director — no onboarding needed yet | v2 |
| Kanban keyboard alternative | "Move to Stage" context menu on project cards + arrow key navigation | Phase 2 |
| Risk escalation rules (partner → portfolio) | Defer to v2. 18 projects — manual portfolio risk management is sufficient | v2 |
| Health strip click destinations | Funding→`/funding`, Portfolio→`/pipeline`, Jobs→`/risk`, Facility→`/infrastructure`, Data→`/pipeline?filter=unknown` | Phase 1 |
| PRISM cognitive load for evaluators | Task-link pattern ("You've been asked to score Project X") with stripped wizard | Phase 3 |
| Compliance event entity | Defer until Turso migration. Phase 1 audit trail is not compliance-grade (accepted risk) | v2 |
| Ideas-portfolio coverage heatmap | Defer to v2. Requires portfolio strategy model not yet designed | v2 |
| Chart accessible data table fallback | Render `<table>` below each Recharts chart with same data | Phase 2+ |
| PRISM slider ARIA attributes | Companion numeric input + proper `aria-valuemin/max/now` on all sliders | Phase 3 |
| Collapsible sidebar focus order | `aria-expanded` on toggle, hamburger stays in tab order | Phase 1 |
| Mobile touch targets ≥44px | Expand health strip indicators and risk matrix markers | Phase 2+ |
