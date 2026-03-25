/**
 * Methodology framework definitions for the methodology hub.
 *
 * Each framework has theory text, formula, citation, and a link to the relevant
 * app feature. Used by both the hub page and individual framework pages.
 */

export type FrameworkCategory = 'cooper' | 'complementary';

export interface MethodologyFramework {
  id: string;
  name: string;
  shortName: string;
  category: FrameworkCategory;
  description: string;
  /** 1-2 paragraphs of theory — why it matters. */
  theory: string;
  /** Formula or key formula(s), rendered as text. */
  formula: string;
  /** Academic citation with year. */
  citation: string;
  /** Year of publication for sorting. */
  year: number;
  /** App route to "Try it" — links to the relevant feature. */
  tryItHref: string;
  /** Label for the "Try it" button. */
  tryItLabel: string;
}

// ---------------------------------------------------------------------------
// 8 Cooper Frameworks
// ---------------------------------------------------------------------------

const cooperFrameworks: MethodologyFramework[] = [
  {
    id: 'prism',
    name: 'PRISM (Product Risk and Innovation Success Model)',
    shortName: 'PRISM',
    category: 'cooper',
    description:
      '7-criterion weighted scorecard predicting new-product success probability.',
    theory: `PRISM is a seven-criterion, twenty sub-question weighted scorecard for predicting new product success probability. Created by Dr. Robert G. Cooper with AI as co-author, it modernizes Cooper's original NewProd system (1981) — reducing the scoring burden from 48 variables to 20 sub-questions while producing a calibrated probability-of-success percentage.

Product Advantage is the single highest-weighted factor (weight 2.8 out of 10.0), consistent with Cooper's finding from NewProd that product superiority drives 5x higher success rates. The model scores each criterion 0-10, applies weights, and converts the total weighted score (0-100) to a probability of success (Ps) via a calibrated lookup model.`,
    formula: `Total PRISM Score = Sum of (Criterion Score x Weight) for all 7 criteria

Criteria Weights (sum = 10.0):
  PA (Product Advantage): 2.8
  MA (Market Attractiveness): 1.8
  LMS (Leverages Marketing Strengths): 1.4
  LTS (Leverages Technological Strengths): 1.4
  CNL (Customer Need Level): 1.4
  TF (Technical Feasibility): 0.8
  EF (Environmental Factors): 0.4

Score -> Ps conversion via calibrated lookup table (Cooper, 2025).`,
    citation:
      'Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).',
    year: 2025,
    tryItHref: '/projects',
    tryItLabel: 'Score a project',
  },
  {
    id: 'ecv-standard',
    name: 'ECV (Standard)',
    shortName: 'ECV Standard',
    category: 'cooper',
    description:
      'Expected Commercial Value — probability-weighted project valuation with a single success probability.',
    theory: `Expected Commercial Value (ECV) is the gold-standard financial model for new-product project valuation under high uncertainty. Unlike simple NPV, ECV builds probability-of-success estimates directly into a decision-tree structure, treating each stage of development as a real option — the right but not the obligation to continue investing.

The core insight is that the investor does not commit the full project budget at Gate 1; they commit incrementally, and ECV captures that optionality. ECV is most useful as a ranking and prioritization tool rather than a precise valuation — it tells you the relative ordering of projects under resource constraints, not an exact dollar value.`,
    formula: `Standard ECV = Pts x PV - (D + C)

Where:
  PV = Present Value of future revenues
  Pts = Probability of technical success
  D = Development cost
  C = Commercialization cost`,
    citation:
      'Cooper, R.G. (2019). "The Drivers of Success in New-Product Development." Industrial Marketing Management.',
    year: 2019,
    tryItHref: '/dashboard',
    tryItLabel: 'View portfolio ECV',
  },
  {
    id: 'ecv-two-factor',
    name: 'ECV (Two-Factor)',
    shortName: 'ECV Two-Factor',
    category: 'cooper',
    description:
      'Separates technical and commercial probability for more nuanced risk modeling.',
    theory: `The Two-Factor ECV model improves on the standard formula by separating technical success probability (Pts) from commercial success probability (Pcs). This distinction matters because a project can succeed technically but fail commercially — and these risks are driven by different factors.

By modeling Pts and Pcs independently, portfolio managers can identify which projects carry primarily technical risk (addressable through R&D investment) versus commercial risk (addressable through market research and positioning). This separation enables more targeted risk mitigation strategies at each gate review.`,
    formula: `Two-Factor ECV = [(PV x Pcs - C) x Pts] - D

Where:
  PV = Present Value of future revenues
  Pcs = Probability of commercial success (given technical success)
  Pts = Probability of technical success
  C = Commercialization cost
  D = Development cost`,
    citation:
      'Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.',
    year: 2023,
    tryItHref: '/dashboard',
    tryItLabel: 'View portfolio ECV',
  },
  {
    id: 'ecv-gate-specific',
    name: 'ECV (Gate-Specific)',
    shortName: 'ECV Gate-Specific',
    category: 'cooper',
    description:
      'The ECV formula changes at each gate — costs decrease as stages are completed.',
    theory: `Gate-specific ECV formulas reflect the real-options nature of stage-gate development. At each gate, the company decides whether to invest in the next stage. The formula accumulates these options from right to left, working backward from commercial value. As the project advances through gates, completed stage costs drop out of the formula.

This is the correct way to compute ECV in a stage-gate context. A single "standard ECV" calculation ignores the sequential, incremental commitment structure. At Gate 1, the project is too early for reliable financial analysis — use a scorecard (PRISM) instead.`,
    formula: `Gate 5: ECV = S x Pc - C
Gate 4: ECV = S x Pc x Pv - C x Pv - V
Gate 3: ECV = S x Ps - C x Pt - V x Pd - D
Gate 2: ECV = S x Ps x Pf - C x Pt x Pf - V x Pd x Pf - D x Pf - F
Gate 1: Too early for ECV — use scorecard only

Where:
  S = NPV of future revenues (discounted at risk-free rate)
  Pt = Pd x Pv (technical success = dev x validation)
  Ps = Pc x Pt (overall success = commercial x technical)
  Pf = probability feasibility stage succeeds`,
    citation:
      'Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA. Appendix C.',
    year: 2023,
    tryItHref: '/dashboard',
    tryItLabel: 'View gate-specific ECV',
  },
  {
    id: 'productivity-index',
    name: 'Productivity Index',
    shortName: 'Productivity Index',
    category: 'cooper',
    description:
      'PI = ECV / resources remaining — ranks projects by return per dollar yet to be invested.',
    theory: `The Productivity Index (PI) is Cooper's recommended metric for ranking projects when resources are constrained. It answers a simple but powerful question: "For every dollar we still need to invest in this project, how much expected value do we get back?"

Critically, PI divides by resources remaining (investment yet to be made), not total project budget. Sunk costs are irrelevant — what matters is the prospective return on future spending. Projects are ranked by PI from highest to lowest; the budget is allocated top-down until resources are exhausted. This ensures the portfolio maximizes value per constrained dollar.`,
    formula: `PI = ECV / Resources Remaining

Where:
  ECV = Expected Commercial Value (gate-specific)
  Resources Remaining = Investment yet to be made (NOT total budget)

Ranking logic: Sort all active projects by PI descending.
Allocate resources top-down until budget exhausted.`,
    citation:
      'Cooper, R.G. (2024). Portfolio Management for New Products. Basic Books.',
    year: 2024,
    tryItHref: '/pipeline',
    tryItLabel: 'View PI rankings',
  },
  {
    id: 'strategic-buckets',
    name: 'Strategic Buckets',
    shortName: 'Strategic Buckets',
    category: 'cooper',
    description:
      'Allocate resources by innovation type to ensure strategic balance.',
    theory: `Strategic Buckets is Cooper's method for ensuring portfolio balance by pre-allocating resources across innovation types. Without explicit allocation, portfolios drift toward low-risk incremental projects — safe but insufficient for long-term growth. Strategic Buckets forces deliberate investment in higher-risk, higher-reward innovation.

Management sets percentage allocation targets by innovation type. The industry benchmark is approximately 70% incremental, 20% adjacent, and 10% transformational/radical. The dashboard shows live actual vs. target allocation, and projects are ranked within their respective buckets. This prevents breakthrough projects from being starved of resources by the gravitational pull of incremental work.`,
    formula: `Allocation Targets (industry benchmark):
  Incremental: ~70% of R&D budget
  Adjacent: ~20% of R&D budget
  Transformational/Radical: ~10% of R&D budget

Alternative breakdown (Cooper's detailed data):
  Innovations: 13%
  New Products: 15%
  New Product Lines: 20%
  Modifications: 18%
  Minor Modifications: 17%
  Cost Reductions: 17%`,
    citation:
      'Cooper, R.G. (2024). Portfolio Management for New Products. Basic Books.',
    year: 2024,
    tryItHref: '/pipeline',
    tryItLabel: 'View bucket allocation',
  },
  {
    id: 'gates-with-teeth',
    name: 'Gates with Teeth',
    shortName: 'Gates with Teeth',
    category: 'cooper',
    description:
      'Must-meet vs. should-meet criteria at each gate — kill weak projects early.',
    theory: `"Gates with Teeth" is Cooper's principle that gate reviews must be genuine go/kill decision points, not rubber stamps. Research shows that most companies' gate processes suffer from "hollow gates" — meetings where every project passes because gatekeepers lack the courage or criteria to kill weak projects. The result is pipeline gridlock: too many projects competing for too few resources, all moving slowly.

Cooper's solution is a three-layer gate architecture: (1) must-meet criteria that are binary pass/fail — failure on any one is an automatic kill, (2) should-meet criteria that are scored and contribute to the overall gate assessment, and (3) a recommended decision (Go/Kill/Hold/Recycle) based on the combined assessment. The benchmark kill rate for healthy portfolios is 40-60% of projects killed before Gate 3.`,
    formula: `Gate Decision Framework:
  Must-Meet: Binary pass/fail. Any failure = automatic Kill.
  Should-Meet: Scored criteria. Strengthen/weaken the case.
  Decision: Go / Kill / Hold / Recycle

Benchmark kill rates:
  Before Gate 3: 40-60% of projects should be killed
  Overall: ~50% of projects entering the pipeline should not reach launch

Go = proceed with full resources
Kill = stop immediately, free resources
Hold = not ready, revisit later
Recycle = rework specific deliverables, then re-review`,
    citation:
      'Cooper, R.G. (2021). "Unlocking Pipeline Gridlock." Innovation Management.',
    year: 2021,
    tryItHref: '/projects',
    tryItLabel: 'Review gate decisions',
  },
  {
    id: 'npvi',
    name: 'NPVI (New Product Vitality Index)',
    shortName: 'NPVI',
    category: 'cooper',
    description:
      'Percentage of annual sales from new products launched in the last 5 years.',
    theory: `The New Product Vitality Index (NPVI) measures the output effectiveness of an organization's entire innovation program. It answers: "What fraction of our revenue comes from products we launched in the last five years?" This is a lagging indicator — it measures the cumulative result of all portfolio decisions, gate reviews, and resource allocations.

The industry benchmark for top performers is 25-32% of annual sales from new products launched within 5 years. Companies below 15% are typically under-investing in innovation or suffering from pipeline gridlock. NPVI requires launch date and revenue data per product, making it a portfolio-level metric rather than a project-level one.`,
    formula: `NPVI = (Revenue from products launched in last 5 years / Total annual revenue) x 100%

Industry benchmarks:
  Top performers: 25-32%
  Average: 15-25%
  Laggards: < 15%`,
    citation:
      'Cooper, R.G. (various). New Product Vitality Index metric.',
    year: 2024,
    tryItHref: '/dashboard',
    tryItLabel: 'View portfolio KPIs',
  },
];

// ---------------------------------------------------------------------------
// 4 Complementary Frameworks
// ---------------------------------------------------------------------------

const complementaryFrameworks: MethodologyFramework[] = [
  {
    id: 'design-thinking',
    name: 'Design Thinking',
    shortName: 'Design Thinking',
    category: 'complementary',
    description:
      'Human-centered innovation process that feeds Voice-of-Customer into PRISM Criteria 1 & 5.',
    theory: `Design Thinking is a structured, human-centered approach to innovation that emphasizes deep empathy with users before generating solutions. Its five stages — Empathize, Define, Ideate, Prototype, Test — provide the rigorous Voice-of-Customer (VoC) research that feeds directly into PRISM scoring, particularly Criterion 1 (Product Advantage) and Criterion 5 (Customer Need Level).

Cooper explicitly recommends VoC research as a prerequisite for credible PRISM scoring. Without it, sub-factors like "compelling unmet need" and "unique features" are guesswork. Design Thinking provides the methodology to generate the evidence that makes PRISM scores defensible. The Empathize and Define phases map directly to the front-end "discovery" and "scoping" stages of the stage-gate process.`,
    formula: `Five-stage process:
  1. Empathize — deep user research, contextual inquiry
  2. Define — synthesize insights into problem statements
  3. Ideate — generate solutions addressing defined problems
  4. Prototype — build low-fidelity representations
  5. Test — validate with real users, iterate

Integration with PRISM:
  Empathize/Define -> PRISM Criterion 5 (Customer Need Level)
  Prototype/Test -> PRISM Criterion 1 (Product Advantage)`,
    citation:
      'Brown, T. (2008). "Design Thinking." Harvard Business Review, 86(6), 84-92.',
    year: 2008,
    tryItHref: '/projects',
    tryItLabel: 'Score customer needs',
  },
  {
    id: 'jobs-to-be-done',
    name: 'Jobs-to-Be-Done (JTBD)',
    shortName: 'JTBD',
    category: 'complementary',
    description:
      "Ulwick's outcome-driven innovation — opportunity score formula backing PRISM Criterion 5.",
    theory: `Jobs-to-Be-Done (JTBD) theory, popularized by Clayton Christensen and operationalized by Anthony Ulwick's Outcome-Driven Innovation (ODI), reframes innovation around the "job" customers are trying to accomplish. Instead of asking "what features do customers want?", JTBD asks "what job are they hiring this product to do?"

Ulwick's opportunity score formula quantifies unmet needs by combining importance and satisfaction data. Outcomes that are highly important but poorly satisfied represent the greatest innovation opportunities. This directly feeds PRISM Criterion 5 (Customer Need Level) — a high opportunity score provides evidence for scoring "compelling unmet need" and "willingness to pay" sub-factors.`,
    formula: `Ulwick's Opportunity Score:
  Opportunity = Importance + max(Importance - Satisfaction, 0)

Where:
  Importance = customer rating of outcome importance (0-10)
  Satisfaction = customer rating of current solution satisfaction (0-10)

Interpretation:
  Score > 15: Underserved — high opportunity
  Score 10-15: Appropriately served
  Score < 10: Overserved — commoditized`,
    citation:
      'Ulwick, A.W. (2005). What Customers Want. McGraw-Hill.',
    year: 2005,
    tryItHref: '/projects',
    tryItLabel: 'Score customer needs',
  },
  {
    id: 'lean-startup',
    name: 'Lean Startup',
    shortName: 'Lean Startup',
    category: 'complementary',
    description:
      'Build-Measure-Learn loops that map to Agile-Stage-Gate sprint iterations.',
    theory: `The Lean Startup methodology, introduced by Eric Ries, applies scientific experimentation to product development through rapid Build-Measure-Learn iterations. Rather than spending months building a full product before testing market assumptions, Lean Startup advocates building a Minimum Viable Product (MVP), measuring real customer behavior, and learning whether to persevere or pivot.

Cooper recognized the value of this approach and integrated it into his Agile-Stage-Gate model, where Build-Measure-Learn loops operate within each stage of the gate process. Sprints within Stage 3 (Development) and Stage 4 (Testing) use Lean principles — short cycles, validated learning, and pivot-or-persevere decisions. This reduces the risk of building a technically successful product that nobody wants.`,
    formula: `Build-Measure-Learn Loop:
  1. Build — create MVP or experiment
  2. Measure — collect actionable metrics
  3. Learn — validate or invalidate hypothesis

Mapping to Agile-Stage-Gate:
  Stage 2 (Scoping): Lean experiments validate assumptions
  Stage 3 (Development): Sprint cycles with BML loops
  Stage 4 (Testing): Validated learning from beta customers

Pivot criteria: If core value hypothesis is invalidated,
recycle the project at the next gate review.`,
    citation:
      'Ries, E. (2011). The Lean Startup. Crown Business.',
    year: 2011,
    tryItHref: '/projects',
    tryItLabel: 'View project stages',
  },
  {
    id: 'innovation-ambition-matrix',
    name: 'Innovation Ambition Matrix',
    shortName: 'Ambition Matrix',
    category: 'complementary',
    description:
      'Nagji & Tuff\'s 70/20/10 framework — the academic source for strategic bucket allocation.',
    theory: `The Innovation Ambition Matrix, published by Nagji and Tuff in Harvard Business Review (2012), provides the academic foundation for the 70/20/10 resource allocation rule used in Cooper's Strategic Buckets method. It maps innovation initiatives on two dimensions: "where to play" (existing to new markets) and "how to win" (existing to new capabilities).

The matrix identifies three zones — core (incremental), adjacent, and transformational — and recommends allocating roughly 70% of innovation resources to core, 20% to adjacent, and 10% to transformational initiatives. Research shows that top-performing companies maintain this balance consistently. The matrix provides strategic guardrails that prevent portfolios from over-indexing on safe incremental projects at the expense of future growth.`,
    formula: `Innovation Ambition Matrix Allocation:
  Core (incremental): ~70% of resources
  Adjacent: ~20% of resources
  Transformational: ~10% of resources

Performance data (Nagji & Tuff, 2012):
  Core projects: ~10% of long-term cumulative ROI
  Adjacent projects: ~20% of long-term cumulative ROI
  Transformational projects: ~70% of long-term cumulative ROI

Note: The 70/20/10 resource split produces an inverse ROI
distribution — transformational projects generate the most
long-term value despite receiving the least investment.`,
    citation:
      'Nagji, B. & Tuff, G. (2012). "Managing Your Innovation Portfolio." Harvard Business Review, 90(5), 66-74.',
    year: 2012,
    tryItHref: '/pipeline',
    tryItLabel: 'View strategic buckets',
  },
];

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export const METHODOLOGY_FRAMEWORKS: MethodologyFramework[] = [
  ...cooperFrameworks,
  ...complementaryFrameworks,
];

export function getFrameworkById(id: string): MethodologyFramework | undefined {
  return METHODOLOGY_FRAMEWORKS.find((f) => f.id === id);
}

export const COOPER_FRAMEWORKS = cooperFrameworks;
export const COMPLEMENTARY_FRAMEWORKS = complementaryFrameworks;
