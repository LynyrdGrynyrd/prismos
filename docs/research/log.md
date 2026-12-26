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

## [2026-04-10] ingest | Report 29 + 3 source files

Change management and NPD tool adoption research report. Covers: Kotter's 8-step process applied to NPD tool rollout, Prosci ADKAR model for individual adoption diagnosis, Lewin's unfreeze-change-refreeze framing, Cooper/SGI Ten Tips for Stage-Gate implementation with PrismOS feature mapping, five common failure modes and mitigations, seven sources of resistance with targeted strategies, role-based training architecture (executive sponsor, gatekeeper, project leader, scorer, PMO admin), ADKAR-mapped onboarding flow design, champion/sponsor patterns (executive sponsor + process owner + tool champion network), Prosci three-factor ROI model (speed of adoption, ultimate utilization, proficiency), three-level NPD-specific metrics framework (adoption leading indicators, process quality intermediate indicators, business outcome lagging indicators), case studies (P&G SIMPL, Corning, 3M, Exxon successes; bureaucratic decay, over-engineering, tool-without-process failure patterns; Kodak/Polaroid cautionary context), enterprise open-source adoption landscape ($2B→$6B innovation software market, 55% OS penetration in enterprise), PrismOS "First 100 Days" adoption plan, built-in adoption feature roadmap (Phase 4-6), organization-type playbook (startup through large enterprise), risk mitigations. Three source files in `sources/change-mgmt-2025-*.md`.

## [2026-04-10] ingest | Report 28 (4 source files already present)

Technology Readiness Levels deep framework research. Covers: NASA TRL 1-9 canonical definitions (Mankins 1995, SP-2016-6105 Rev2), valley of death at TRL 4-6, EU Horizon Europe TRL as hard funding eligibility gate (6 instruments mapped), ISO 16290:2013 adoption, DoD MRL 1-10 (manufacturing readiness) and IRL 1-9 (integration readiness) companion scales, TRL-MRL gap as documented risk factor (GAO reports, F-35/FCS), System Readiness Level composite metric (Sauser et al. 2008), Software Readiness Levels (NASA NPR 7150.2 adaptation, CMMI alternative), TRL-to-Cooper-Stage-Gate mapping (TRL ranges to Gates 1-5 with ECV formula correspondence), Technology Development track mapping, automatic consistency validation rules, academic criticism (Olechowski et al. 2020 inter-rater reliability, linear progression assumption, single-dimension limitation, context dependency, gaming), industry-specific usage (aerospace/defense institutionalized, pharma clinical trial mapping, materials scale-up challenges, software adaptation limits, energy valley of death), PRISM scoring interaction (TRL as input to TF1/TF2 sub-factors, suggested Pt ranges for ECV, portfolio-level TRL distribution analytics), phased implementation roadmap (Phase 4 data model + UI, Phase 4-5 PRISM/ECV integration, Phase 5+ EU eligibility indicator + multi-rater assessment + SRL computation). Four source files already present in sources/ directory.


## [2026-12-09] ingest | Report 30 + 16 source files; corrections to reports 14 and 19

Report 30: Cooper in the AI Era, 2024-2026. Inventories 36 Cooper sources (N1-N36) that report 19 missed, from author PDFs and PDMA kHUB pages. Covers: the CORE jury of AI models (five models scored 36 past projects; the CORE mean of Perplexity, Claude and DeepSeek called 12 of 20 back-test outcomes correctly against management's 5 of 20, which Cooper calls "probably optimistic"), AI-PRISM output as reported in 2026, the 65 cut-off, the two 2026 Ps examples, project-type weights and the published criterion and sub-criterion weights (CORE kHUB Table 1), SPARK and RAPID, dynamic gates, Stage-Gate Agentic, and a C1-C18 map from findings to roadmap items. Found while checking Table 1: the app's PRISM sub-factor wording differs from Cooper's in six of seven criteria. Corrections: report 14 gets an addendum (the 2025 line, the 2026 gap and a decision table: keep the current Ps model); report 19 gets a Corrections section; the VBS wiki page and source summary are rewritten from the 2023 paper (published weights and a cube-root total); the From Intuition to Insight DOI is fixed (checked with Crossref). Fifteen new source summaries for the AI-era papers plus one for Driving Business Value (RAPID, 2026). Wiki pages updated: prism-scoring, vbs-scorecard.

## [2026-12-09] edit | Report 08: internal-document passages removed

The owner removed the passages drawn from a company's internal document before the repo goes public: the Specialty Materials Application Note (section 5), open question Q4 (the Innovation Hierarchy vs. PRISM scope; Q5 is now Q4), its Sources Consulted row, and a reference to that company in Q3. Cooper's findings in the report are unchanged.

## [2026-12-10] edit | Report 03 Q4 answered; stage-gate wiki note

G-02 settled how compressed variants number their gates: gates keep full-process numbers, so each uses the full ECV formula of that number (Lite 1, 3, 5; XPress 1, 3; TD 1-4). Report 03 gets the answer appended under Q4. The stage-gate-process wiki page notes the PrismOS gate sets under Scalable Variants; the Cooper variant table there is unchanged.

## [2026-12-12] ingest | Eco-Stage-Gate, PDI version (Oct 2024)

The owner supplied Cooper's October 2024 Product Development Institute version of Eco-Stage-Gate (PDF in `sources/pdfs/`, gitignored). New source summary `sources/cooper-2024-ecostage-gate-pdi.md`: the eco-design items per stage (Figures 1a and 1b, pp. 3-6), Table 1 of eco-design tools, and Table 2, which is the Strategy-Reward-Win scorecard rather than a list of eco-design questions. The first LCA sits at Concept & Scoping. Cross-reference appended to report 30; the stage-gate-process wiki page updated (Eco-Stage-Gate section and the build table). G-13's checklist is built from these items.

## [2026-12-12] update | VBS implemented (S-09)

No new source. The Value-Based Scorecard is in the product with the 2023 Table 2 weights and the cube-root total. Cross-references appended to reports 19 and 24; the vbs-scorecard wiki page's implementation table updated. The 0/5/10 anchors in the product are PrismOS wording, not Table 2's text.

## [2026-12-12] update | SPARK and the RAPID track implemented (S-11, S-12)

No new source. The AI-adoption track runs on a RAPID process variant with the 2026 paper's stages and gates, carries no ECV (Cooper publishes no RAPID formula), and is scored with SPARK at the 2025 Table 1 weights in place of PRISM. New wiki page `wiki/spark-rapid.md`; cross-references appended to reports 05 and 30. The SPARK 0/5/10 anchors (PrismOS wording of each Table 1 statement) and the SD > 2.0 Disagreement flag are PrismOS conventions; the RAPID gate criteria are PrismOS wording of the 2026 paper.

## [2026-12-13] update | Stage-Gate Agentic Table 1, verbatim (P-06)

The PDF of Cooper & Brem (Jun 2026) was downloaded from bobcooper.ca (`sources/pdfs/`, gitignored, listed in the inventory). The source summary `sources/cooper-brem-2026-stage-gate-agentic-reinventing-npd.md` now quotes Table 1's descriptions of tasks 3, 5, 6 and 7, which P-06's Stage 1 prompts quote, and notes that the team picks which tasks to run. The owner's upload of "A Jury of AI Judges" (Nov 2026) matched the existing summary (N15).

## [2026-12-13] update | Stage 1 research steps implemented (P-06)

No new source. The prompt dialog has a Stage 1 research tab: Table 1 tasks 3, 7, 5 and 6 as prompts, each ending after its task, with the team's reviewed findings unlocking the next and going into the PRISM prompt as evidence. Cross-reference appended to report 30; the prism-scoring and stage-gate-process wiki pages updated (the prism-scoring build table also caught up on P-03, P-04, P-05, P-07, P-09 and S-09, all shipped).

## [2026-12-13] update | One NPVI band for the dashboard and the calculator

No new source. The methodology calculator called over 40% best-in-class (3M's company target, report 08) where report 04 and the dashboard use 25-32%. Both now band with `npviBand` (`modules/portfolio/model/npvi.ts`): best-in-class from 25%, average from 20%, under-performing below. The ecv-formulas wiki page's stale 22-28% is updated.

## [2026-12-15] ingest | Cooper equation registry

The owner had an agent read all 116 Cooper papers and build an equation registry, with Tables 1 and 2 and Appendix B of ECV 2023 read from the page images. Saved as `sources/cooper-equation-registry/` (REGISTRY.md and .csv, RESIDUE.md, ADDENDUM-image-only.md; the owner's name replaced by "the owner"). It corrects report 02 and the ecv-formulas wiki page: the Pc table runs from 3.1% to 88.5%, not 20-30% to 70-80%; two of the four Pt factors were wrong (also in `calculateTechProbability`, now fixed); Pv and Pf have no published method beyond the modified Delphi; FPOM and Monte Carlo are not Cooper methods (code attributions fixed). Owner's ruling on the Gate 2 print discrepancy: keep S x Ps x Pf. The Robo-Picker Gate 4 value ($2.74M) is now a second fixture.

## [2026-12-15] ingest | Cooper 2023 exact readings; probability estimators

The owner's agent re-read ECV 2023's Tables 1 and 2 and Appendix B at 300 dpi (`sources/cooper-equation-registry/EXACT-READINGS-2023.md`): every Table 2 descriptor at 1, 4, 7 and 10, Table 1's headings and descriptions, the modified Delphi steps, and the Gate 2 equation (confirmed: no Pf on S as printed). It adds one paper slip: Appendix B's prose calls the $2.74M "the Gate 2 EV" where it is the Gate 4 EV. PrismOS now offers the tables as estimators on the Financials tab (Estimate Pc, Estimate Pt with Pd = Pt / Pv) and as the Success Probabilities calculator, with Cooper's wording; printing slips corrected ("probably Insufficient", "distributions system", "market salesforce knowledge"). Cooper does not say to combine the tables with the Delphi; they are alternative routes, the tables "for a quick estimate".


## [2026-12-15] correct | Formula credits moved off "Maximizing Productivity"

The equation registry finds only the firm-level productivity ratio in "Maximizing Productivity in Product Innovation". Code that credited it for the gate formulas, the Ps chain or PI now names the paper that prints them: ECV 2023 (IEEE EMR 51(2), Appendix B) for the gate formulas and Pt/Ps, the 2019 ECV article (pp. 8–9) for PI = ECV / investment yet to be made, Cooper & Sommer 2023 (RTM 66(3)) for ranking by PI. The in-app citations for ECV and PI and the ECV framework pages follow. The paper's other 22 code citations (kill rate, schedule discipline, gridlock, R&D intensity) are left as they are: the registry covers equations, so it cannot confirm or refute them. The README's ECV source and its sample-data note were corrected the same day.

## [2026-12-15] ingest | Literature pass beyond Cooper (report 31)

The owner's research agent read 96 sources in five lanes: success factors and probability estimation, stage-gate critiques and alternatives, portfolio science, industry benchmarks, and forecasting and calibration. Saved to `sources/literature-pass-2026-12/` with one local path replaced; no names or emails were in the files. Report 31 records what the pass confirms (product advantage first, 53-61% launched success, no Pf or Pv estimator anywhere), what it challenges, and its claims about the app checked against the code: six were wrong (hit-rate floor, a 365-day target, bucket units, a negative FPOM value, Table 1 interpolation, Conditional Go conditions), the kill-rate band was right. Verifying DOIs in OpenAlex corrected Blau et al. to 2004 and settled Lorie & Savage and Kleinschmidt & Cooper. In the app: kill rate split where Development starts (late kills flagged above 10%), hit-rate and on-time citations given their benchmarks, and the method pages for Success Probabilities, PI, gate-specific ECV and gates with teeth now state their limits. Wiki pages ecv-formulas, stage-gate-process and portfolio-optimization updated; cross-references appended to reports 03, 08, 16, 17 and 21.

## [2026-12-15] correct | Late kill rate reads the stage

The split kill rate read "reached Development" from the stored gate number, so the materials demo's Low-Emission Interior Compound (killed at Gate 3, still in the business case, gate number stored before the per-variant map and kept by owner decision SM-08) counted as a late kill: a false 13% flag. It now reads the stage, which a kill keeps; the demo shows 9% before Development and 0% after. The on-time gate rate had the same fault (Long-Glass PP's missed Gate 2 was skipped) and reads the stage too: 33% on the demo, not 38%. `calculateGateHealth`, test-only, was removed. Report 31 carries an appended Corrections section.

## [2026-12-15] correct | Wording checked against the Cooper registry, no number changed

Checked against the equation registry and the 300 dpi readings of ECV 2023. The PRISM Ps table is "fitted to Cooper's published examples", not calibrated (method page, AI prompt v6, README, prism-formulas and the prism-scoring wiki): 8 published points, 3 of them averages, and 3 extrapolated, never checked against outcomes; the linear model is an alternative a stored setting selects, not a fallback. Fit figures name which of Cooper's 2025 points they count: the 17 individual ratings and runs, or 18 with one published mean of runs, never mixed (as the owner's research agent confirmed). Table 1's 54.8% note is no longer read as a base rate: it is not the cells' mean, and it equals NewProd's constant converted at t(186), so probably a model output. S is the present value of future earnings, not revenues. Every screen that prints the Gate 2 formula now says Cooper prints its payoff term without Pf; the gate calculator names Gate 2 by the stage it opens (Business Case), and the gate equations are cited as Appendix B. The ECV Standard page no longer claims real-option value for its one-stage form, the Two-Factor page no longer credits ECV 2023, and the Risk-Return Ratio card names its D + C cost basis. Tables 1 and 2 are back in Cooper's printed wording, titles included, with three printing slips corrected. The hit-rate citations name their denominators (per launch, per project entering Development), AI-PRISM is dated 2025, the gates-with-teeth page cites Sethi & Iqbal (2008), and the Cooper demo's review text quotes the score and Ps the app shows.

## [2026-12-15] ingest | Builder packet v2.2 (report 32)

The owner's research agent sent builder packet v2.2 with its verification of the builder's 28 correction notes: 22 right, 6 partly right, none wrong. Its new files are saved to `sources/builder-packet-v2/` without the owner's name, storage locations, file ids or two sections on private files; the PDFs are listed in the inventory. Its corrections are applied to the repository's registry and literature-pass copies, keeping the Gate 2 ruling and the earlier redactions: FPOM's authors (Collan, Fullér & Mezei), Dickinson's DOI and pages, Perlitz, Peske & Schrank, cite-by-content for the 2004 Part I and Part II, split-half not in-sample, IDEA's three-step format, Mitchell's unverified 30%, Wong's two estimators, 59.4% per developed product, the CORE back-test, the Gate 2 evidence and Table 1's 54.8%. Cooper & Kleinschmidt's moderate effect arrives already corrected in the packet's cross-check 2. A review of the ingest found these corrections only partly applied at first, and some lane and master-table lines still carrying the withdrawn app claims (an 80% floor, a 365-day target, a negative FPOM value) and the mixed "53-61%"; all are corrected, each marked with its date. NewProd's printed equations are now noted in the registry, lane A and the prism-scoring wiki, which had called the model proprietary. Report 32 records the Ps refit under both point counts, NewProd's equations and the printed cases that reproduce, how many resolved projects a calibration claim needs, and base rates with their denominators. Cross-references are appended to reports 01, 03, 04, 11 and 14; report 31 also gets a corrections section. The prism-scoring, ecv-formulas, stage-gate-process and data-flywheel wiki pages are updated: "1 in 4" now sits beside Edgett's 53.2%.

## [2026-12-15] add | Launched-product rates beside Table 1, and the Success Screen calculator (report 32)

The Estimate Pc dialog and the Success Probabilities calculator now list published success rates of launched products above Table 1's choices: PDMA 2012, 61% across industries, 56% in chemicals and 61% in other materials (the sector rows quoted from Rutkowski 2022). This portfolio's own count, from Final post-launch reviews, comes first. They set no Pc, and Pt gets no published row. A new Success Screen (Cooper 1992) calculator takes each of nine factors' percentile through Cooper's 1992 equation and his 1981 conversion to a probability. Tests pin the printed A.C. motor and Ceram cases; guards keep it off financial screens and keep the NewProd name to citations and one method sentence.

## [2026-12-24] correct | The risk-reward diagram's axes and quadrants (report 04)

Report 04's build note put ECV on the reward axis and named the quadrants Stars and Pearls. Cooper's diagram (registry row 56) sets project value against probability, with Pearls, Oysters, Bread and Butter and White Elephants. The note now carries the correction, and the Portfolio Map and the portfolio-optimization wiki follow it.

## [2026-12-24] correct | The NPVI range is typical, not best in class; panel spread divides by n

Cooper, Desai, Green and Kleinschmidt (2024) write "Typically NPVI is 25 percent to 32 percent" (registry row 28). Report 04 and the app had called that range best in class and colored it. The app now names it as typical for a five-year window and gives no verdict, and the ecv-formulas wiki follows. The spread between PRISM raters divides by n, which gives the 2.24 and 1.50 Cooper printed for Robo-Crop; the app had divided by n - 1. Nagji and Tuff's 2012 article was listed twice on a method page, once under garbled names.

## [2026-12-26] add | A premortem on the Risks card, with no figure for what it achieves (report 31)

One person types why the project failed as the team reads out what each wrote; every reason kept is rated and joins the risk register. Its method page cites Klein (2007), Mitchell, Russo and Pennington (1989) and Veinott, Klein and Wiggins (2010), says what none of them shows, and gives no number; a test holds the app to that. Report 31 carries a note on the row of section 5 that still prints the withdrawn figure.

## [2026-12-26] add | Cooper's modified Delphi as a tool, not only a description (reports 31 and 32)

The Financials page has a Group estimate for Pf, Pd, Pv or Pc, after Cooper (2023, sec. 5.1): private estimates, all shown at once, up to three rounds, a plain average. Two points come from IDEA (Hemming et al. 2018): facts (the launched-product rates for Pc, the open risks) show only after the first round, and a second round is offered, not required. The questions name what is taken as given, so nobody answers Pc with the overall chance. The Success Probabilities method page says what averaging does not fix and cites the open test of IDEA (PLOS ONE 13(6), e0198468); the ecv-formulas wiki follows.

## [2026-12-26] add | Assumptions tied to gates (report 31, section 5)

The candidate from report 31 is built after McGrath and MacMillan (1995): what must be true, its test, its owner and the gate that tests it, answered held up or proved wrong. The method page says the article proposes the method without testing it, and names the nearest test, Camuffo et al. (2020), a trial of 116 startups. That trial is cited from lane B's summary, not read in full. The reverse income statement is not built.
