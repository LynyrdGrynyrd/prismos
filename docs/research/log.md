# Research Ingest Log

> Append-only chronological record of when research was added to the knowledge base.

## [2026-03-24] ingest | Reports 01-08, 10-12, 14

Initial research corpus from PrismOS scaffold. 13 reports covering: PRISM scoring model (7 criteria, 20 sub-factors, Ps calibration), ECV financial models (gate-specific formulas, Fuzzy Pay-Off intro), Stage-Gate 5th generation process, portfolio management (IRI benchmarks, pipeline gridlock), AI in NPD (AI-PRISM, RAPID), dataviz best practices (Schwabish gray-first), innovation frameworks (ISO 56000, McKinsey Eight Essentials), NPD success factors (Cooper empirical drivers), academic literature survey (meta-analyses, three schools), consulting reports survey (BCG/McKinsey/Deloitte), framework gap analysis (12 missing frameworks), Ps reconstruction (16-point lookup table from published data).

Commit: `b3a8d29` — `feat: fork pic-innovationos as PrismOS scaffold`

## [2026-03-26] ingest | Reports 13, 15-18

Five reports added with Phase 1+2 UI overhaul. Covers: UI/UX patterns for decision-support dashboards (competitor UI analysis, 7 governing principles), PDMA Handbook 4th Ed. insights (10 framework gaps including product roadmap, governance, pipeline gridlock indicator), Fuzzy Pay-Off Method deep dive (triangular fuzzy NPV, ROV, R&D portfolio selection), R&D metrics and ISO 56000 (missing metrics, balanced scorecard, time buckets), project canvas tools (Project Canvas methodology, HYPE Collaborative Canvas).

Commit: `2859c92` — `feat: Phase 1+2 complete — UI overhaul, AI-PRISM, project editing, portfolio analytics`

## [2026-04-10] ingest | Reports 19-22 + 37 source files

Four new reports plus 37 tracked source summaries (first population of `sources/` directory). Covers: Cooper's 14 publications 2024-2026 (AI-PRISM validation, VBS, Eco-Stage-Gate, Stage-Gate Agentic vision), auth security best practices (WebAuthn/FIDO2, Better Auth, TOTP, OWASP 2025, PrismOS-specific hardening), portfolio optimization algorithms (ILP, NSGA-II, Bayesian, ACO, synergy models for Phase 5), ISO 56000 series updates (ISO 56001 certifiable standard, ISO 56008 measurement framework, ISO 56000:2025 revision). Source files include 14 Cooper paper summaries, 4 ISO standard summaries, 10 portfolio optimization paper summaries, and 9 auth/security source summaries.

Commit: `7594adf` — `docs: add 5 research reports + 37 source files (reports 19-22)`

## [2026-04-10] ingest | Report 23 + 8 source files (untracked)

Competitive landscape report 23 and 8 competitive intelligence source files added locally but intentionally not committed (gitignored). Covers: innovation management software market (10-17% CAGR, $5-7B by 2030), vendor consolidation (Wellspring/Sopheon, HYPE/Planbox, Collaboration.AI/innosabi), PrismOS competitive positioning. Source files cover 7 individual competitors plus Gartner market analysis.

## [2026-04-10] ingest | Report 26 + 8 source files

Report 26: LLM Agents for NPD Workflows. Covers: Cooper's Stage-Gate Agentic vision (2026), LLM agent architectures (ReAct, tool use, multi-agent systems), multi-agent framework comparison (LangGraph vs CrewAI vs AutoGen), multi-agent debate and consensus mechanisms (ACL Findings 2025), human-in-the-loop patterns (HITL/HOTL/HOOL calibrated autonomy), RAG for domain-specific scoring, data flywheel architecture for scoring improvement, Anthropic Claude Agent SDK and MCP integration. Includes Phase 5+ implementation roadmap and risk analysis. 8 new source files in `sources/agents-*`.

## [2026-04-10] ingest | Report 25 + 6 source files

R&D resource allocation and capacity planning research report. Covers: FTE-based resource planning models (Cooper/Edgett canonical method), pipeline capacity planning with Pipeline Load Ratio (PLR) metric for gridlock quantification, ECP 2024 time-bucket tracking methodology (7 activity categories with target percentages), IRI benchmarks on R&D resource utilization (53% of firms report gridlock, best firms average 3.5 projects per FTE), strategic bucket resource allocation (translating % targets into FTE assignments), resource-constrained portfolio optimization (multi-constraint ILP, selection→feasibility→prune heuristic), commercial tool comparison (Planview, Sopheon, MS Project, Sciforma). Includes data model recommendations (ResourcePool, ProjectResourceDemand, TimeBucketEntry types), capacity dashboard KPI design (PLR gauge, projects-per-FTE, resource pool heatmap, pipeline loading chart), and phased implementation roadmap (4A foundation → 4B strategic integration → 4C stage-aware → 5 optimization). Six source files added: Cooper/Edgett portfolio resource methods, ECP time-bucket methodology, IRI benchmarks, commercial tool approaches, multi-project scheduling with stage-gate constraints, resource-constrained optimization.

## [2026-04-10] ingest | Report 24 + 7 source files

ESG/Sustainability scoring research for PrismOS. Covers: Cooper's 10-item Value-Based Scorecard (VBS) full methodology with S-R-W dimensions (Strategic & Mission, Reward, Likelihood of Winning), Cooper's Eco-Stage-Gate (2025) three pillars (eco-design at gates, eco-design tools in stages, LCA integration), ESG reporting framework mapping (GRI, SASB/IFRS, ESRS double materiality), EU CSRD directive with Omnibus I simplification (scope narrowed to >1,000 FTE / >EUR 450M, 61% datapoint reduction), EU ESPR regulation and Digital Product Passport (DPP) requirements, circular economy NPD integration (CPDM2 maturity matrix, DfCE strategies), SDG alignment scoring (MSCI methodology, patent-to-SDG embeddings), competitor sustainability gap analysis (no vendor offers research-based ESG gate criteria). Includes implementation roadmap: Phase 4 VBS scorecard, Phase 4-5 ESG gate criteria, Phase 5+ LCA/DPP/SDG features. Seven new source files: VBS scorecard, EU CSRD, EU ESPR, GRI/SASB/ESRS frameworks, circular economy tools, SDG alignment, competitor ESG features. One existing source file referenced (cooper-2025-ecostage-gate.md from Report 19).

## [2026-04-10] ingest | Report 27 + 13 source files

Open-source business models research for PrismOS monetization strategy. Covers: open-core model analysis (PostHog, Supabase, Cal.com, GitLab, Mattermost — buyer-based tiering, enterprise feature gates), managed hosting/SaaS model (Plausible $3.1M ARR bootstrapped, n8n $40M ARR), support and consulting model (enterprise tiers, implementation consulting, training), marketplace/plugin model (scoring models, integrations, templates), community flywheel strategies (onboarding, mentorship 3Cs, automation, recognition), licensing analysis (MIT vs AGPLv3 vs BSL — recommends AGPLv3 based on industry trend back toward OSI-approved licenses), pricing tier design (buyer-based open-core: Free/Team $29/user/Enterprise $79/user/Enterprise+ custom), case studies (Twenty CRM $5.5M seed, EspoCRM sustainable bootstrapped, Plausible $3.1M profitable), VC funding landscape ($155B enterprise software VC in 2024, OSS still investable), revenue projections ($500K-$2M ARR Year 3 bootstrapped, $2-5M funded). Thirteen source files added covering 9 company case studies plus industry analyses on licensing, pricing, community building, and VC funding.

## [2026-04-10] ingest | Report 28 (4 source files already present)

Technology Readiness Levels deep framework research. Covers: NASA TRL 1-9 canonical definitions (Mankins 1995, SP-2016-6105 Rev2), valley of death at TRL 4-6, EU Horizon Europe TRL as hard funding eligibility gate (6 instruments mapped), ISO 16290:2013 adoption, DoD MRL 1-10 (manufacturing readiness) and IRL 1-9 (integration readiness) companion scales, TRL-MRL gap as documented risk factor (GAO reports, F-35/FCS), System Readiness Level composite metric (Sauser et al. 2008), Software Readiness Levels (NASA NPR 7150.2 adaptation, CMMI alternative), TRL-to-Cooper-Stage-Gate mapping (TRL ranges to Gates 1-5 with ECV formula correspondence), Technology Development track mapping, automatic consistency validation rules, academic criticism (Olechowski et al. 2020 inter-rater reliability, linear progression assumption, single-dimension limitation, context dependency, gaming), industry-specific usage (aerospace/defense institutionalized, pharma clinical trial mapping, materials scale-up challenges, software adaptation limits, energy valley of death), PRISM scoring interaction (TRL as input to TF1/TF2 sub-factors, suggested Pt ranges for ECV, portfolio-level TRL distribution analytics), phased implementation roadmap (Phase 4 data model + UI, Phase 4-5 PRISM/ECV integration, Phase 5+ EU eligibility indicator + multi-rater assessment + SRL computation). Four source files already present in sources/ directory.
