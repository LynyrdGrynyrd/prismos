# PRISM scoring and AI jury (prism-ai)

This spec covers PRISM scoring correctness (weighted-impact strengths, the 7-of-7 rule, one Ps disclaimer, two named Ps), Cooper's 2026 AI jury (CORE) on pasted AI output, AI-PRISM-style output, an AI audit trail, a Stage 1 prompt pack, the 65-point gate line, Ps-model documentation, scoring keyboard and legibility fixes, the methodology calculator, the PRISM half of PERF-4, and the research-doc updates. It touches modules/prism (model, state, ui) and modules/methodology/ui. It also changes how PRISM results are read in modules/projects/ui, modules/gates/ui, modules/portfolio (model, ui), modules/financials/ui (labels only) and composition/ (re-derivation on load). Target paths follow ADR-0001; evidence cites current paths. All AI work is copy-and-paste: no API key, no network call, no new npm dependency.

Build order: P-13, then P-02, then P-01 and P-08, then P-03, then P-04, P-05 and P-07, then P-06. P-10 and P-11 can go any time after P-13; P-09 and P-12 any time.

Sources: "Cooper C1-C18" are the feature candidates and N1-N36 the source inventory of the 2026-12-09 Cooper research, which P-12 commits as `docs/research/30-cooper-ai-era-2024-2026.md`. "UI" ids (C1, S3, K7, D2, ...), SM-, PERF- and F ids are findings in the 2026-12-09 review, in git history (`git show 80889d4:docs/architecture/review-2026-12-09/README.md`). Item ids: G- gates, P- PRISM and AI, S- strategy, X- platform, U- UX and showcase. "PLAN" ids (7A, 7C.4, Open issues, ...) name sections of the maintainer's working plan, which is not in the repo; each item restates what it needs. File paths and line numbers are as of commit 582e2ec, before the module move (X-01); `docs/architecture/adr-0001-module-map.tsv` gives each file's new path.

## Items

### P-01. Weighted-impact strengths on every surface
- Tier: 1
- Source: owner decision 2026-12-09 (strengths use weighted impact everywhere).
- Today:
  - The project page's PRISM card ranks raw scores: `top3Scores` sorts `mainScores` by value (components/pipeline/ProjectDetailView.tsx:376-380) under a 10 px uppercase "Top Strengths" label (:752).
  - The one-pager (components/pipeline/GateOnePager.tsx:58,118-125) and ImpactChart (components/prism/ImpactChart.tsx:56-75) already use `rankCriteriaByImpact` (lib/prism-calculator.ts:495-511). No other surface ranks strengths (grep "strength" over components and lib).
  - A read-only script over DEMO_SETS shows raw and impact top 3 disagree on most demo projects: proj-hffr-pa6 CNL/PA/LTS vs PA/CNL/MA; proj-laser-mark TF/EF/LMS vs PA/LMS/TF; proj-pcr-color-concentrate TF/EF/LMS vs PA/LMS/CNL. Environmental Factors (weight 0.4) shows as a "top strength".
- Change:
  - Add `topStrengths(mainScores, n)` to modules/prism/model beside `rankCriteriaByImpact`; the card, one-pager and ImpactChart all read from it.
  - The card lists up to 3 criteria with impact > 0 in impact order, each with signed impact to 1 decimal ("+7.5"), then a "Biggest weakness" row from `weaknesses`, or "None".
  - Impact = (score − 5) × weight (lib/prism-calculator.ts:474-477); impacts sum to total − 50. The JSDoc (:458-473) cites Cooper's Figure 2 for the profile, but the midpoint-5 formula is in no quote I checked: label it "PrismOS convention".
  - Shown only for a complete evaluation (P-02).
- Data: none.
- UI: project PRISM card (modules/projects/ui); label "Top strengths", text-xs, sentence case.
- Checks:
  - Component (vitest-axe): fixture EF 10, TF 9, PA 7, others 5 gives first row "Product Advantage +5.6" (today Environmental Factors 10.0); no axe violations.
  - e2e: /pipeline/proj-hffr-pa6 lists Product Advantage +7.5, Customer Need Level +4.7, Market Attractiveness +4.2 (today CNL, PA, LTS by raw score).
- Depends on: P-02; ADR-0001 move.
- Effort: S.

### P-02. No PRISM score or Ps until 7 of 7 criteria are scored
- Tier: 1
- Source: owner decision 2026-12-09 ("n of 7 scored"); UI S3 ("Average Ps 0.0%" with no data).
- Today:
  - A missing sub-factor counts as 0: the criterion score divides by the full weight sum (lib/prism-calculator.ts:109-129), and `calculateAllPrism` always returns a total and Ps (:535-569). Read-only script: one score PA1 = 9 stores total 10.08 and Ps 11.05%; an empty evaluation stores 0 and Ps 5%.
  - Opening the PRISM page auto-creates an empty evaluation (components/prism/use-prism-scoring-session.ts:35-56), so a visit alone stores Ps 5%.
  - Every reader shows the stored number when any evaluation exists: project card (ProjectDetailView.tsx:744-777), grid (components/pipeline/ProjectGridView.tsx:131-132,305-310), one-pager (GateOnePager.tsx:67-68), map (lib/portfolio-analytics.ts:327-372), KPIs with avgPs 0 when empty (:390-433; components/dashboard/PortfolioKpiCards.tsx:72-80), CSV (lib/import-export.ts:214-215), score histogram (use-prism-scoring-session.ts:108-120), weight recalibration (lib/weight-recalibration.ts:84-90,131), radar via `?? 0` (components/prism/PrismRadarChart.tsx:61).
  - Four definitions of the current evaluation: last element (ProjectDetailView.tsx:371-374, GateOnePager.tsx:56, ProjectGridView.tsx:85-89, portfolio-analytics.ts:356,411-413); first element (use-prism-scoring-session.ts:33); latest `updatedAt` (lib/prompt-generator.ts:109-114, lib/import-export.ts:190-193); latest `createdAt` (weight-recalibration.ts:84-90). `createEvaluation` appends (store/prism-evaluation-slice.ts:115-122), so with two evaluations the PRISM page edits one and every display shows the other.
  - Stored calculations are never re-derived: load re-derives financials only (store/prism-project-slice.ts:118); `updatePsModel` is "Applied on next calculateAllPrism call" (store/prism-portfolio-slice.ts:162-165,260).
  - PRISM Ps does not reach ECV or PI (guard comment lib/financial-calculator.ts:63; PI ranking columns components/portfolio/PortfolioReview.tsx:89-97 have no Ps).
- Change:
  - A criterion is scored when every one of its sub-factors has at least one human score; AI raters never count (P-03).
  - `calculateAllPrism` returns `scoredCriteria` (0-7), `mainScores` for scored criteria only, `totalScore` and `ps` null until 7 of 7, and `groupStats` over scored criteria when there are 2+ human raters.
  - modules/prism/model adds the type guard `isPrismComplete(calc)` (narrows total and Ps to numbers) and `currentEvaluation(project)` (the last element). Every reader above switches to them; the session edits `currentEvaluation`.
  - A composition/ step re-runs `calculateAllPrism` over every evaluation after load or import and after `updatePsModel`. It sits in composition because projects state cannot read portfolio settings. The result stays in the store and is written only on the next edit.
  - PRISM Ps still never feeds ECV or PI.
- Data:
  - PrismCalculationsSchema (types/prism-evaluation.ts:87-119 → modules/prism/model): add `scoredCriteria: z.number().int().min(0).max(7).default(0)`; make `totalScore` and `ps` `.nullable()`. Old records still parse; re-derivation sets null where incomplete.
  - `raterScores` unchanged: partial sub-factor scores stay as entered. `prismEvaluations` is a JSON text column (db/schema.ts:115): no migration.
  - CSV cells blank when incomplete; JSON export carries null. KPI `avgPs: number | null`; high-risk and threshold counts use complete projects only.
- UI:
  - Scoring page: total card "4 of 7 scored"; a criterion header shows "—" until scored; PsDisplay "—".
  - Project card "4 of 7 scored", Ps card "—". Grid: PRISM "4 of 7", Ps "—"; incomplete rows sort after complete ones both ways.
  - One-pager "4 of 7 criteria scored" (G- owns layout). Map: not plotted; the exclusion note (components/dashboard/PortfolioBubbleChart.tsx:251-259) counts them. "Average Ps" tile "—" when none complete.
  - Impact and radar: a ChartFrame titled "4 of 7 Criteria Scored" with no plot.
- Checks:
  - Unit: PA1 = 9 only gives scoredCriteria 0 and null total and Ps (today 10.08 and 11.05).
  - Unit: all 18 demo evaluations (all 7 of 7 today) keep their total and Ps (flagship 74.4 and 68.5).
  - Unit: re-derivation turns a stored partial total of 10.08 into null; after `updatePsModel` the stored Ps changes (today it does not).
  - Unit: `generatePortfolioKpis` with one partial project gives avgPs null (today 0); `generateBubbleChartData` omits it.
  - Unit: with two evaluations, the session and project page pick the same id (today they differ).
  - Component (vitest-axe): PsDisplay with null; grid sort; PrismScoringForm total card.
  - e2e: add a project, score one sub-factor; the project page shows "0 of 7 scored" and no "%" in the Ps card; dashboard "Average Ps" unchanged.
- Depends on: P-13; X- (Zod-derived types and exactOptionalPropertyTypes make the compiler list every null reader); G- (one-pager); U- S3 (other empty states).
- Effort: L.

### P-03. AI jury (CORE): one vote per model, consensus of the agreeing models, team-vs-AI gap
- Tier: 1 (showpiece)
- Source:
  - Cooper C1 (N12, N13, N15).
  - CORE paper (N13): five models; AI SDs are model-estimated, not from repeated runs; Table 2 and the across-model SD of 1.33; "use the average of the three models' scores"; "Treat AI-PRISM scores as a second opinion, not a verdict… keep human judgment and accountability in the gate decision"; "Average the scores of multiple independent AI platforms"; "Probe the gaps. Where management's scores diverge sharply from the AI consensus, examine the assumptions"; "it could be another set of AI models the next time".
  - Jury of AI Judges (N15): "establish whether a meaningful degree of agreement among AI models exists… If they disagree substantially, don't force an average."
  - CORE kHUB post (N12): "average the ones that broadly agree"; sharp disagreement is "a warning that the inputs, the criteria, or the question itself may be flawed".
- Today:
  - AI raters are averaged into the project's own score and Ps, because `calculateAllPrism` uses all raters (lib/prism-calculator.ts:535-569). Read-only script: one human at 8 plus one AI at 4 moves the project from 80.0 / 75.1% to 60.0 / 48.9%, while GroupScoringPanel tells users not to average (components/prism/GroupScoringPanel.tsx:336-339).
  - `PrismRaterSchema` has no model field (types/prism-evaluation.ts:16-22). AddAiRaterModal names raters "AI Run #n" and saves only `{id, name, type, scoredAt}` (components/prism/AddAiRaterModal.tsx:206-212).
  - The Group tab pools every AI rater into one mean (GroupScoringPanel.tsx:79-88,121-122) and computes σ over humans and AI together (:145-148). DebateZonePanel prints unformatted scores and labels |delta| "sigma" (components/prism/DebateZonePanel.tsx:65,75,77-80).
  - The scoring prompt sends the team's PRISM total, Ps, Pc and Pt to the AI (lib/prompt-generator.ts:133-149, via `formatProjectContext`), so the AI is not independent of the score it is compared with. It also asks the AI for Ps (:351).
- Change (pure functions in modules/prism/model/ai-jury.ts):
  - The project's PRISM score, Ps, `mainScores` and `groupStats` use human raters only; AI raters never change them.
  - Every AI rater records its `model`. One vote per model: its latest complete (7 of 7) run; earlier runs show as superseded (Cooper estimates SD within one run, :139-147). PrismOS computes every total from sub-factor scores, never from the AI.
  - The jury needs 2+ models. A model agrees when its total is within `JURY_AGREEMENT_BAND = 5` points of the median model total (PrismOS convention; Cooper gives no number).
  - Consensus = mean of the agreeing models' totals, shown only when 2+ agree; otherwise "No consensus" with a warning icon. Consensus Ps = `calculatePs(consensus, psModel)`.
  - Spread = sample SD of the voting models' totals (Cooper's across-model SD).
  - Gap = team total − consensus, flagged at |gap| ≥ 10 points (PrismOS convention). Per-criterion gaps (team vs agreeing-model mean) use the existing 1.5 threshold (data/constants.ts:99, already a PrismOS convention).
  - AI raters stored before this change show as "Not in jury: model not recorded", with an action to set the model.
  - The scoring prompt drops the team's PRISM score, Ps, Pc and Pt, keeps the project facts, and asks for neither Ps nor a total.
- Data:
  - PrismRater: `model: z.string().trim().min(1).max(80).optional()`. Optional in Zod so old records parse; the form requires it for 'ai-generated'.
  - Evaluations with AI raters get human-only calculations on load (P-02 re-derivation). Jury results are derived, not stored. No migration (JSON column); JSON export carries `model`.
- UI (modules/prism/ui):
  - AddAiRaterModal: required "Model" input with a datalist of Claude, Gemini, Perplexity Pro, DeepSeek and ChatGPT (N13); default rater name "<Model> run <n>".
  - Group tab: an "AI jury" card replaces "Human vs AI Comparison" (GroupScoringPanel.tsx:295-342). It holds:
    - a ChartFrame dot plot on a numeric total-score axis, domain floor10(min − 5) to ceil10(max + 5), always including 65; computed title, e.g. "AI Consensus 63.9, 4.2 Above the Team" or "No AI Consensus: Models 14 Points Apart"; agreeing models gray (--viz-context), consensus line and team dot --viz-emphasis, out-of-band models --viz-warning plus the text "Outside band"; ReferenceLine at 65 (P-07);
    - a table: Model, Total, Ps (PRISM estimate), In band (Yes/No), Stated SD (P-04), Pasted (P-05); rows for Consensus, Spread, Team, Gap.
  - DebateZonePanel becomes "Team vs AI consensus" per criterion, values to 1 decimal, "Gap" instead of "sigma". The Consensus Quality σ list (GroupScoringPanel.tsx:197-247) uses humans only. The "do NOT average" sentence goes; the code enforces it.
  - Project PRISM card: an "AI consensus 63.9" row when a consensus exists; the one-pager gets the same row (G- places it). Neither appears in the gate review form.
- Checks:
  - Unit: human 8 + AI 4 gives 80.0 and 75.1 (today 60.0 and 48.9).
  - Unit (jury, CORE Table 2 means as runs: Claude 62.5, Gemini 67.5, Perplexity Pro 61.8, DeepSeek 72.5, ChatGPT 63.8): median 63.8, 4 agree, consensus 63.9, DeepSeek outside, as Cooper notes in N13. Also: 2 models 10 apart gives no consensus; 1 model, no jury; 2 runs of one model count once; a rater with no model is excluded.
  - Unit: the proj-hffr-pa6 prompt has no "PRISM Total Score", "Pc (" or "Pt (" line and no Ps request (today it has all).
  - Component (vitest-axe): the 5-model jury card shows "Outside band" for DeepSeek and 63.9; AddAiRaterModal blocks Save with no model.
  - e2e: on the proj-hffr-pa6 Group tab, paste outputs for Claude and Gemini; the jury card shows a consensus; the project page Ps still reads 69%.
- Depends on: P-02; P-13; G- (one-pager row; gate review takes no AI field).
- Effort: L.

### P-04. AI-PRISM-style output: factor SDs, bear case, risk register, next steps
- Tier: 2
- Source: Cooper C7 (N2 Table 7, N3 Table 8, N13). Cooper & Brem 2026 Table 1 (N3): tool 13, Risk Registry, a "risk log with likelihood, impact, & required mitigating actions"; tool 15, AI-PRISM, with strengths, weaknesses, risks, recommendations and a bear case.
- Today: the prompt asks in prose for scores, reasoning, a total, Ps, strengths, weaknesses and a gate action (lib/prompt-generator.ts:300-372), but its JSON schema holds only scores and reasoning (:372-433; AiScoresJsonSchema types/prism-evaluation.ts:198-201). AddAiRaterModal parses `reasoning` and discards it (AddAiRaterModal.tsx:206-212). Nothing captures an SD, bear case, risk register or next steps.
- Change:
  - The prompt JSON gains `factorSd` (per criterion, 0-10), `totalSd` (0-100), `strengths`, `weaknesses`, `bearCase`, `risks` [{risk, likelihood, impact, mitigation}], `nextSteps`, `recommendation`. The prompt calls the SDs the model's own uncertainty estimate (N13).
  - Lenient parse: scores stay required; each optional section validates on its own, and an invalid one is dropped and named in the parse status. Any `ps`, `probability`, `totalScore` or `tps` key is stripped; PrismOS computes total and Ps.
  - Shown in the jury table's expandable row: factor score ± stated SD, sub-factor reasoning, strengths, weaknesses, bear case, a risk register table, next steps, recommendation. Never near gate decision controls.
- Data: `AiRunOutputSchema` in modules/projects/model (beside `AiRunSchema`, since the projects model sits above prism in the module order; the paste parser `parseAiRunOutput` is in modules/prism/model), stored at `rater.aiRun.output` (P-05). Strings ≤ 4,000 chars; lists ≤ 10, risks ≤ 20. Likelihood and impact `z.enum(['low','medium','high'])`: Cooper names no scale, so 3 levels is a PrismOS convention. No migration; JSON export carries it.
- UI: expandable jury row (P-03); risk levels written as text.
- Checks:
  - Unit: a Table 8-shaped JSON keeps every section (today dropped); `"ps": 99` changes no stored or shown value; a bad `risks` entry drops only `risks` and names it.
  - Component (vitest-axe): the expanded row shows the bear case and the risk table, and opens by keyboard.
- Depends on: P-03; P-05.
- Effort: M.

### P-05. AI audit trail: model, prompt version, input snapshot; the AI never votes
- Tier: 2
- Source: Cooper C9: N14 ("build governance and audit trails before extending AI's decision rights", reporter's paraphrase); N1 (the "AI gatekeeper" never has a vote).
- Today: an AI rater stores only id, name, type and scoredAt; the pasted text is thrown away (AddAiRaterModal.tsx:206-212). The prompt has no version, and PromptGeneratorModal copies `generatePrismPrompt(project)` and keeps nothing (components/prism/PromptGeneratorModal.tsx:50-54).
- Change:
  - `PRISM_PROMPT_VERSION = 'prism-score/2'`, printed in the prompt header (P-04 made it 'prism-score/3').
  - On Copy, store a prompt record on the current evaluation. Keep every prompt a rater references plus one latest unanswered prompt; a new copy replaces that one.
  - AddAiRaterModal gets an "Answers prompt" select (default: latest unanswered; "None" for manual entry). Saving stores `aiRun`, read-only after save; the rater can still be deleted.
  - The AI never votes: calculations are human-only (P-03), and gate reviews carry no AI field (G-).
- Data:
  - Rater `aiRun` (optional): `source` ('paste' | 'manual'), `promptId` and `promptVersion` (nullable), `pastedAt`, `rawOutput` (≤ 50,000 chars), `output` (P-04, optional).
  - Evaluation `prompts` (default []): `{id, kind: 'prism-score', version, text ≤ 60,000 chars, copiedAt}`. No migration (JSON column).
  - Storage risk: the localStorage quota already breaks large imports (pre-launch F1). The caps and retention rule bound growth; a store test asserts the flagship with 5 runs serializes under 1 MB.
- UI: jury table "Pasted" column (date); the expanded row offers "View prompt" and "View pasted output" (read-only dialogs with a copy button).
- Checks:
  - Unit: `addPrismRaterWithScores` keeps `aiRun.rawOutput` and `promptVersion` (today Zod strips them); two copies without a paste leave one unanswered prompt; a referenced prompt survives later copies.
  - Component (vitest-axe): "View prompt" shows the stored snapshot.
  - e2e: copy, paste an output, reload; "View prompt" shows the same text with its version (now 'prism-score/4', after P-14).
- Depends on: P-03; X- (columns and a migration only if evaluations ever become tables).
- Effort: M.

### P-06. Stage 1 prompt pack with a team review between steps
- Tier: 2
- Source: Cooper C10. Cooper & Brem Jun 2026 Table 1 (N3): 3 Market Assessment, 5 Technical Assessment, 6 Source of Supply, 7 Voice of the Customer. "After each task is completed, the agent pauses and awaits the team's review and challenges before proceeding to the next task". VoC results "must be verified by humans".
- Today: only `generatePrismPrompt` has a UI caller (PromptGeneratorModal.tsx:50); `generatePortfolioAnalysisPrompt` (lib/prompt-generator.ts:438) and `generateGateReviewPrompt` (:564) have none. The dialog hard-codes terminal styling and "PRISM PROMPT ENGINE v1.0" (PromptGeneratorModal.tsx:63-71).
- Change:
  - Pure builders in modules/prism/model/prompt-pack.ts for 4 steps: Market, Customer voice, Technical, Supply. Each quotes its Table 1 task, asks for sources and ends "Stop after this task." Customer voice output must be marked simulated until checked with real customers.
  - The prompt dialog gets tabs "PRISM score" and "Stage 1 research". Research is a 4-step stepper: copy the step's prompt, paste the AI answer, edit it into "Reviewed findings", tick "Reviewed by the team". The tick unlocks the next step, whose prompt includes the earlier reviewed findings.
  - With findings present, the PRISM score prompt adds a "Stage 1 evidence" section; P-05's snapshot keeps it. No Gate 1 screen (its eight criteria are unpublished).
  - Restyle the dialog with tokens; drop "PROMPT ENGINE v1.0".
- Data: optional evaluation field `stage1`, per step `{pasted ≤ 20,000 chars, reviewed ≤ 20,000 chars, reviewedAt | null}`. No migration (JSON column).
- UI: "Stage 1 research" tab in the prompt dialog (modules/prism/ui).
- Checks:
  - Unit: each builder contains its Table 1 task and "Stop after this task"; step 2 contains step 1's reviewed text; Customer voice contains the verification line; the PRISM prompt includes the evidence section when findings exist.
  - Component (vitest-axe): step 2's Copy stays disabled until step 1 is ticked; the flow works by keyboard.
- Depends on: P-03 (prompt changes); P-05.
- Effort: M.
- Status: done (wave B31). The Table 1 descriptions are quoted from the Jun 2026 PDF (`docs/research/sources/cooper-brem-2026-stage-gate-agentic-reinventing-npd.md`). The step catalogue and the `stage1` schema are in `modules/projects/model/stage1-research.ts` (the evaluation owns the field); `generateStage1Prompt` is in `modules/prism/model/prompt-pack.ts`, and `formatReviewedFindings` in `prompt-generator.ts` feeds both a step's prompt (earlier steps only) and the PRISM prompt's "STAGE 1 EVIDENCE" section; the PRISM prompt became `prism-score/5` (`prism-score/6` since 2026-12-15, which says the Ps table is fitted to Cooper's published examples). A step counts only while every step before it is ticked and has text (the panel locks the steps after an unticked one), and customer voice findings keep a "simulated by AI, not yet checked with real customers" mark wherever they go. Review dates are the team's calendar day (`formatDate`). Reviewed findings are capped at 10,000 characters, not the 20,000 written above, so four of them and the longest project brief fit P-05's 60,000-character kept prompt; a test checks it. AI answers stay at 20,000. The dialog (`PromptGeneratorModal`) has "PRISM score" and "Stage 1 research" tabs in theme tokens; `Stage1ResearchPanel` lists the four steps, each with Copy prompt, AI answer, Reviewed findings and "Reviewed by the team". Editing ticked findings re-dates the tick, emptying them takes it off, and un-ticking a step locks the later ones without clearing them. Findings save as they are typed through `saveStage1Finding`, without recalculating or re-dating the evaluation; a text over its cap is refused with a toast (the fields have no maxLength, which would cut a paste silently). AI-adoption projects have no PRISM dialog, so no Stage 1 steps. The terminal styling is gone; "PROMPT ENGINE v1.0" was already removed.

### P-07. 65-point gate line and one cut-off in the prompt
- Tier: 1
- Source: Cooper C14; CORE: "the 65-out-of-100 cut-off typically used at the gate meetings" (N13).
- Today:
  - No chart has a total-score axis: the map's x axis is Ps (PortfolioBubbleChart.tsx:264-279); impact and radar are per criterion.
  - The prompt uses four bands of its own, 75/60/45, each tied to a gate action (lib/prompt-generator.ts:353-356). The Gate 3 key question asks "Ps ≥ 60%?" (:87).
  - Ps bands: PsDisplay ≥60 / ≥40 (components/prism/PsDisplay.tsx:20-48), High Risk < 40 (PortfolioKpiCards.tsx:80), threshold 50 (portfolio-analytics.ts:390-433).
- Change:
  - `PRISM_GATE_CUTOFF = 65` in modules/prism/model with an @see to CORE.
  - ReferenceLine at 65 on the AI jury dot plot (P-03), the only total-score axis; any future total-score chart uses the constant.
  - The prompt's bands become one sentence stating Cooper's 65 cut-off, with no score-to-action mapping. Gate 3 question: "Is the PRISM score at or above 65?"
  - The Ps bands stay, each JSDoc'd "PrismOS convention, Ps scale".
- Data: none.
- UI: the 65 line on the jury plot.
- Checks:
  - Unit: the prompt contains 65 and none of "75–100", "60–74", "45–59" (today all three); GATE_KEY_QUESTIONS[3] mentions 65.
  - Component: the jury chart renders a reference line at x = 65.
- Depends on: P-03.
- Effort: S.

### P-08. One Ps disclaimer and two named Ps
- Tier: 1
- Source: UI K2, K3; AGENTS.md disclaimer sentence.
- Today:
  - The exact sentence is `PS_DISCLAIMER` (lib/prompt-generator.ts:22-23), used only by PortfolioBubbleChart.tsx:24.
  - Other wording in ProjectDetailView.tsx:777, PsDisplay.tsx:101 ("Estimated Ps — conversion algorithm approximated from…"), GateOnePager.tsx:219, components/settings/AboutTab.tsx:56-61, PrismCalculator.tsx:90-92, GroupScoringPanel and CITATIONS.ps (components/shared/CitationLink.tsx:108-115).
  - One project shows "Ps (Probability of Success)" 69% (ProjectDetailView.tsx:769,774) and "Ps = Pc x Pt (overall success)" 0.5600 (components/financials/FinancialsForm.tsx:294-300; EcvFormulaReference.tsx:139).
- Change:
  - `PS_DISCLAIMER` moves to modules/prism/model and is rendered verbatim wherever PRISM Ps shows: PsDisplay, the project Ps card, GroupScoringPanel and the jury card, GateOnePager, AboutTab, PrismCalculator, PortfolioBubbleChart, and the "Average Ps" tile through CITATIONS.ps.
  - `PS_PRISM_LABEL = 'Ps (PRISM estimate)'` on the project card, PsDisplay header (:82-84), grid header, one-pager, map axis and tooltip, dashboard tile ("Average Ps (PRISM estimate)") and jury table.
  - `PS_PC_PT_LABEL = 'Ps (Pc × Pt)'` in the financials model, used by FinancialsForm and EcvFormulaReference.
- Data: none.
- UI: labels and disclaimer only.
- Checks:
  - Unit scan: no .tsx file contains "validation data (Cooper" or "approximated from" (today 6 fail).
  - Component (vitest-axe): PsDisplay shows the exact AGENTS.md sentence; the project Ps card reads "Ps (PRISM estimate)"; FinancialsForm reads "Ps (Pc × Pt)".
  - e2e: proj-hffr-pa6 shows "Ps (PRISM estimate)" with the full disclaimer; its /financials page shows "Ps (Pc × Pt)".
- Depends on: ADR-0001 move; U- K1 (the tour names the tile).
- Effort: S.

### P-09. Ps model documentation: the 2026 gap and provenance, with no code change
- Tier: 2
- Source: owner decision 2026-12-09 (no change to DEFAULT_PS_MODEL; document the 2026 gap); Cooper C12; Ps analysis (R0 adopted, R1 and R3 rejected, R2 not recommended, R4 optional); UI K5.
- Today:
  - DEFAULT_PS_MODEL (data/constants.ts:61-86) is an 11-point lookup. Its JSDoc (:24-60) does not say which 8 are published and which 3 are extrapolated.
  - Settings shows only a badge, "Lookup Table (11 points + 2 anchors)" (components/settings/settings-constants.ts:13-17; PortfolioSettingsTab.tsx:198-205).
  - Methodology says "scores each criterion 0-10" (data/methodology-frameworks.ts:68), but the app scores 1-10; its notes (:81) do not mention 2026.
  - Analysis: the 18 unique pre-2026 points fit Ps = 1.2125 × score − 21.55 (±0.08), and the default matches them within 1.22. Cooper's 2026 examples (N2, N3) sit far above: 71.26 → 80.3% (default 64.89%, residual −15.4) and 74.88 → 86.7% (default 69.14%, residual −17.6). Weights differ by project type and the algorithm is "not shown" (N13).
- Change:
  - DEFAULT_PS_MODEL unchanged; a snapshot test pins it.
  - JSDoc marks published vs extrapolated points and records the 2025 line and the 2026 gap, with @see N2, N3, N13 (also satisfies the CitationLink drift test).
  - Settings label "Lookup table: 8 published points, 3 extrapolated" with a CitationLink; CITATIONS.ps gains a row for the 2026 examples.
  - Methodology PRISM entry gets one paragraph: the default reproduces Cooper's 2025 data; his 2026 AI-PRISM examples report about 15-18 points more Ps at the same score; the conversion and the project-type weights are undisclosed; Ps is a relative index. Same edit fixes "0-10" to "1-10" (K5).
- Data: none. If R4 is approved, one lookup point is added and P-02's composition step re-derives stored Ps.
- UI: the Settings Ps card; methodology text.
- Checks:
  - Unit: the methodology entry contains "1-10" and the 2026 paragraph (fails today); the DEFAULT_PS_MODEL snapshot.
  - Component (vitest-axe): the Settings card shows the new label and a citation link (today the old badge).
- Built (backlog wave B2), where it differs from the above:
  - "1-10" was already fixed; the 2026 paragraph is new.
  - The JSDoc names each point's source from the report 14 addendum: 72 → 66 is raters RW and AMB (ROB scored 71 → 65), and the kHUB post is dated Feb 2025, not 2024. financial-calculator.ts still cites it as 2024; that is left for the next list.
  - The 2026 titles are cited by their subtitles (report 30 has them in full) to keep the trademark out of the code.
  - The Settings card's citation carries `PS_DISCLAIMER` as its first note, as the Average Ps tile does.
  - A unit test pins the 2026 gap: the default gives 64.89 at 71.26 and 69.14 at 74.88.
- Depends on: P-08 (CITATIONS.ps); P-12 (the report 14 addendum it cites).
- Effort: S.

### P-10. Scoring buttons: one tab stop, arrow keys, readable anchors
- Tier: 1
- Source: UI C6, D3.
- Today:
  - ScoreButtonGroup claims radio roles, but every button is a tab stop and arrows do nothing (components/shared/ScoreButtonGroup.tsx:33-55): about 200 tab stops with every criterion open, 22 Tabs to the first score (UI C6).
  - Anchors are 10 px uppercase, 0.14em tracking, justify-between with no gap, and the high anchor is not right-aligned (components/prism/PrismScoringForm.tsx:239-242). An Info tooltip repeats the text and is not focusable (:208-225). AddAiRaterModal.tsx:500-503 copies the style.
- Change:
  - ScoreButtonGroup (shared/ui) becomes `role="toolbar"` with `aria-pressed` toggle buttons and a roving tabindex: one tab stop.
  - Keys: arrows move focus only, so stepping never saves a score; Home/End jump to 1/10; Enter or Space sets the focused score; digits 1-9 set that score and 0 sets 10 (in the 1-10 range; S-10 defines the keys for 0-10). No auto-advance.
  - A shared `ScoreAnchors`: text-xs, sentence case, gap-4, high anchor right-aligned. The tooltip goes. Used by PrismScoringForm, the AddAiRaterModal manual tab and the calculator (P-11).
- Data: none.
- UI: PRISM scoring page; manual tab of the AI dialog.
- Checks:
  - Component: exactly one button has tabIndex 0; ArrowRight moves focus without calling onChange; Enter calls `onChange(n)`; "0" calls `onChange(10)`. Update the role assertion at ScoreButtonGroup.test.tsx:47.
  - Component (vitest-axe): anchors have no uppercase class; no tooltip trigger remains.
  - e2e: on /pipeline/proj-hffr-pa6/prism, one Tab moves from one sub-factor's group to the next; ArrowRight then Enter changes the score and the total updates.
- Depends on: P-13.
- Effort: M.

### P-11. Methodology calculator reuses the scoring controls
- Tier: 2
- Source: UI C8, D15.
- Today (components/methodology/calculators/PrismCalculator.tsx):
  - Its own row of 8×8 buttons (:132-146), its own copy of the criterion math (:30-40), and every score prefilled at 5 (:16-27).
  - Guidance text-slate-400 at 2.63:1 (:128,148). A hard-coded `bg-white border-slate-200` card (:81) stays white in dark and sits inside the CalculatorSection Card (CalculatorSection.tsx:50-54).
  - Ps tone by color only (:59-60,87); literal disclaimer (:90-92).
  - Accordion items are overflow-hidden (:103) and AccordionTrigger has no focus-visible style (components/ui/accordion.tsx:22-35); 6 of 7 triggers show no focus in dark. At 375 px the page is 534 px wide.
- Change:
  - Use ScoreButtonGroup and ScoreAnchors (P-10); compute through modules/prism/model; delete `computeCriterionScore`.
  - Ps tone with icon and word, as PsDisplay; `PS_DISCLAIMER`; label "Ps (PRISM estimate)".
  - Remove the inner card; use tokens (bg-card, border-border, text-muted-foreground).
  - AccordionTrigger (shared/ui) gains `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset`; all 7 uses benefit.
  - Keep the 5s prefill: a what-if tool that is always 7 of 7, so P-02 does not apply.
- Data: none.
- UI: /methodology/prism.
- Checks:
  - Component (vitest-axe, a criterion expanded): no color-contrast violations (today 6); the calculator renders ScoreButtonGroup.
  - e2e: at 375 px the page's scrollWidth is at most 375; in dark, a focused trigger shows a ring.
- Depends on: P-10; P-08.
- Effort: M.
- Status: done (wave B11). The calculator scores one what-if rater through `calculateAllPrism`, with `ScoreButtonGroup` and `ScoreAnchors`, the Ps band from PsDisplay's `getPsTone` (icon and word), `PS_PRISM_LABEL` and `PS_DISCLAIMER`, and theme tokens with no inner card. AccordionTrigger has a focus ring. An e2e checks contrast in both themes (6 violations in light and 8 in dark before), the ring in dark, and 375 px reflow, which U-10 had already fixed.

### P-12. Research docs: report 30, corrections to reports 14 and 19, wiki updates
- Tier: 1, first: the other specs cite report 30, and the research exists only outside the repo until it lands
- Source: owner decision (research-doc updates); Cooper report N1-N36; Ps analysis; AGENTS.md research-ingest steps.
- Today:
  - Reports 01-29 exist; report 09 is gitignored (.gitignore:33) and absent.
  - Report 19 says PRISM is unchanged with "No new data points" (docs/research/19-cooper-publications-2024-2026.md:11,202-203,317).
  - Report 14 labels rows "2024 AIPRISM", but the source is the 28 Feb 2025 kHUB post, and it counts Robo-Crop ROB, LEC and RW, which repeat Project XXX (docs/research/14-ps-reconstruction.md:76-89).
  - docs/research/wiki/prism-scoring.md repeats those rows (:130-150) and recommends "AI-PRISM: 10 runs" and "Hybrid: Combine human and AI scores" (:156-158); CORE contradicts both (N13).
  - docs/research/wiki/vbs-scorecard.md gives a 3/4/3 structure, says item weights are unpublished, and suggests equal weights. Cooper's 2023 EMR paper (checked in its text) publishes: Strategy 0.50/0.50; Reward NPV 0.50, PI 0.50; Win 0.307, 0.234, 0.200, 0.136, 0.062, 0.060; total = 10 × cube root of (S × R × W), so a zero on any factor gives zero; example minimum 60.
- Change (AGENTS.md ingest steps):
  1. Source summaries in docs/research/sources/ for the fully read new sources; PDFs listed in sources/pdfs/INVENTORY.md and kept gitignored.
  2. New docs/research/30-cooper-ai-era-2024-2026.md: the N1-N36 inventory; what changed for PRISM (CORE, AI-PRISM outputs, the 65 cut-off, the 2026 Ps examples, project-type weights); corrections; a candidate-to-spec map (C1→P-03, C7→P-04, C9→P-05, C10→P-06, C12→P-09, C14→P-07).
  3. Report 19: append "Corrections (2026-12-09)": new 2026 data points exist, weights now differ by project type, link to report 30.
  4. Report 14: append an addendum: the 18-point dataset and the 2025 line; the default's fit (within 1.22); the 2026 residuals; why R0 was kept and the R4 option; both corrections.
  5. wiki/prism-scoring.md: the Ps gap and provenance; remove the duplicate rows; replace the protocols with the CORE multi-model jury as a second opinion that never enters the team score; add project-type weights to the undisclosed list; status rows for P-03 to P-07.
  6. Rewrite wiki/vbs-scorecard.md to the 2023 published structure, weights and cube-root total; note the 2025 12-item version's weights are unpublished.
  7. index.md lists the new files; log.md gets `## [2026-12-09] ingest | Cooper AI-era sources (36); corrections to 14 and 19`.
  8. Before any commit, `git status --short docs/research` shows no 09-* file. Report 09 is never staged.
- Data: none.
- UI: none.
- Checks: a doc test that every path in index.md exists and report 30 is listed (fails today); a grep finds no "Combine human and AI scores" in the wiki (it matches the bold `**Hybrid**:` line today); the git-status check for 09.
- Depends on: none. The S- spec's VBS feature depends on step 6.
- Effort: M.

### P-13. Remove the pending-score buffer (PERF-4, PRISM half)
- Tier: 0 (prerequisite for P-02, P-03 and P-10, which edit the same hook)
- Source: PERF-4.
- Today (use-prism-scoring-session.ts): `handleScoreChange` stores each score in `pendingScores` (:64-71,122-131); a memo runs `structuredClone` and `calculateAllPrism` (:98-106); a 250 ms effect writes the store (:133-151) and an unmount flush writes again (:153-161). The store write then waits another 750 ms (store/prism-project-write.ts:10,113-125). Each click triggers a second 48-85 ms task about 300 ms later, a long task in 14 of 25 clicks.
- Change: `handleScoreChange` calls `updatePrismRaterScoresBatch` directly; delete :64-71, :86-106 and :133-161. The 750 ms DAL queue is the only write buffer.
- Data: none.
- UI: no visible change; one render per click.
- Checks:
  - Hook test: after a click the store holds the score without advancing timers (today needs 250 ms).
  - Profiler test: 1 commit per click (today 2). Rewrite the buffered-write cases in use-prism-scoring-session.test.tsx.
- Depends on: ADR-0001 move.
- Effort: S.

### P-14. PRISM sub-factors in Cooper's wording
- Tier: 2 (owner decision 2026-12-09: a roadmap item, built in a later wave)
- Source: P-12 finding (CORE kHUB Table 1, report 30); docs/research/wiki/prism-scoring.md, "Complete Sub-Factor Reference"; owner check-in 2026-12-09.
- Today:
  - modules/prism/model/prism-criteria.ts carries Cooper's criterion and sub-factor weights, but none of the 20 sub-factor names is Cooper's text.
  - In four criteria the weight sits on a different idea. LMS1-3 are "Distribution & sales force fit", "Brand & reputation leverage" and "Customer relationship leverage"; Cooper's are "Fit with current distribution channels" (4.0), "Leverages marketing strengths & competencies" and "Compatibility with current marketing strategies". LTS1 "Technology & expertise fit" (4.0) is Cooper's "Compatibility with existing manufacturing facilities" (4.0); LTS2 "Manufacturing/ops synergy" is "Fit with current engineering and R&D resources". CNL2 "Customer willingness to pay" and CNL3 "Urgency of need" are "Clarity of need in the market" and "Size of customer base with this need". EF1 "Regulatory/sustainability fit" and EF2 "Macro trend alignment" are "Minimal potential regulatory hurdles" and "Time and costs for approvals expected to be low".
  - Product Advantage, Market Attractiveness and Technical Feasibility differ in words, not meaning.
- Change:
  - Rename the 20 sub-factors to Cooper's wording and rewrite their `lowGuidance` and `highGuidance` to match; ids and weights stay. The scoring form, the methodology PRISM calculator, the AI-rater modal and the AI prompt (modules/prism/model/prompt-generator.ts) all read PRISM_CRITERIA, so they follow.
  - Re-score the demo evaluations on the sub-factors whose meaning moved (LMS, LTS, CNL, EF), with a note per project in the demo file saying why each score is what it is.
  - Stored evaluations keep their numbers. Each PrismEvaluation gains `criteriaVersion` (exactOptional; absent means the wording before this change); an evaluation without it shows "Earlier wording" beside its date on the scoring page, and new evaluations store version 2.
- Data: `criteriaVersion` on PrismEvaluation (X-03 recipe: codec, DB column, contract test).
- UI: Cooper's sub-factor names wherever sub-factors are scored or listed; an "Earlier wording" marker on older evaluations.
- Checks:
  - Unit: the 20 names equal Cooper's wording, copied from the wiki into the test (fails today for all 20).
  - Unit: weights unchanged (the existing weight tests and the Robo-Picker ECV fixture still pass).
  - Unit: an evaluation without `criteriaVersion` shows "Earlier wording"; a new one stores 2 (fails today).
  - The demo totals that P-02's check pins (flagship 74.4 and 68.5) change only if its re-scored sub-factors move; update those fixtures in the same change and record the new numbers.
- Depends on: P-02 (done), P-03 (the jury prompt uses the names).
- Effort: M.
- Status: done (wave B18). The 20 sub-factors carry Cooper's names, with guidance rewritten to match; ids and weights are unchanged, and `PRISM_PROMPT_VERSION` is `prism-score/4`. `criteriaVersion` sits on each PrismEvaluation (`PRISM_CRITERIA_VERSION`, 2 for Cooper's wording). Evaluations are stored as JSON in the projects' `prismEvaluations` column, so there is no new DB column or migration; a DAL contract test round-trips the field and its absence. A new evaluation stores 2, and so does an older one when it gets its first scores; a scored evaluation without it shows an "Earlier wording" badge and the day it last changed in the total-score card. Scoring more of it keeps the badge, since it then mixes both wordings. The demo keeps every criterion score and spreads the LMS, CNL and EF sub-factors around it per project, with a note in the demo files (`composition/demo/demo-scores.ts` holds the shared helper), so every demo total and Ps is unchanged (the flagship stays 74.4 and 68.5). LTS keeps one score per criterion, since its old guidance already described Cooper's three sub-factors, and Robo-Crop stays uniform because Cooper publishes its evaluators' criterion scores only.

## Open questions for the owner
1. Add the R4 knot (66.4, 59.0) to DEFAULT_PS_MODEL? It is an observed 2025 point the table misses by 1.22. **Default: no.** This keeps your no-change decision; report 14's addendum records the option.
2. Ship the flagship (proj-hffr-pa6) with a sample 3-model jury (Claude, Perplexity Pro, DeepSeek, the trio CORE averages, N13), so a first-time visitor sees P-03 without pasting? **Default: yes.** Raters are named "Sample run (<model>)". No demo score changes, since AI raters no longer count.
3. Jury thresholds: agreement band 5 points around the median model, team-gap flag 10 points, both PrismOS conventions. **Default: yes, as named constants stated in the methodology text.** With CORE's Table 2 means, the band excludes only DeepSeek, which matches Cooper's own note.
