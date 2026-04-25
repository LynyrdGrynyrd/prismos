# Buckwild Session — Plan C: Research Moat + Citation Rigor

**Date:** 2026-04-25
**Time budget:** ~7h (unlimited Claude credits, single session)
**Frame:** Cooper's biggest possible objection is "you got my framework wrong." Bulletproof that, surface it in the UI, and ship a public knowledge graph so the conversation is "look how rigorously we built on your work" — not just "look what we copied."

## Why this plan over Plan A (Demo Day) or Plan B (Foundation)

- **Plan A** (Cooper outreach + screenshots + Vercel deploy): legitimate but requires user-side actions (Vercel deploy, Cooper's email lookup); the user's stated goal was "shore up the project." Demo-prep is downstream of trust.
- **Plan B** (LICENSE/CONTRIBUTING/security audit): legitimate but cheaper to do later when there's actual contributor inflow. No urgency.
- **Plan C** (research moat): the project's *actual* moat — what competitors can't easily copy — IS the research fidelity. A research-fidelity gap discovered AFTER Cooper sees PrismOS is fatal; discovered NOW it's just a fix. Downside scenarios ("we find a coefficient drift") are exactly the things to find before Cooper does.

## Workstreams

| # | Workstream | Time | Notes |
|--|--|--|--|
| 1 | Cooper formula citation audit (`lib/*.ts` `@see` vs source paper) | 1.5h | Audit-only subagent. Findings logged. |
| 2 | Cross-reference contradiction sweep (29 reports × 11 wiki × CLAUDE.md) | 2h | Audit-only subagent. Surfaces drift between research layers. |
| 3 | Knowledge graph + dangling-ref detector | 1.5h | Audit-only subagent. Builds Mermaid graph of report ↔ wiki ↔ source ↔ code. |
| 4 | UI source-citation links (📖 next to each metric) | 1h | Surfaces #1's audit work to Cooper visually. New `<CitationLink>` component. |
| 5 | Cooper-outreach polish + README hero rewrite | 1h | Points Cooper at the audit work; lead with rigor. |

## Execution sequence

1. **Phase 1 (parallel, ~30-90min wall-clock):** Dispatch 3 audit subagents (workstreams 1, 2, 3) in parallel. Read-only, non-overlapping topic surfaces.
2. **Phase 2 (~1h):** Synthesize findings. Fix any HIGH-severity citation drift / contradiction discovered. Land as one commit.
3. **Phase 3 (~1h):** Build `<CitationLink>` component, wire into key metric surfaces (KpiCard, methodology pages, ECV results, PRISM scoring).
4. **Phase 4 (~1h):** Update `cooper-outreach-draft.md` to reference the citation audit + knowledge graph. Rewrite README hero to lead with Cooper-fidelity claim.
5. **Phase 5 (~30min):** Full test suite + build verify. Final commit chain. Update `work_journal_v2.md`.

Buffer: ~1h for any HIGH-severity issues that need substantive fixes.

## Success criteria

- Every Cooper-derived formula in `lib/` has a verified `@see` matching its actual source paper.
- Zero unresolved HIGH-severity contradictions across CLAUDE.md / reports / wiki.
- A committed knowledge graph (Mermaid + JSON) showing the report ↔ wiki ↔ source ↔ code citation network with no dangling refs above LOW severity.
- UI surfaces a citation affordance on at least the top 5 user-facing Cooper metrics (Ps, ECV, PI, NPVI, Strategic Buckets).
- `cooper-outreach-draft.md` is send-ready (apart from any user-side actions like email lookup or Vercel deploy URL — those are out of scope for this session).

## Out of scope (deferred to a follow-on session)

- Comparative validation against Planview/Accolade (Research workstream #4 — needs competitor account access)
- "What Cooper would say" adversarial agent (Research #6 — useful but lower marginal return given the citation audit happens first)
- Open-question resolution pass (Research #7 — better as a periodic background job, not a one-shot session)
- Innovation Maturity Index synthesis metric (Research #8 — meaningful but should follow real user feedback, not precede it)
- Deployment / Cooper email send (Plan A) — separate session

## Risk register

| Risk | Mitigation |
|--|--|
| Audit surfaces a deprecated coefficient still live in code | Phase 2 budget exists; if HIGH-severity, becomes the priority |
| Knowledge graph reveals 30%+ of constants lack a citation | Acceptable to surface — the value is knowing the gap |
| UI citation links create visual clutter | Use unobtrusive 📖 icon + popover; opt-in display |
| README rewrite drift vs current shipped scope | C2 doc-freshness pass already done this session; this is just hero polish |

## Provenance

Brainstorm convened 4 agents in parallel: Cooper-demo strategist, OSS-launch strategist, technical-debt auditor, research-validation strategist. Synthesis selected Plan C as the highest-leverage action for the user's stated "shore up the project" goal given the project's research-fidelity moat. Per `superpowers:brainstorming` skill, plan presented to user with 3 alternatives; user selected Plan C.
