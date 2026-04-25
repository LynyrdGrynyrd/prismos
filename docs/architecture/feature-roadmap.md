# Feature Roadmap — PIC InnovationOS

> **Historical document — superseded by `docs/ROADMAP.md` for PrismOS.**
> This file is the legacy PIC InnovationOS roadmap (consortium / federal-funding / EDA scope).
> PrismOS evolved out of the PIC fork and has its own roadmap. Do not treat anything below
> as the PrismOS feature backlog.

> Generated from two multi-agent brainstorm sessions (2026-03-15). Round 1: five agents (Director, Sustainability, AI/Data, Governance, Ecosystem). Round 2: five research agents (Innovation Management, Consortium Best Practices, Public-Private Partnerships, Regional Economic Development, Tech Transfer & IP). 58 raw proposals deduplicated into 39 distinct features.

## Status Key

- **ADR** = Architecture Decision Record written, committed to roadmap
- **Deferred** = Good idea, not yet committed — revisit later
- **Covered** = Already addressed by existing ADR or feature

## Implementation Progress

Updated: 2026-03-15

- Phase 1 Task 1 complete — Next.js 15 scaffold, shadcn/ui baseline, Vitest, and build verification are in place.
- Phase 1 Task 2 complete — unified domain types and Zod schemas are implemented under `types/` and verified with `tsc --noEmit`.
- Phase 1 Task 3 complete — repository abstraction and Zod-validated localStorage persistence are implemented under `repo/` and verified with `tsc --noEmit` and `npm run build`.
- Phase 1 Task 4 complete — seed project and portfolio configuration data are implemented under `data/` and verified with `tsc --noEmit` and `npm run build`.
- Phase 1 Task 5 complete — Zustand store slices and the module-level repository reference are implemented under `store/` and verified with `tsc --noEmit` and `npm run build`.
- Phase 1 Task 6 complete — PRISM calculation utilities are implemented under `lib/`, ported from AI-PRISM, and verified with `tsc --noEmit` and `npm run build`.
- Phase 1 Task 7 complete — Clerk auth middleware, provider wiring, auth routes, and permission helpers are implemented and verified with `tsc --noEmit` and `npm run build`.
- Phase 1 Tasks 8-10 complete — the app shell, settings skeleton, and hydration/provider chain are implemented and verified with `tsc --noEmit`, `npm run build`, and a live dev server.
- Phase 2 Tasks 1-10 complete — dashboard, pipeline, risk/compliance, project detail, ideas pipeline, PRISM drawer, partners ecosystem, and reference pages are implemented and verified with final `npx tsc --noEmit` and `npm run build`.
- Phase 3 Tasks 1-11 complete — funding pipeline, impact ledger, cost-share tracking, TRL tracker, gate decision logging, pre-competitive boundaries, quarterly snapshots, final verification, and docs refresh are implemented and verified with final `npx tsc --noEmit` and `npm run build`.
- Phase 4 Tasks 1-10 complete — membership and revenue tracking, workforce pipeline, partner value views, IP registry, regional assets, governance calendar, and report automation are implemented and verified with final `npx tsc --noEmit` and `npm run build`.

---

## Tier 1: Data Foundation

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 1 | Economic Impact Ledger | ADR | ADR-022 | 2 | Medium | Data foundation for all impact reporting. Per-project tracking of jobs, training, research $, capital invested. |
| 2 | Quarterly Portfolio Snapshots | ADR | ADR-023 | 2 | Low | Auto-capture portfolio state at quarter-end. QoQ change reports. Already referenced in data model (`quarterlySnapshots`). |
| 3 | Membership & Revenue Tracker | ADR | ADR-024 | 3 | Medium | Partner membership tiers, fees, renewal dates. Federal subsidy dependency ratio through 2031. |

## Tier 2: Director Time Leverage

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 4 | Report Automation Engine | ADR | ADR-025 | 3 | Medium | Templated reports for 4+ audiences. Extends ADR-008 report builder. 15-20 hrs/quarter recovered. |
| 5 | Governance Calendar + Meeting Prep | ADR | ADR-026 | 4 | Medium | Embedded calendar, auto-generated pre-reads, snapshot diffs. Optional Outlook/Google sync. |
| 6 | AI Portfolio Health Digest | Deferred | — | 5 | Low | Weekly AI narrative summary. First BYOK AI feature. Low complexity, high visibility. |

## Tier 3: Strategic Intelligence

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 7 | Portfolio Rebalancing Advisor | Deferred | — | 5 | Medium | Composition analysis against configurable targets. Auto-adjusts idea promotion priority. |
| 8 | Funding-Project Match Scoring | Deferred | — | 5-6 | Medium | Cross-references funding pipeline against projects. AI-powered fit scoring. |
| 9 | Risk Cascade Simulator | Deferred | — | 6-7 | High | Cross-portfolio impact tracing for risk events. Dependency graph with severity scoring. |

## Tier 4: Ecosystem Activation

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 10 | Partner Value Dashboard | ADR | ADR-027 | 3-4 | Low-Med | Per-partner ROI view. Projects supported, funding leveraged, exportable report. Retention tool. |
| 11 | Workforce Pipeline Tracker | ADR | ADR-028 | 3-4 | Medium | Student/worker placements, internships, co-ops. Core PIC mandate, currently invisible. |
| 12 | External Ideas Portal | ADR | ADR-029 | 5 | Low | Public-facing form for partners/students/community. Routes into Ideas pipeline. Extends ADR-006. |
| 13 | Collaboration Match Engine | Deferred | — | 6 | Medium | AI-powered partner-to-project matching based on capabilities and needs. |

## Tier 5: AI Enhancements (BYOK AI)

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 14 | Gate Review Brief Generator | Deferred | — | 5 | Low-Med | AI auto-generates structured brief before gate reviews. |
| 15 | Smart Ideas Triage | Deferred | — | 5 | Low-Med | Auto-score new ideas on strategic fit, novelty, feasibility. |
| 16 | Comparable Project Intelligence | Deferred | — | 6 | Medium | Show historically similar projects and their outcomes on project detail view. |

---

## Round 2: Federal Compliance Infrastructure

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 17 | Cost-Share & Co-Investment Ledger | ADR | ADR-032 | 2 | Medium | Tracks non-federal contributions per 2 CFR 200.306. Match ratio, leverage ratio, shortfall alerts. |
| 18 | Subrecipient Monitoring Console | Deferred | — | 3 | Medium | Tracks PIC's obligations to monitor sub-awardees per 2 CFR 200.332. Risk tiers, overdue flags. |
| 19 | Federal Performance Indicator Registry | Deferred | — | 3 | Medium | GPRA-required indicators with targets. Auto-pulls from Impact Ledger. EDA report format export. |
| 20 | Pre-Competitive Research Boundary Map | ADR | ADR-033 | 3 | Low | Per-project field defining shared vs. proprietary research. #1 consortium failure mode prevention. |
| 21 | Allowable Cost Classification Engine | Deferred | — | 4-5 | High | Tags expenditures against OMB allowable/unallowable categories. SF-425 export. |

## Round 2: Innovation Management Best Practices

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 22 | TRL Progress Tracker | ADR | ADR-030 | 2 | Low | Technology Readiness Level (1-9) per project with evidence log. Portfolio TRL heatmap. |
| 23 | Pivot/Kill Decision Log | ADR | ADR-031 | 2 | Low-Med | Structured gate review decisions. Kill rate, stage-at-kill, pivot outcome analytics. |
| 24 | Strategic Bucket Allocator | Deferred | — | 3 | Medium | Configurable spending targets per strategic bucket. Drift alerts. Cooper's portfolio theory. |
| 25 | Validated Learning Registry | Deferred | — | 4 | Medium | Per-project knowledge capture. Tagged learnings surfaced on new projects in same domain. |
| 26 | Cohort Velocity Benchmarking | Deferred | — | 4 | Medium | Project cohort tracking: time-in-stage, advancement rate, kill rate by entry year. |

## Round 2: Technology Transfer & Commercialization

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 27 | IP Disclosure & Patent Registry | ADR | ADR-034 | 3 | Medium | Bayh-Dole compliance. Disclosure tracking, ownership stakes, licensing status. AUTM benchmarks. |
| 28 | Licensing Pipeline Kanban | Deferred | — | 4 | Medium | Stage-gate kanban for licensing deals. Royalty stream projections. |
| 29 | Commercialization Readiness Score (CRS) | Deferred | — | 4 | Medium | 5-factor scoring alongside PRISM. Market readiness assessment. 0-100 score. |
| 30 | Spin-Out Company Tracker | Deferred | — | 4 | Medium | Startups from PIC IP. Founding team, equity, capital raised, exits. |
| 31 | MTA / Research Agreement Tracker | Deferred | — | 3 | Low-Med | Material Transfer Agreements, Sponsored Research Agreements, JDAs. Expiration alerts. |

## Round 2: Regional Cluster Intelligence

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 32 | Regional Asset Map | ADR | ADR-035 | 4 | Medium | Queryable inventory of NE Ohio polymer ecosystem. Companies, labs, equipment, workforce. Gap analysis. |
| 33 | Cluster Competitiveness Scorecard | Deferred | — | 4 | Medium | Benchmarks vs. peer clusters on location quotient, patent intensity, R&D investment. |
| 34 | Talent Pipeline Heat Map | Deferred | — | 4 | Medium | Regional aggregate workforce data. Degree completions, job posting trends, skills mismatches. |
| 35 | Supply Chain Topology Analyzer | Deferred | — | 5+ | High | Input-output mapping among cluster members. Leakage and substitution opportunities. |
| 36 | Investment Prospect Intelligence | Deferred | — | 5+ | High | Tracks global polymer companies with expansion signals. Auto "why NE Ohio" briefs. |

## Round 2: Consortium Governance

| # | Feature | Status | ADR | Phase | Complexity | Notes |
|-|-|-|-|-|-|-|
| 37 | Technology Roadmap Canvas | Deferred | — | 4 | Medium | SEMATECH-inspired time-horizoned visual map. Technology domains × years. White space ID. |
| 38 | IAB Vote & Ballot Tracker | Deferred | — | 5 | Medium | Async voting for Advisory Board. Quorum tracking. NSF IUCRC model. |
| 39 | Shared Facilities Scheduler | Deferred | — | 5 | Low-Med | Resource calendar for university labs, pilot lines, shared equipment. Utilization rates. |
| 40 | Sunset Transition Scorecard | Deferred | — | 3-4 | Low-Med | 2031 dashboard: federal dependency ratio trend, break-even projection, sustainability gap. |

---

## Already Covered by Existing ADRs

| Proposed Feature | Covered By |
|-|-|
| Partner Engagement Health Score | ADR-019 (computed health) + ADR-021 (relationship tracking) |
| Program Officer CRM | ADR-020 `programOfficer` field on FundingOpportunity |
| Ecosystem Health Scorecard | Derivable from ADR-019 + ADR-021 + workforce/impact data |
| Grant ROI Scorecard | Derivable from Economic Impact Ledger (#1) + FundingSource |
| Activity Feed | Extension of existing audit log — not standalone |
| Stakeholder Communication Hub | Subsumed by Report Automation Engine (#4) |
| Federal Funding Readiness Tracker | Subsumed by Funding-Project Match Scoring (#8, deferred) + ADR-020 pipeline |
| Co-Investment Ledger (standalone) | Merged into Cost-Share & Co-Investment Ledger (#17) |
| Shared IP Registry (standalone) | Merged into IP Disclosure & Patent Registry (#27) |

---

## Brainstorm Methodology

### Round 1: Internal Perspectives (2026-03-15)

| Agent | Lens | Raw Features |
|-|-|-|
| Product Manager | Director's daily pain | 5 |
| Business Analyst | Sustainability & impact | 5 |
| AI Engineer | Data/intelligence | 7 |
| Project Manager | Governance/reporting | 7 |
| Customer Success | Ecosystem orchestration | 7 |

**Round 1:** 31 raw → 16 deduplicated → 8 committed (ADR-022 to ADR-029)

### Round 2: External Best Practices (2026-03-15)

| Agent | Domain | Raw Features |
|-|-|-|
| Research Analyst | Innovation management (Cooper, PDMA, TRL, Lean) | 5 |
| Research Analyst | Consortium best practices (SEMATECH, Mfg USA, Fraunhofer, IUCRC) | 6 |
| Research Analyst | Public-private partnerships (2 CFR 200, GPRA, EDA compliance) | 5 |
| Research Analyst | Regional economic development (Porter, Brookings, RIS3, EDA clusters) | 6 |
| Research Analyst | Tech transfer & IP (Bayh-Dole, AUTM, TTO workflows, licensing) | 5 |

**Round 2:** 27 raw → 23 deduplicated → 6 committed (ADR-030 to ADR-035)

### Totals

**Total raw:** 58 → **Deduplicated:** 39 distinct features → **Committed (ADR):** 14 → **Deferred:** 25
