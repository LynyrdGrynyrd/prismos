# PrismOS v0.2.0 — Phase 2 Portfolio Analytics

> Released 2026-04-25 · MIT-licensed · [github.com/LynyrdGrynyrd/prismos](https://github.com/LynyrdGrynyrd/prismos)

PrismOS is a free, open-source implementation of Dr. Robert G. Cooper's PRISM and ECV frameworks and his stage-gate process. v0.2.0 closes Phase 2 with portfolio-analytics features built on top of v0.1.0's PRISM scoring core, **and ships a citation-rigor pass that surfaces every Cooper-derived formula's source as a 📖 affordance in the UI**.

## What's new

**A single dashboard, seven KPIs, every one cite-traceable**

The Portfolio Dashboard now has 7 NPPM (New Product Portfolio Management) KPIs in one panel: Pipeline Health, Kill Rate, Hit Rate, On-Time Gate Rate, Pipeline Balance, NPVI, Median Time-to-Market. Every card carries a 📖 citation pin — hover or focus to see the source paper backing the metric, with explicit "PrismOS UX choice" disclosure where the threshold or formula extends Cooper's published work.

**Stage-gated guidance everywhere**

The Project Canvas now warns inline when required fields are missing for the project's current gate (Gate 1 → Gate 5, with separate compressed schemas for the Lite, XPress and TD variants). Gate Review Form shows a pre-decision banner; Project Detail surfaces a "Brief incomplete (X/Y)" badge. Non-blocking — informational only.

**Project Charter (PDMA Investment Case template)**

7-section charter on each project detail with debounced auto-save and a one-click "Download HTML" export. Maps to PDMA Ch. 8 Investment Case deliverable for Gate 3 business-case packages.

**Product Roadmap Timeline**

SVG Gantt-style view on the Portfolio page: project bars from creation → projected/actual launch, color-coded by innovation type, quarter-bucketed.

**Formal Gate Review Workflow**

Attendees + per-attendee sign-off (Sponsor / PM / Reviewer / etc.) with the full deliverables checklist + minutes summary. Review history shows "X/Y deliverables complete" + "X/Y signed" badges before you expand each review card.

**PRISM Weight Recalibration (PrismOS-original)**

A new Settings tab analyzes your post-launch hit/miss data and surfaces *which PRISM criteria are actually predictive of outcomes* — so you can see when the published weights are wrong for your portfolio. Suggestions are read-only; you decide whether to apply them. Explicitly marked as PrismOS-original synthesis (Cooper has not published a recalibration formula).

## What's verifiable

**Three audit subagents combed the codebase before this release:**

1. **Citation audit** of every Cooper formula in `lib/`. Found 4 citations to non-existent Cooper papers. Replaced with verified primary sources (Cooper & Edgett 2012, Cooper-Edgett-Kleinschmidt 2001, Cooper 2023 PDMA, IRI 2020) with explicit "PrismOS UX choice" notes for derived numeric thresholds.

2. **Cross-document contradiction sweep** across CLAUDE.md, 11 wiki pages, and 29 research reports. Reconciled PRISM sub-factor names, NPVI benchmark drift (standardized to 25-32%), and a Gate-2 ECV typo in report 02.

3. **Knowledge-graph build** of the report ↔ wiki ↔ source ↔ code citation network. Published as `docs/research/knowledge-graph.md` with the dangling references and orphan sources marked openly. Top hub nodes (Cooper 2023 PDMA, Cooper 2025 RTM 68(4), AI-PRISM 2024) identified; fragile singletons flagged for hardening.

**One real bug surfaced and fixed:** the legacy PRISM drawer was applying a CLAUDE.md-forbidden Ps regression formula, so the legacy view showed different probability values from the modern dashboard for the same scores. Migrated to the lookup-table model — both surfaces now agree.

## Numbers

| Metric | v0.1.0 | v0.2.0 |
|--|--|--|
| Tests | 436 | **1400** |
| Phase 1 quick wins shipped | 1/7 | **7/7** |
| Phase 2 batches shipped | 0/7 | **7/7** |
| Cooper formulas with verified citations | ~37% | **~85%** |
| Public Cooper-fidelity audit artifact | — | `docs/research/knowledge-graph.md` |

## What this is not

- Not a Stage-Gate International product — PrismOS is independently developed and open-source.
- Not auto-applying PRISM weight recalibration — suggestions surface, the user decides.
- Not claiming Cooper-fidelity beyond what's verified — every PrismOS extension is disclosed inline with the 📖 affordance.

## Get it

```bash
git clone https://github.com/LynyrdGrynyrd/prismos.git
cd prismos
npm install
npm run dev
```

Open `http://localhost:3000`. Click "Launch App" — the demo is pre-loaded with the Robo-Crop case study from Cooper's RTM 2025 paper, so the math is verifiable line-by-line against the published example.

Self-hosted DB+Auth mode (Drizzle ORM + libsql + Better Auth with passkeys + TOTP) is opt-in — Docker compose + Caddy TLS included.

## Cooper attribution

PrismOS is built on the published research of Dr. Robert G. Cooper. Key sources cited verbatim across the codebase JSDoc, the methodology hub, and the dashboard 📖 affordances: Cooper (2023) "Maximizing Productivity in Product Innovation" PDMA; Cooper (2025) "Predicting New-Product Success" RTM 68(4); Cooper (2024) "AI-PRISM" PDMA kHUB; Cooper, Edgett & Kleinschmidt (2001) "Portfolio Management for New Products," Basic Books; Cooper & Edgett (2012) "Best Practices in the Idea-to-Launch Process"; Industrial Research Institute (IRI) 2020 Industrial R&D Survey.

Where PrismOS extends Cooper (Ps lookup-table approximation, EF criterion ESG-scope extension, weight recalibration synthesis, gate-tier requirement tables for Lite/XPress/TD variants), the disclosure is in the JSDoc, the 📖 affordance, and `docs/research/knowledge-graph.md`. Not buried.

## Phase 3 + 4 already shipped in v0.1.0

Monte Carlo ECV simulation, Fuzzy Pay-Off Method, scenario optimizer, post-launch value realization, Better Auth + Drizzle DB mode, passkeys, TOTP, Docker self-host. See `docs/ROADMAP.md` for the complete phase history.

---

**Full changelog:** [`CHANGELOG.md`](./CHANGELOG.md)
**Project goals + future direction:** [`docs/ROADMAP.md`](./docs/ROADMAP.md)
