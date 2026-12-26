# Glossary

Terms as Pippin uses them. Formulas are in `docs/reference/prism-formulas.md`; the code in the modules' `model/` folders is the source of truth.

## Terms the screens define

One plain sentence each. `shared/lib/terms.ts` holds the same text, `Term` and `TermText` (`shared/components/Term.tsx`) open it beside the word, and `/methodology` lists it; a test keeps the two in step.

- **PRISM**: Cooper's scorecard for a new product: 7 criteria and 20 questions, each scored 1 to 10, that add up to a score out of 100.
- **ECV**: Expected commercial value: what a project is worth on average, counting the chance that it fails and the money still to be spent.
- **PI**: Productivity index: the ECV divided by the investment still to be made, used to rank projects for funding.
- **Ps**: Probability of success: the chance that a project succeeds both technically and in the market.
- **Chance of a gain**: How likely the project is to earn more than it still costs, from the chance of each stage, the payoff and the costs on its Financials page; the PRISM score plays no part.
- **Ps (PRISM estimate)**: The chance of success read from the PRISM score alone, set against examples Cooper published; the chances, payoff and costs on the Financials page play no part.
- **NPVI**: New Product Vitality Index: the share of a year's sales that comes from products launched in the last few years.
- **TRL**: Technology Readiness Level: how proven the technology is, from 1 (basic principles) to 9 (proven in use).
- **MRL**: Manufacturing Readiness Level: how ready production is, from 1 (basic needs known) to 10 (full-rate production).
- **VBS**: Value-Based Scorecard: Cooper and Sommer's ten items on strategy, reward and the odds of winning, scored out of 100.
- **LCA**: Life cycle assessment: a study of a product's effects on the environment from raw material to disposal.
- **Red flag**: A project raised for attention between two gates because its plan no longer holds.
- **Premortem**: A meeting that supposes the project has already failed, where each person writes down why before anyone speaks.
- **Incremental**: A modification, a cost reduction or a line extension of a product you already sell.
- **Adjacent**: A product line that is new to your company, in a market or a technology close to what you know.
- **Transformational**: A product that takes your company into a new market with a new technology.
- **Radical**: A product that is new to the world, for a market that does not exist yet.

## Process

- **Stage**: where a project's work is: discovery, scoping, business-case, development, testing, launch, post-launch (`StageGateStage` in `modules/projects/model/prism-project.ts`).
- **Gate**: the decision point before a stage, numbered 1 to 5 as in the full process. A project's `gateNumber` is the last gate passed, the one that opened its current stage (discovery is Gate 1), and picks its ECV formula, except in Testing and from Launch on, where the formula follows the stage (`ecvGate`). Each variant's gates and stage-to-gate map live in `modules/projects/model/stage-gate-map.ts`. A stage or variant change moves the gate (`settleProject` in `modules/projects/model/project-lifecycle.ts`); otherwise the stored gate stands.
- **Stage-gate process**: Cooper's idea-to-launch process. "Stage-Gate" is a registered trademark, so write it lowercase in UI copy.
- **Gate review**: a recorded decision at the gate that closes the project's stage: go, conditional go, kill, hold or recycle (`modules/gates/model/gate-review.ts`). The decision moves the project (`modules/gates/model/decision-outcome.ts`).
- **Must-meet, should-meet**: a gate's own criteria, set per gate in Settings. A must-meet is Yes or No, and a Go needs every one at Yes; a should-meet scores 1 to 10, or takes Yes or No when it states a threshold such as "MRL ≥ 4", and never blocks (`modules/gates/model/gate-criteria.ts`).
- **Recycle**: send a project back to an earlier stage.
- **Conditional Go**: a Go subject to conditions, each with an owner and a due date (`modules/gates/model/gate-conditions.ts`). The next Go needs each open condition met or restated.
- **Gate monitor**: signals between gates that advise a gate review, such as ECV drifting from the plan agreed at the last Go, a stage over its estimate, or a gate date passed (`modules/gates/model/gate-monitor.ts`). They decide nothing. The project page, the gate review form and the one-pager show them in one list, with the budget, failed trials and untested assumptions.
- **Process variant** (`processVariant`): full (gates 1-5), lite (3: gates 1, 3, 5), xpress (2: gates 1, 3), td (technology development, 4: gates 1-4) or rapid (AI adoption, 4: gates 1-4). Gate criteria differ per variant (`modules/prism/model/canvas-validation.ts`; RAPID's are fixed in `modules/gates/model/rapid-criteria.ts`).
- **Track** (`trackType`): commercial, technology-development or ai-adoption. An AI-adoption project runs on RAPID, and only it does (`trackFitsVariant`).
- **RAPID**: Cooper's process for adopting an AI tool (Roadmap for AI Procurement, Implementation, and Deployment): four stages (Due Diligence and Business Case, Acquisition and Testing, Pilot, Scale to Production) and four gates. RAPID reuses the stored stages under its own names (`getStageLabel`). An AI-adoption project has no ECV or PI (`deriveFinancials`), and the product charts leave it out (`isProductProject`).
- **SPARK**: Cooper's go/kill scorecard for AI-adoption projects (2025): seven criteria scored 0-10, weighted 2.0, 2.0, 1.5, 1.5, 1.0, 1.0 and 1.0, totalled out of 100; 65 or above is positive (`modules/strategy/model/spark.ts`). It scores an AI-adoption project in place of PRISM.
- **Status**: active, on-hold, red-flag (escalated between gates), killed, completed. Killing or completing records the date, and leaving that status clears it.
- **Kill reason**: why a project was killed: technical, market, priorities, licensed out or spun out (`killReason`). Every Kill at a gate or by its button asks for it; a project killed before that, or by a CSV, has none. The last two mean it goes on elsewhere, so no kill rate counts it as a kill (`wentElsewhere` in `modules/projects/model/project-lifecycle.ts`). The project's reason can change later; the review keeps the meeting's.
- **Open project**: any project not killed or completed, so on-hold and red-flag count (`isActiveProject` in `modules/projects/model/project-lifecycle.ts`). Every "open" count, chart and optimizer uses this one rule. On screen, "Active" is only the status of that name.
- **TRL**: Technology Readiness Level, a number from 1 to 9.
- **Canvas / charter**: the project brief and charter, checked for completeness at each gate.

## PRISM scoring

- **PRISM**: Cooper's scorecard for predicting new-product success: 7 criteria and 20 sub-factors (`modules/prism/model/prism-criteria.ts`).
- **Evaluation**: one scoring session on a project. It has raters, and each rater scores every sub-factor out of 10 with discrete buttons, never a slider.
- **Debate zone**: a criterion where raters disagree (σ above 1.5, a Pippin convention). It goes on the discussion agenda.
- **PRISM score**: the weighted total, from 0 to 100.
- **AI jury**: AI-PRISM runs from several models, one vote per model, compared with the team and never averaged into its score. The **consensus** is the mean of 2 or more models less than 5 points from the median model (Cooper's CORE, 2026); when they disagree there is none.

## Probabilities

- **Ps**: probability of overall success. PRISM scoring estimates it from the PRISM score (an approximation: Cooper has not published his algorithm). The financials derive it as `Pc × Pt`. Screens name the two "Ps (PRISM estimate)" and "Ps (Pc × Pt)".
- **Pc**: probability of commercial success, given technical success. An input to ECV. Never put Ps where Pc belongs: that is a 2× ECV error.
- **Pt**: probability of technical success, `Pd × Pv`.
- **Pd, Pv, Pf**: probability that development, validation and feasibility succeed.
- **Group estimate**: Cooper's modified Delphi for one of Pf, Pd, Pv or Pc: each person's estimate stays hidden until all are in, up to three rounds, and the average of the last one is the probability (`modules/financials/model/group-estimate.ts`). The project keeps who took part and each round's numbers without names, and the Financials page says a value came from a group only while the value stands.

## Value

- **S / PV**: present value of the project's cash flows at the discount rate.
- **C, V, D, F**: commercialization, validation, development and feasibility costs.
- **ECV**: Expected Commercial Value, the risk-adjusted value of the project. The formula depends on the gate. There is none at Gate 1 (`null`).
- **PI**: productivity index, `ECV / resourcesRemaining`. It ranks projects for funding.
- **resourcesRemaining**: the investment still to be made, not the total budget. In dollars it is worked out: the costs the gate's formula counts, less what each stage has spent (`costsAhead`). A cost nobody has entered counts as $0 and leaves the project unranked, until someone enters it, or enters 0. In person-days it is entered.
- **Chance of a gain**: how likely the project is to earn more than it still costs, from the endings the ECV averages over (`ecvOutcomes`). A good ECV can rest on a small chance of a large payoff.
- **NPVI**: New Product Vitality Index, the share of annual sales from products launched in the last N years.
- **Strategic buckets**: named targets for how the portfolio splits (for example 70% incremental). A project counts toward the bucket whose name matches its innovation type, and the actual share is its share of resources remaining (dollars or person-days, never summed). On-hold projects are left out.
- **Innovation type**: incremental, adjacent, transformational or radical.
- **Fuzzy pay-off (FPOM)**: real-option value from pessimistic, most-likely and optimistic NPVs (Collan et al., 2009).
- **Monte Carlo ECV**: ECV simulated over a range for each probability and the payoff, with costs fixed. It says how sure the average is, not how the project ends: that is the chance of a gain. Only summary statistics (P10, P50, P90 and others) are stored, and they count only for the numbers they ran on (`currentMonteCarlo`).

## Portfolio

- **Scenario**: a what-if selection of projects, read against a budget. One optimizer fits the selection to the budget, by PI (Cooper's method) or as the exact set with the highest ECV. Either way it funds only projects with an ECV above $0 and a cost in dollars, and names the rest with the reason.
- **Portfolio Map**: Cooper's risk-reward bubble diagram. Ps (PRISM estimate) runs across and the **value if it succeeds** up: the payoff less the costs still ahead, not weighed by its chance, so risk sits on one axis only. The lines, Ps 50% and the portfolio's median value, are Pippin conventions; Cooper prints none (`quadrantOf`, `rewardLine`).
- **Pearl, Oyster, Bread & Butter, White Elephant**: the map's quadrants: likely with a high reward, unlikely with a high one, likely with a low one, unlikely with a low one. A project with a negative ECV gets none of the four names.
- **Post-launch review**: projected versus actual results after launch, compared with the ECV the Gate 3 Go approved. It sets the project's hit-rate flag and actual launch date. An Initial review comes early; the Final review completes the project.
- **Risk register**: a project's risks, each with a category, likelihood, impact, owner, mitigation, review date and status, open or closed (`modules/projects/model/risk-register.ts`). It is stored on the project, shown on its page, on the gate review form (open High risks) and the one-pager (top 3), and across the portfolio as a heat map and a top-risks list.
- **Risk band**: likelihood × impact on a 3 × 3 grid, each level low 1, medium 2, high 3: High from 6, Medium at 3 or 4, Low below (`riskBand`). This is Pippin's convention, not Cooper's, and the band is never stored.
- **Assumption**: what must be true for a project to work, tested by a named gate (`modules/projects/model/assumptions.ts`), after McGrath and MacMillan's discovery-driven planning. It ends in an answer: held up, or proved wrong. It has no likelihood or impact and counts in no risk figure, blocks no Go and changes no number. The gate review form lists the untested ones due by its gate, and the review keeps what was known of them.
- **Sample data**: 11 specialty-materials projects seeded on first visit (`composition/demo/demo-materials.ts`). A second set, Cooper Case Studies (`composition/demo/demo-portfolio.ts`), loads from Settings → Data Management: Robo-Crop carries Cooper's published PRISM scores. Robo-Picker is the ECV fixture: $1,112,500 at Gate 3.

## Code

- **DAL**: data-access layer (`composition/data/dal.ts`), the only way slices load and save. localStorage mode is the default; DB mode (Drizzle and libsql) is experimental.
- **Slice**: one Zustand store module, in a module's `state/` folder.
- **Module**: a feature folder under `modules/`, with `model/`, `state/` and `ui/` (ADR 0001).
- **Settle**: apply the rules that hold after any project edit (`settleProject`).
