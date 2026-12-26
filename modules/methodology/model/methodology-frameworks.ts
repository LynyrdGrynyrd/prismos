/**
 * Methodology framework definitions for the methodology hub.
 *
 * Each framework has theory text, formula, citations, and a link to the relevant
 * app feature. Used by both the hub page and individual framework pages.
 */

import { GATE_2_PAYOFF_NOTE, GATE_ECV_FORMULA } from '@/modules/financials/model';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import { SUCCESS_SCREEN_1981, SUCCESS_SCREEN_1992, SUCCESS_SCREEN_DISCLAIMER, SUCCESS_SCREEN_LABEL } from '@/modules/strategy/model';

export type FrameworkCategory = 'cooper' | 'complementary';

export interface FormulaVariable {
  symbol: string;
  description: string;
  unit?: string;
}

export interface FrameworkFormula {
  /** The core equation or primary expression to highlight. */
  main: string;
  /** Variable definitions rendered as a table. */
  variables?: FormulaVariable[];
  /** Additional context, edge cases, or interpretation notes. */
  notes?: string;
}

export interface FrameworkCitation {
  /** Full citation text, e.g. "Cooper, R.G. (2025). Predicting New-Product Success..." */
  text: string;
  /** DOI without https://doi.org/ prefix, e.g. "10.1080/08956308.2025.2448157" */
  doi?: string;
  /** Direct URL if no DOI available */
  url?: string;
}

export interface MethodologyFramework {
  id: string;
  name: string;
  shortName: string;
  category: FrameworkCategory;
  description: string;
  /** 1-2 paragraphs of theory — why it matters. */
  theory: string;
  /** Structured formula definition. */
  formula: FrameworkFormula;
  /** Array of academic citations. */
  citations: FrameworkCitation[];
  /** Year of primary publication for sorting. */
  year: number;
  /** App route to "Try it" — links to the relevant feature. */
  tryItHref: string;
  /** Label for the "Try it" button. */
  tryItLabel: string;
}

// ---------------------------------------------------------------------------
// Cooper frameworks
// ---------------------------------------------------------------------------

const cooperFrameworks: MethodologyFramework[] = [
  {
    id: 'prism',
    name: 'PRISM: Predicting New-Product Success with 7 Weighted Criteria',
    shortName: 'PRISM',
    category: 'cooper',
    description:
      '7-criterion weighted scorecard predicting new-product success probability.',
    theory: `PRISM is a seven-criterion, twenty sub-question weighted scorecard for predicting new product success probability. Created by Dr. Robert G. Cooper with AI as co-author, it modernizes Cooper's original 1981 screening model, reducing the scoring burden from 48 variables to 20 sub-questions while producing a probability-of-success percentage.

Product Advantage is the single highest-weighted factor (weight 2.8 out of 10.0), consistent with Cooper's finding that product superiority drives 5x higher success rates. The model scores each criterion 1-10, applies weights, and converts the total weighted score (0-100) to a probability of success (Ps); Pippin makes that conversion through a lookup table fitted to Cooper's published examples.

Pippin's conversion reproduces Cooper's 2025 data: his 2025 AI-PRISM runs fall on one straight line, and the lookup table matches every point he published before 2026 within 1.22 points. His 2026 AI-PRISM examples report about 15-18 points more Ps at the same score: 71.26 gives 80%, where the 2025 conversion gives 65%. Cooper has disclosed neither the conversion nor the weights he now uses for each project type, so read Ps as a relative index: neither curve matches the success rates in his back-test.`,
    formula: {
      main: '\\text{Total Score} = \\sum_{i=1}^{7} (C_i \\times W_i) \\;\\to\\; P_s \\text{ via a lookup table}',
      variables: [
        { symbol: 'PA', description: 'Product Advantage', unit: 'weight 2.8' },
        { symbol: 'MA', description: 'Market Attractiveness', unit: 'weight 1.8' },
        { symbol: 'LMS', description: 'Leverages Marketing Strengths', unit: 'weight 1.4' },
        { symbol: 'LTS', description: 'Leverages Technological Strengths', unit: 'weight 1.4' },
        { symbol: 'CNL', description: 'Customer Need Level', unit: 'weight 1.4' },
        { symbol: 'TF', description: 'Technical Feasibility', unit: 'weight 0.8' },
        { symbol: 'EF', description: 'Environmental Factors', unit: 'weight 0.4' },
        { symbol: 'Ps', description: 'Probability of success (0–100%)', unit: 'output' },
      ],
      // The one disclaimer wording, as the calculator below shows it.
      notes: `Weights sum to 10.0. Score → Ps through a lookup table fitted to Cooper's published 2025 examples, never checked against outcomes. ${PS_DISCLAIMER}`,
    },
    citations: [
      {
        text: 'Cooper, R.G. (2025). "Predicting New-Product Success: The PRISM Scoring Model." Research-Technology Management, 68(4).',
        doi: '10.1080/08956308.2025.2448157',
      },
      {
        text: 'Cooper, R.G. & Dreher, A. (2010). "Voice-of-Customer Methods: What Is the Best Source of New-Product Ideas?" Marketing Management, 19(4), 38–43.',
      },
      {
        text: 'Cooper, R.G. (1981). "An Empirically Derived New Product Project Selection Model." IEEE Transactions on Engineering Management, EM-28(3), 54–61.',
        doi: '10.1109/TEM.1981.6448587',
      },
    ],
    year: 2025,
    tryItHref: '/pipeline',
    tryItLabel: 'Score a project',
  },
  {
    id: 'ecv-standard',
    name: 'ECV Standard: Probability-Weighted Project Valuation',
    shortName: 'ECV Standard',
    category: 'cooper',
    description:
      'Expected Commercial Value — probability-weighted project valuation with a single success probability.',
    theory: `Expected Commercial Value (ECV) is the gold-standard financial model for new-product project valuation under high uncertainty. Unlike simple NPV, ECV builds probability-of-success estimates into the valuation.

This standard form is the one-stage version: one success probability for the whole project, and every cost counted as certain to be spent. It has none of the gate-specific ECV's option to stop at a gate, where later costs are spent only if earlier stages succeed. ECV is most useful as a ranking and prioritization tool rather than a precise valuation — it tells you the relative ordering of projects under resource constraints, not an exact dollar value.`,
    formula: {
      main: 'ECV = P_{ts} \\times PV - (D + C)',
      variables: [
        { symbol: 'PV', description: 'Present value of future earnings', unit: '$' },
        // The one success probability: technical and commercial together, as calculateEcvStandard reads it.
        { symbol: 'Pts', description: 'Overall probability of success (technical and commercial)', unit: '0–1' },
        { symbol: 'D', description: 'Development cost', unit: '$' },
        { symbol: 'C', description: 'Commercialization cost', unit: '$' },
      ],
      notes: 'Standard ECV uses a single success probability. For stage-gate contexts, use the gate-specific formula which reflects incremental commitment.',
    },
    citations: [
      {
        text: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
      },
      {
        text: 'Cooper, R.G. (2019). "The Drivers of Success in New-Product Development." Industrial Marketing Management, 76, 36–47.',
        doi: '10.1016/j.indmarman.2018.07.005',
      },
      {
        text: 'Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca, pp. 3–4.',
      },
    ],
    year: 2019,
    tryItHref: '/portfolio',
    tryItLabel: 'View portfolio ECV',
  },
  {
    id: 'ecv-two-factor',
    name: 'ECV Two-Factor: Separating Technical and Commercial Risk',
    shortName: 'ECV Two-Factor',
    category: 'cooper',
    description:
      'Separates technical and commercial probability for more nuanced risk modeling.',
    theory: `The Two-Factor ECV model improves on the standard formula by separating technical success probability (Pts) from commercial success probability (Pcs). This distinction matters because a project can succeed technically but fail commercially — and these risks are driven by different factors.

By modeling Pts and Pcs independently, portfolio managers can identify which projects carry primarily technical risk (addressable through R&D investment) versus commercial risk (addressable through market research and positioning). This separation enables more targeted risk mitigation strategies at each gate review.`,
    formula: {
      main: 'ECV = [(PV \\times P_{cs} - C) \\times P_{ts}] - D',
      variables: [
        { symbol: 'PV', description: 'Present value of future earnings', unit: '$' },
        { symbol: 'Pcs', description: 'Probability of commercial success (given technical success)', unit: '0–1' },
        { symbol: 'Pts', description: 'Probability of technical success', unit: '0–1' },
        { symbol: 'C', description: 'Commercialization cost', unit: '$' },
        { symbol: 'D', description: 'Development cost', unit: '$' },
      ],
      notes: 'Pcs ≠ Ps. Ps = Pc × Pt is the overall success probability. Never substitute Ps where Pcs is required — this causes a 2× ECV error.',
    },
    citations: [
      {
        text: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
      },
      {
        text: 'Cooper, R.G. (2019). "The Drivers of Success in New-Product Development." Industrial Marketing Management, 76, 36–47.',
        doi: '10.1016/j.indmarman.2018.07.005',
      },
    ],
    year: 2001,
    tryItHref: '/portfolio',
    tryItLabel: 'View portfolio ECV',
  },
  {
    id: 'ecv-gate-specific',
    name: 'ECV Gate-Specific: Formula Changes at Each Gate',
    shortName: 'ECV Gate-Specific',
    category: 'cooper',
    description:
      'The ECV formula changes at each gate — costs decrease as stages are completed.',
    theory: `Gate-specific ECV formulas reflect the real-options nature of stage-gate development. At each gate, the company decides whether to invest in the next stage. The formula accumulates these options from right to left, working backward from commercial value. As the project advances through gates, completed stage costs drop out of the formula.

This is the correct way to compute ECV in a stage-gate context. A single "standard ECV" calculation ignores the sequential, incremental commitment structure. At Gate 1, the project is too early for reliable financial analysis — use a scorecard (PRISM) instead.`,
    formula: {
      main: '\\text{Gate 3: } ECV = S \\cdot P_s - C \\cdot P_t - V \\cdot P_d - D',
      variables: [
        { symbol: 'S', description: 'Present value of future earnings (discounted at the risk-free rate)', unit: '$' },
        { symbol: 'Ps', description: 'Overall success probability = Pc × Pt', unit: '0–1' },
        { symbol: 'Pc', description: 'Probability of commercial success (given technical success)', unit: '0–1' },
        { symbol: 'Pt', description: 'Technical success probability = Pd × Pv', unit: '0–1' },
        { symbol: 'Pd', description: 'Probability development stage succeeds', unit: '0–1' },
        { symbol: 'Pv', description: 'Probability validation stage succeeds', unit: '0–1' },
        { symbol: 'Pf', description: 'Probability feasibility stage succeeds (Gate 2 only)', unit: '0–1' },
        { symbol: 'C', description: 'Commercialization cost', unit: '$' },
        { symbol: 'V', description: 'Validation cost', unit: '$' },
        { symbol: 'D', description: 'Development cost', unit: '$' },
        { symbol: 'F', description: 'Feasibility cost (Gate 2 only)', unit: '$' },
      ],
      notes: `Gate 5: ${GATE_ECV_FORMULA[5]}  |  Gate 4: ${GATE_ECV_FORMULA[4]}  |  Gate 2: ${GATE_ECV_FORMULA[2]}  |  Gate 1: Too early — use scorecard only. ${GATE_2_PAYOFF_NOTE} A portfolio total adds project ECVs as if the projects were independent; shared platforms, resources and cannibalization change the sum.`,
    },
    citations: [
      {
        text: 'Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87. Appendix B.',
        doi: '10.1109/EMR.2023.3267328',
      },
      {
        text: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
      },
      {
        text: 'Cooper, R.G. (2019). "The Drivers of Success in New-Product Development." Industrial Marketing Management, 76, 36–47.',
        doi: '10.1016/j.indmarman.2018.07.005',
      },
      {
        text: 'Blau, G.E., Pekny, J.F., Varma, V.A. & Bunch, P.R. (2004). "Managing a Portfolio of Interdependent New Product Candidates in the Pharmaceutical Industry." Journal of Product Innovation Management, 21(4), 227–245.',
        doi: '10.1111/j.0737-6782.2004.00075.x',
      },
    ],
    year: 2023,
    tryItHref: '/portfolio',
    tryItLabel: 'View gate-specific ECV',
  },
  {
    id: 'success-probabilities',
    name: "Probabilities of Success: Cooper's Tables and the Modified Delphi",
    shortName: 'Success Probabilities',
    category: 'cooper',
    description:
      "Where ECV's probabilities come from: Cooper's two research tables for Pc and Pt, and the modified Delphi for the rest.",
    theory: `ECV is only as good as its probabilities, and Cooper (2023) gives two ways to estimate them at the beginning of Development: tables built from research on new-product successes and failures, and a structured group estimate.

**Pc, the probability of commercial success given technical success (Table 1).** Rate the product's advantage (Me Too, Somewhat Superior, Customer Energizer) and how well the project uses what the firm already does well, and how new it is to the firm (Low, Moderate, High). The nine cells run from 3.1% (a me-too product with low leverage) to 88.5% (a customer energizer with high leverage). Cooper gives only the nine cells, with no rule for points between them.

**Pt, the probability of technical success (Table 2).** Score four factors from 1 to 10, 10 the favourable end: Technical Gap, Project Complexity, Technology Skill Base, and Availability of People & Facilities. Then Pt = 9.0 × the mean score + 5.5, from 14.5% at a mean of 1 to 95.5% at 10. Pt covers development and validation together, so the development probability is backed out: Pd = Pt ÷ Pv. In the Robo-Picker case, 0.50 ÷ 0.80 = 62.5%.

**Pv, Pf, and any probability the tables do not fit: the modified Delphi.** The project's technical people and invited experts discuss the risks and how they might be overcome, about an hour. Each writes a private estimate, the estimates are posted, and where they differ the group discusses why and votes again, no more than three times. The average is the probability used.

**The group estimate on a Financials page.** Each person's estimate stays hidden until everyone's is in. The numbers then show without names, with what their average does to the ECV, and the average goes into the project only when someone uses it. An average cancels mistakes that differ, not one that everyone shares. In a test of a similar protocol, a group's average came closer to the truth than its typical member did (Hemming et al., 2018); no study found here tests the method on new-product probabilities. Pd × Pv from two averages is close to the average of each person's product, not equal to it: people who say 90% and 90%, 50% and 50%, and 70% and 70% give 49% one way and 51.7% the other.

The calculator below gives both tables in Cooper's printed wording, read at 300 dpi, with three printing slips corrected ("probably Insufficient", "distributions system" and "market salesforce knowledge") and the level scores (0, 5 and 10 out of 10) left off the labels. Above Table 1 it lists published success rates of launched products, the outside view that matches Pc: 61% across industries, 56% in chemicals and 61% in other materials (PDMA, 2012; the sector rows' denominator is assumed from the study's headline measure), with this portfolio's own count from Final post-launch reviews. They set no Pc.`,
    formula: {
      main: 'P_t = 9.0 \\times \\bar{s} + 5.5 \\qquad P_d = \\frac{P_t}{P_v}',
      variables: [
        { symbol: 's̄', description: 'Mean of the four Table 2 factor scores', unit: '1–10' },
        { symbol: 'Pt', description: 'Probability of technical success, development and validation together', unit: '%' },
        { symbol: 'Pv', description: 'Probability of validation success, given development success (modified Delphi)', unit: '%' },
        { symbol: 'Pd', description: 'Probability of development success', unit: '%' },
        { symbol: 'Pc', description: 'Probability of commercial success, given technical success (Table 1 lookup)', unit: '%' },
      ],
      notes: 'Table 1 (Pc, %): high leverage 27.0 / 61.6 / 88.5; moderate 10.7 / 36.9 / 71.7; low 3.1 / 16.8 / 47.8, for Me Too / Somewhat Superior / Customer Energizer. The corner cells are the model\'s endpoints, not observed rates: studies since 1977 put launched-product failure at 40% or less. Success is U-shaped in innovativeness, so a steady familiarity gradient is a simplification.',
    },
    citations: [
      {
        text: 'Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87. Tables 1 and 2, sec. 5.',
        doi: '10.1109/EMR.2023.3267328',
      },
      {
        text: 'Hemming, V., Walshe, T.V., Hanea, A.M., Fidler, F. & Burgman, M.A. (2018). "Eliciting Improved Quantitative Judgements Using the IDEA Protocol: A Case Study in Natural Resource Management." PLOS ONE, 13(6), e0198468.',
        doi: '10.1371/journal.pone.0198468',
      },
      {
        text: 'Castellion, G. & Markham, S.K. (2013). "Perspective: New Product Failure Rates: Influence of Argumentum ad Populum and Self-Interest." Journal of Product Innovation Management, 30(5), 976–979.',
        doi: '10.1111/j.1540-5885.2012.01009.x',
      },
      {
        text: 'Kleinschmidt, E.J. & Cooper, R.G. (1991). "The Impact of Product Innovativeness on Performance." Journal of Product Innovation Management, 8(4), 240–251.',
        doi: '10.1111/1540-5885.840240',
      },
      {
        text: 'Markham, S.K. & Lee, H. (2013). "Product Development and Management Association\'s 2012 Comparative Performance Assessment Study." Journal of Product Innovation Management, 30(3), 408–429.',
        doi: '10.1111/jpim.12025',
      },
      {
        text: 'Lee, H. & Markham, S.K. (2016). "PDMA Comparative Performance Assessment Study (CPAS): Methods and Future Research Directions." Journal of Product Innovation Management, 33(S1), 3–19. Sector rows quoted from Rutkowski (2022), Table 2.',
        doi: '10.1111/jpim.12358',
      },
      {
        text: 'Rutkowski, I.P. (2022). "How to Measure the Success or Failure Rate of a New Product Strategy in Competitive Markets." Marketing of Scientific and Research Organizations, 45(3), 27–44. Table 2.',
        doi: '10.2478/minib-2022-0014',
      },
    ],
    year: 2023,
    tryItHref: '/pipeline',
    tryItLabel: "Estimate a project's probabilities",
  },
  {
    id: 'success-screen',
    name: SUCCESS_SCREEN_LABEL,
    shortName: SUCCESS_SCREEN_LABEL,
    category: 'cooper',
    description: "Cooper's 1992 screening equation: nine factors weighted into a product score, then a probability of success.",
    theory: `Cooper built this screen, his NewProd model, in 1981 from 195 industrial new-product projects, 102 of them successes, and refined it in 1992 after firms had used it. A project's standing on each factor is weighted and summed into a product score: positive leans to success, negative to failure.

**From score to probability.** Cooper converted a score as a t value: t = PS / 2.73, 2.73 being his 1981 regression's standard error. He named no degrees of freedom; Pippin uses the regression's 186, and a normal curve would differ by under 0.1 points. The 1992 paper prints no conversion of its own, so applying the 1981 rule to the 1992 equation is a Pippin reading. It gives four of the five probabilities Cooper printed for his Ceram case exactly, and the fifth within 0.8 points.

**How Pippin takes the ratings.** Cooper's evaluators answered 30 questions, which a matrix he never published reduced to the nine factors. Pippin asks instead for each factor's percentile among new-product projects and reads it as a normal z-score, also a Pippin reading: Ceram's factor percentiles give a score of 2.55 against the 2.53 Cooper printed.

**What its record shows.** The 1981 model classified 84% of its 195 projects correctly, by split-half cross-validation within that sample. The 1992 model classified 73% of 179 new projects correctly, where 64% had succeeded. These are classification rates: no study checked whether its probabilities match how often projects succeed, so it is a screen, not an input to ECV.`,
    formula: {
      main: 'PS = 0.33 + \\sum_{i=1}^{9} b_i z_i \\qquad P = T_{186}\\left(\\frac{PS}{2.73}\\right)',
      variables: [
        ...SUCCESS_SCREEN_1992.factors.map((factor, i) => ({
          symbol: `z${i + 1}`,
          description: `${factor.name} (b = ${factor.coefficient}): its percentile among new-product projects, as a normal z-score`,
          unit: 'z-score',
        })),
        { symbol: 'PS', description: 'Product score: positive leans to success, negative to failure', unit: 'score' },
        { symbol: 'P', description: "Success probability: Student's t at PS / 2.73, on the regression's 186 degrees of freedom", unit: '%' },
      ],
      notes: `The 1981 equation, from 195 projects: ${SUCCESS_SCREEN_1981.factors.map((factor) => `${factor.name} ${factor.coefficient}`).join(', ')}; constant ${SUCCESS_SCREEN_1981.constant}. ${SUCCESS_SCREEN_DISCLAIMER}`,
    },
    citations: [
      {
        text: 'Cooper, R.G. (1981). "An Empirically Derived New Product Project Selection Model." IEEE Transactions on Engineering Management, EM-28(3), 54–61. Table III and footnote 9.',
        doi: '10.1109/TEM.1981.6448587',
      },
      {
        text: 'Cooper, R.G. (1985). "Selecting Winning New Product Projects: Using the NewProd System." Journal of Product Innovation Management, 2(1), 34–44.',
        doi: '10.1111/1540-5885.210034',
      },
      {
        text: 'Cooper, R.G. (1992). "The NewProd System: The Industry Experience." Journal of Product Innovation Management, 9(2), 113–127. Table 1 and the Ceram case.',
        doi: '10.1016/0737-6782(92)90003-U',
      },
      {
        text: 'Bronnenberg, B.J. & van Engelen, J.M.L. (1988). "A Dutch Test with the NewProd Model." R&D Management, 18(4), 321–332.',
        doi: '10.1111/j.1467-9310.1988.tb00607.x',
      },
    ],
    year: 1992,
    tryItHref: '/calculators/success-screen',
    tryItLabel: 'Screen a project',
  },
  {
    id: 'productivity-index',
    name: 'Productivity Index: Ranking Projects by Return per Dollar Remaining',
    shortName: 'Productivity Index',
    category: 'cooper',
    description:
      'PI = ECV / resources remaining — ranks projects by return per dollar yet to be invested.',
    theory: `The Productivity Index (PI) is Cooper's recommended metric for ranking projects when resources are constrained. It answers a simple but powerful question: "For every dollar we still need to invest in this project, how much expected value do we get back?"

Critically, PI divides by resources remaining (investment yet to be made), not total project budget. Sunk costs are irrelevant — what matters is the prospective return on future spending. Projects are ranked by PI from highest to lowest; the budget is allocated top-down until resources are exhausted. This ensures the portfolio maximizes value per constrained dollar.`,
    formula: {
      main: 'PI = \\frac{ECV}{\\text{Resources Remaining}}',
      variables: [
        { symbol: 'ECV', description: 'Expected Commercial Value (gate-specific)', unit: '$' },
        { symbol: 'Resources Remaining', description: 'Investment yet to be made (NOT total budget)', unit: '$' },
        { symbol: 'PI', description: 'Productivity Index — value per dollar of future investment', unit: '$/$ ' },
      ],
      notes: 'Sort all open projects by PI descending. Allocate resources top-down until budget is exhausted. Sunk costs do not appear in this formula. Ranking by PI is optimal only when projects can be funded in part and one resource binds; with whole projects or several limits it is a shortcut, so the Scenarios optimizer also offers an exact MILP.',
    },
    citations: [
      {
        text: 'Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca, pp. 8–9 (ECV over the investment yet to be made).',
      },
      {
        text: 'Cooper, R.G. & Sommer, A.F. (2023). "Dynamic Portfolio Management for New Product Development." Research-Technology Management, 66(3), 19–31 (rank by PI until resources run out).',
      },
      {
        text: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
      },
      {
        text: 'Cooper, R.G. (2008). "Perspective: The Stage-Gate Idea-to-Launch Process — Update, What\'s New, and NexGen Systems." Journal of Product Innovation Management, 25(3), 213–232.',
        doi: '10.1111/j.1540-5885.2008.00295.x',
      },
      {
        text: 'Lorie, J.H. & Savage, L.J. (1955). "Three Problems in Rationing Capital." The Journal of Business, 28(4), 229–239.',
        doi: '10.1086/294081',
      },
    ],
    year: 2024,
    tryItHref: '/pipeline',
    tryItLabel: 'View PI rankings',
  },
  {
    id: 'strategic-buckets',
    name: 'Strategic Buckets: Balancing Resources by Innovation Type',
    shortName: 'Strategic Buckets',
    category: 'cooper',
    description:
      'Allocate resources by innovation type to ensure strategic balance.',
    theory: `Strategic Buckets is Cooper's method for ensuring portfolio balance by pre-allocating resources across innovation types. Without explicit allocation, portfolios drift toward low-risk incremental projects — safe but insufficient for long-term growth. Strategic Buckets forces deliberate investment in higher-risk, higher-reward innovation.

Management sets percentage allocation targets by innovation type. A common starting point is 70% incremental, 20% adjacent and 10% transformational (Nagji and Tuff, 2012), which is not Cooper's figure. The Strategy page shows each bucket's share of the spending still ahead beside its target. This prevents breakthrough projects from being starved of resources by the gravitational pull of incremental work.`,
    formula: {
      main: '70\\% \\;\\text{Incremental} \\;|\\; 20\\% \\;\\text{Adjacent} \\;|\\; 10\\% \\;\\text{Transformational}',
      variables: [
        { symbol: 'Incremental', description: 'Modifications, cost reductions, line extensions', unit: '~70%' },
        { symbol: 'Adjacent', description: 'New product lines, new-to-company products', unit: '~20%' },
        { symbol: 'Transformational', description: 'Radical/disruptive innovations, new-to-world', unit: '~10%' },
      ],
      notes: 'Cooper\'s detailed breakdown (6 types): Innovations 13%, New Products 15%, New Product Lines 20%, Modifications 18%, Minor Modifications 17%, Cost Reductions 17%.',
    },
    citations: [
      {
        text: 'Cooper, R.G., Edgett, S.J., & Kleinschmidt, E.J. (2001). Portfolio Management for New Products. Basic Books, 2nd ed.',
      },
      {
        text: 'Cooper, R.G. (2013). "Where Are All the Breakthrough New Products? Using Portfolio Management to Boost Innovation." Research-Technology Management, 56(5), 25–33.',
        doi: '10.5437/08956308X5605005',
      },
      {
        text: 'Nagji, B. & Tuff, G. (2012). "Managing Your Innovation Portfolio." Harvard Business Review, 90(5), 66–74.',
        url: 'https://hbr.org/2012/05/managing-your-innovation-portfolio',
      },
    ],
    year: 2024,
    tryItHref: '/strategy',
    tryItLabel: 'View bucket allocation',
  },
  {
    id: 'gates-with-teeth',
    name: 'Gates with Teeth: Kill Weak Projects Early',
    shortName: 'Gates with Teeth',
    category: 'cooper',
    description:
      'Must-meet vs. should-meet criteria at each gate — kill weak projects early.',
    theory: `"Gates with Teeth" is Cooper's principle that gate reviews must be genuine go/kill decision points, not rubber stamps. Research shows that most companies' gate processes suffer from "hollow gates" — meetings where every project passes because gatekeepers lack the courage or criteria to kill weak projects. The result is pipeline gridlock: too many projects competing for too few resources, all moving slowly.

Cooper's solution is a three-layer gate architecture: (1) must-meet criteria that are binary pass/fail — failure on any one is an automatic kill, (2) should-meet criteria that are scored and contribute to the overall gate assessment, and (3) a recommended decision (Go/Conditional Go/Kill/Hold/Recycle) based on the combined assessment. Kill early: once Development starts, most of the money is committed.`,
    formula: {
      main: '\\text{Decision} = f(\\text{Must-Meet}_{\\text{pass/fail}},\\; \\text{Should-Meet}_{\\text{scores}}) \\;\\to\\; \\text{Go | Conditional Go | Kill | Hold | Recycle}',
      variables: [
        { symbol: 'Must-Meet', description: 'Binary pass/fail criteria — any failure triggers automatic Kill', unit: 'Boolean' },
        { symbol: 'Should-Meet', description: 'Scored criteria — strengthen or weaken the overall case', unit: '0–10' },
        { symbol: 'Go', description: 'Proceed with full resources to next stage', unit: 'Decision' },
        { symbol: 'Conditional Go', description: 'Proceed, subject to conditions met by a set date', unit: 'Decision' },
        { symbol: 'Kill', description: 'Stop immediately, free resources for better projects', unit: 'Decision' },
        { symbol: 'Hold', description: 'Not ready; revisit at next review cycle', unit: 'Decision' },
        { symbol: 'Recycle', description: 'Rework specific deliverables, then re-review', unit: 'Decision' },
      ],
      notes: 'Kill weak projects before Development. Once it starts, kills should stay under 10% (a Pippin reading of report 03); the average business kills 20.3% of the projects that enter Development and the top quartile 5.0%. The Portfolio page shows both rates. One survey of 120 projects found strictly enforced gate criteria hurt novel products through learning failure, and Conditional Go did not offset it (Sethi & Iqbal 2008).',
    },
    citations: [
      {
        text: 'Cooper, R.G. (2008). "Perspective: The Stage-Gate Idea-to-Launch Process — Update, What\'s New, and NexGen Systems." Journal of Product Innovation Management, 25(3), 213–232.',
        doi: '10.1111/j.1540-5885.2008.00295.x',
      },
      {
        text: 'Cooper, R.G. (2014). "What\'s Next? After Stage-Gate." Research-Technology Management, 57(1), 20–31.',
        doi: '10.5437/08956308X5701003',
      },
      {
        text: 'Edgett, S.J. (2011). New Product Development: Process Benchmarks and Performance Metrics. Product Development Institute and APQC.',
      },
      {
        text: 'Sethi, R., & Iqbal, Z. (2008). "Stage-Gate Controls, Learning Failure, and Adverse Effect on Novel New Products." Journal of Marketing, 72(1), 118–134.',
        doi: '10.1509/jmkg.72.1.118',
      },
    ],
    year: 2021,
    tryItHref: '/pipeline',
    tryItLabel: 'Review gate decisions',
  },
  {
    id: 'npvi',
    name: 'NPVI: Measuring Portfolio Vitality Over 5 Years',
    shortName: 'NPVI',
    category: 'cooper',
    description:
      'Percentage of annual sales from new products launched in the last 5 years.',
    theory: `The New Product Vitality Index (NPVI) measures the output effectiveness of an organization's entire innovation program. It answers: "What fraction of our revenue comes from products we launched in the last five years?" This is a lagging indicator — it measures the cumulative result of all portfolio decisions, gate reviews, and resource allocations.

Cooper and colleagues (2024) call 25-32% typical for a five-year window, and the firms they studied had 22%. NPVI requires launch date and revenue data per product, making it a portfolio-level metric rather than a project-level one.`,
    formula: {
      main: 'NPVI = \\frac{\\text{Revenue from new products (5yr)}}{\\text{Total annual revenue}} \\times 100\\%',
      variables: [
        { symbol: 'Revenue₅', description: 'Sum of revenue attributable to products launched within 5 years', unit: '$' },
        { symbol: 'Revenue_total', description: 'Total annual revenue across all products', unit: '$' },
        { symbol: 'NPVI', description: 'New Product Vitality Index', unit: '%' },
      ],
      notes: 'Typical: 25–32% for a five-year window. NPVI is a lagging indicator — low scores today reflect portfolio decisions made 2–5 years ago.',
    },
    citations: [
      {
        text: 'Cooper, R.G., Desai, M., Green, L., & Kleinschmidt, E.J. (2024). "Strategies to Improve Portfolio Management of New Products." Research-Technology Management, 67(1), 55–66, p. 61.',
      },
      {
        text: 'Cooper, R.G. (2019). "The Drivers of Success in New-Product Development." Industrial Marketing Management, 76, 36–47.',
        doi: '10.1016/j.indmarman.2018.07.005',
      },
      {
        text: 'Cooper, R.G. (2013). "Where Are All the Breakthrough New Products? Using Portfolio Management to Boost Innovation." Research-Technology Management, 56(5), 25–33.',
        doi: '10.5437/08956308X5605005',
      },
    ],
    year: 2024,
    tryItHref: '/portfolio',
    tryItLabel: 'View portfolio KPIs',
  },
];

// ---------------------------------------------------------------------------
// Complementary frameworks
// ---------------------------------------------------------------------------

const complementaryFrameworks: MethodologyFramework[] = [
  {
    id: 'design-thinking',
    name: 'Design Thinking: Human-Centered Innovation for VoC',
    shortName: 'Design Thinking',
    category: 'complementary',
    description:
      'Human-centered innovation process that feeds Voice-of-Customer into PRISM Criteria 1 & 5.',
    theory: `Design Thinking is a structured, human-centered approach to innovation that emphasizes deep empathy with users before generating solutions. Its five stages — Empathize, Define, Ideate, Prototype, Test — provide the rigorous Voice-of-Customer (VoC) research that feeds directly into PRISM scoring, particularly Criterion 1 (Product Advantage) and Criterion 5 (Customer Need Level).

Cooper explicitly recommends VoC research as a prerequisite for credible PRISM scoring. Without it, sub-factors like "importance and urgency of customer problem" and "unique features or functionality" are guesswork. Design Thinking provides the methodology to generate the evidence that makes PRISM scores defensible. The Empathize and Define phases map directly to the front-end "discovery" and "scoping" stages of the stage-gate process.`,
    formula: {
      main: '\\text{Empathize} \\to \\text{Define} \\to \\text{Ideate} \\to \\text{Prototype} \\to \\text{Test}',
      variables: [
        { symbol: 'Empathize', description: 'Deep user research, contextual inquiry, shadowing', unit: 'Stage 1' },
        { symbol: 'Define', description: 'Synthesize insights into actionable problem statements', unit: 'Stage 2' },
        { symbol: 'Ideate', description: 'Generate solutions that address defined problems', unit: 'Stage 3' },
        { symbol: 'Prototype', description: 'Build low-fidelity representations for testing', unit: 'Stage 4' },
        { symbol: 'Test', description: 'Validate with real users, iterate on findings', unit: 'Stage 5' },
      ],
      notes: 'Empathize/Define → PRISM Criterion 5 (Customer Need Level). Prototype/Test → PRISM Criterion 1 (Product Advantage). Design Thinking outputs provide the evidence base for credible PRISM scoring.',
    },
    citations: [
      {
        text: 'Brown, T. (2008). "Design Thinking." Harvard Business Review, 86(6), 84–92.',
        url: 'https://hbr.org/2008/06/design-thinking',
      },
      {
        text: 'Brown, T. & Wyatt, J. (2010). "Design Thinking for Social Innovation." Stanford Social Innovation Review, 8(1), 30–35.',
        url: 'https://ssir.org/articles/entry/design_thinking_for_social_innovation',
      },
    ],
    year: 2008,
    tryItHref: '/pipeline',
    tryItLabel: 'Score customer needs',
  },
  {
    id: 'jobs-to-be-done',
    name: 'Jobs to Be Done: Outcome-Driven Innovation Scoring',
    shortName: 'JTBD',
    category: 'complementary',
    description:
      "Ulwick's outcome-driven innovation — opportunity score formula backing PRISM Criterion 5.",
    theory: `Jobs-to-Be-Done (JTBD) theory, popularized by Clayton Christensen and operationalized by Anthony Ulwick's Outcome-Driven Innovation (ODI), reframes innovation around the "job" customers are trying to accomplish. Instead of asking "what features do customers want?", JTBD asks "what job are they hiring this product to do?"

Ulwick's opportunity score formula quantifies unmet needs by combining importance and satisfaction data. Outcomes that are highly important but poorly satisfied represent the greatest innovation opportunities. This directly feeds PRISM Criterion 5 (Customer Need Level) — a high opportunity score provides evidence for scoring the "importance and urgency of customer problem" and "clarity of need in the market" sub-factors.`,
    formula: {
      main: '\\text{Opportunity} = \\text{Importance} + \\max(\\text{Importance} - \\text{Satisfaction},\\; 0)',
      variables: [
        { symbol: 'Importance', description: 'Customer rating of outcome importance', unit: '0–10' },
        { symbol: 'Satisfaction', description: 'Customer rating of satisfaction with current solutions', unit: '0–10' },
        { symbol: 'Opportunity', description: 'Ulwick opportunity score', unit: '0–20' },
      ],
      notes: 'Score >15: Underserved — high opportunity. Score 10–15: Appropriately served. Score <10: Overserved — commoditized. High-scoring outcomes map directly to PRISM CNL sub-factors.',
    },
    citations: [
      {
        text: 'Ulwick, A.W. (2005). What Customers Want: Using Outcome-Driven Innovation to Create Breakthrough Products and Services. McGraw-Hill.',
      },
      {
        text: 'Christensen, C.M., Hall, T., Dillon, K., & Duncan, D.S. (2016). "Know Your Customers\' Jobs to Be Done." Harvard Business Review, 94(9), 54–62.',
        url: 'https://hbr.org/2016/09/know-your-customers-jobs-to-be-done',
      },
    ],
    year: 2005,
    tryItHref: '/pipeline',
    tryItLabel: 'Score customer needs',
  },
  {
    id: 'lean-startup',
    name: 'Lean Startup: Build-Measure-Learn in the agile–stage-gate hybrid',
    shortName: 'Lean Startup',
    category: 'complementary',
    description:
      "Build-Measure-Learn loops that map to the sprints of Cooper's agile–stage-gate hybrid.",
    theory: `The Lean Startup methodology, introduced by Eric Ries, applies scientific experimentation to product development through rapid Build-Measure-Learn iterations. Rather than spending months building a full product before testing market assumptions, Lean Startup advocates building a Minimum Viable Product (MVP), measuring real customer behavior, and learning whether to persevere or pivot.

Cooper recognized the value of this approach and integrated it into his agile–stage-gate hybrid, where Build-Measure-Learn loops operate within each stage of the gate process. Sprints within Stage 3 (Development) and Stage 4 (Testing) use Lean principles — short cycles, validated learning, and pivot-or-persevere decisions. This reduces the risk of building a technically successful product that nobody wants.`,
    formula: {
      main: '\\text{Build} \\to \\text{Measure} \\to \\text{Learn} \\to (\\text{Persevere} \\;|\\; \\text{Pivot})',
      variables: [
        { symbol: 'Build', description: 'Create MVP or smallest testable experiment', unit: 'Stage 1' },
        { symbol: 'Measure', description: 'Collect actionable metrics against hypothesis', unit: 'Stage 2' },
        { symbol: 'Learn', description: 'Validate or invalidate the core assumption', unit: 'Stage 3' },
        { symbol: 'Persevere', description: 'Hypothesis validated — continue on current path', unit: 'Decision' },
        { symbol: 'Pivot', description: 'Hypothesis invalidated — change strategy or recycle at gate', unit: 'Decision' },
      ],
      notes: 'Stage 2 (Scoping): Lean experiments validate assumptions. Stage 3 (Development): Sprint cycles with BML loops. Stage 4 (Testing): Validated learning from beta customers. Pivot criteria: if core value hypothesis is invalidated, recycle the project at the next gate review.',
    },
    citations: [
      {
        text: 'Ries, E. (2011). The Lean Startup: How Today\'s Entrepreneurs Use Continuous Innovation to Create Radically Successful Businesses. Crown Business.',
      },
      {
        text: 'Cooper, R.G. & Sommer, A.F. (2016). "Agile-Stage-Gate: New Idea-to-Launch Method for Manufactured New Products Is Faster, More Responsive." Industrial Marketing Management, 59, 167–180.',
        doi: '10.1016/j.indmarman.2016.10.006',
      },
    ],
    year: 2011,
    tryItHref: '/pipeline',
    tryItLabel: 'View project stages',
  },
  {
    id: 'fuzzy-payoff',
    name: 'Fuzzy Pay-Off: Real Option Valuation Under Uncertainty',
    shortName: 'Fuzzy Pay-Off',
    category: 'complementary',
    description:
      'Triangular fuzzy number approach to project valuation when NPV estimates are uncertain.',
    theory: `The Fuzzy Pay-Off Method (FPOM), introduced by Collan, Fullér, and Mezei (2009), is a real option valuation technique designed for situations where future cash flows cannot be expressed as a single number. Instead of forcing a point estimate, FPOM accepts a triangular fuzzy number — pessimistic, most-likely, and optimistic NPV scenarios — and computes the Real Option Value (ROV) as the possibilistic mean of the positive part of the distribution. This approach is far less data-intensive than traditional real options (Black-Scholes or binomial trees) because it requires no volatility estimate, no risk-free rate, and no option-theoretic pricing model.

FPOM is not a Cooper method (it comes from Collan, Fullér and Mezei); it complements Cooper's ECV by handling early-stage projects where probability estimates are unreliable. Where ECV multiplies point estimates by success probabilities (which are often guesses at Gate 1-2), FPOM encodes uncertainty directly in the NPV range. The result is the ROV: the expected value of proceeding, accounting only for the upside potential. A high ROV with a low Success Factor (P(A+) < 50%) signals a high-variance bet; a high ROV with P(A+) > 70% signals a more confident opportunity.`,
    formula: {
      main: 'ROV = P(A^+) \\times E(A^+)',
      variables: [
        { symbol: 'P(A⁺)', description: 'Positive area fraction: the share of the fuzzy NPV above zero, not a probability', unit: '0–1' },
        { symbol: 'E(A⁺)', description: 'Possibilistic mean of the positive part of the fuzzy NPV', unit: '$' },
        { symbol: 'ROV', description: 'Real Option Value — expected upside from proceeding', unit: '$' },
        { symbol: 'α', description: 'Left spread: most-likely minus pessimistic NPV', unit: '$' },
        { symbol: 'β', description: 'Right spread: optimistic minus most-likely NPV', unit: '$' },
        { symbol: 'Ã', description: 'Triangular fuzzy number (pessimistic, most-likely, optimistic)', unit: 'triple' },
      ],
      notes: 'Four cases: (1) all-positive: P(A⁺)=1, ROV=possibilistic mean; (2) straddle a>0: partial positive area formula; (3) straddle a≤0: right-tail formula; (4) all-negative: ROV=0. Possibilistic mean = a + (β−α)/6.',
    },
    citations: [
      {
        text: 'Collan, M., Fullér, R., & Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." Journal of Applied Mathematics and Decision Sciences, Article 238196.',
        doi: '10.1155/2009/238196',
      },
      {
        text: 'Hassanzadeh, F., Collan, M., & Modarres, M. (2012). "A Practical Approach to R&D Portfolio Selection Using the Fuzzy Pay-Off Method." IEEE Transactions on Fuzzy Systems, 20(4), 615–622.',
        doi: '10.1109/TFUZZ.2011.2180380',
      },
    ],
    year: 2009,
    // The calculator sits just above the call to action; a project's Fuzzy Pay-Off tab is the next step.
    tryItHref: '/pipeline',
    tryItLabel: 'Value a project',
  },
  {
    id: 'innovation-ambition-matrix',
    name: 'Ambition Matrix: The 70/20/10 Allocation Framework',
    shortName: 'Ambition Matrix',
    category: 'complementary',
    description:
      'Nagji & Tuff\'s 70/20/10 framework, a split to start strategic buckets from.',
    theory: `The Innovation Ambition Matrix, published by Nagji and Tuff in Harvard Business Review (2012), is the source of the 70/20/10 split. Cooper's Strategic Buckets can start from it, but the figures are theirs, not his. It maps innovation initiatives on two dimensions: "where to play" (existing to new markets) and "how to win" (existing to new capabilities).

The matrix identifies three zones — core (incremental), adjacent, and transformational — and recommends allocating roughly 70% of innovation resources to core, 20% to adjacent, and 10% to transformational initiatives. The matrix provides strategic guardrails that prevent portfolios from over-indexing on safe incremental projects at the expense of future growth.`,
    formula: {
      main: '70\\% \\;\\text{Core} \\;/\\; 20\\% \\;\\text{Adjacent} \\;/\\; 10\\% \\;\\text{Transformational}',
      variables: [
        { symbol: 'Core', description: 'Incremental improvements to existing products and markets', unit: '~70% spend' },
        { symbol: 'Adjacent', description: 'Expansion into related markets or capabilities', unit: '~20% spend' },
        { symbol: 'Transformational', description: 'Disruptive, new-to-world innovation', unit: '~10% spend' },
      ],
      notes: 'Inverse ROI distribution: Core ~10% of long-term cumulative ROI, Adjacent ~20%, Transformational ~70%. The 70/20/10 resource split produces an inverted return profile — small bets on transformational initiatives generate outsized long-term value.',
    },
    citations: [
      {
        text: 'Nagji, B. & Tuff, G. (2012). "Managing Your Innovation Portfolio." Harvard Business Review, 90(5), 66–74.',
        url: 'https://hbr.org/2012/05/managing-your-innovation-portfolio',
      },
    ],
    year: 2012,
    tryItHref: '/pipeline',
    tryItLabel: 'View strategic buckets',
  },
  {
    id: 'premortem',
    name: 'Premortem: Ask Why the Project Failed Before It Does',
    shortName: 'Premortem',
    category: 'complementary',
    description: 'The team supposes the project has failed and writes down why; the reasons join the risk register.',
    theory: `Gary Klein's premortem (2007) opens with a statement, not a question: the project has failed. Each person writes down why, alone, for a few minutes. Then each reads out one reason in turn until every reason is recorded. It gives people who see a problem a way to say so before the money is spent.

**What is known.** Mitchell, Russo and Pennington (1989) found that people explaining an outcome they were told was certain gave longer explanations with more specific events in them. A small study of the premortem itself (Veinott, Klein and Wiggins, 2010) found that it lowered confidence in a plan.

**What is not known.** Neither study shows that a premortem makes an estimate of success more accurate, or that projects do better for it. Take its reasons as risks to rate and reduce, not as evidence for a probability.

On a project page, Premortem on the Risks and Assumptions card takes the reasons one to a line. Each one the team keeps gets a category, a likelihood and an impact, and joins the risk register.`,
    formula: {
      main: '\\text{It has failed} \\to \\text{Write why, alone} \\to \\text{Read out in turn} \\to \\text{Rate} \\to \\text{Risk register}',
      variables: [
        { symbol: 'Reason', description: 'Why the project failed, in the words of whoever wrote it', unit: 'text' },
        { symbol: 'Likelihood', description: 'How likely the team thinks it is', unit: 'Low to High' },
        { symbol: 'Impact', description: 'How much it would cost the project', unit: 'Low to High' },
      ],
    },
    citations: [
      {
        text: 'Klein, G. (2007). "Performing a Project Premortem." Harvard Business Review, 85(9), 18–19.',
        url: 'https://hbr.org/2007/09/performing-a-project-premortem',
      },
      {
        text: 'Mitchell, D.J., Russo, J.E. & Pennington, N. (1989). "Back to the Future: Temporal Perspective in the Explanation of Events." Journal of Behavioral Decision Making, 2(1), 25–38.',
        doi: '10.1002/bdm.3960020103',
      },
      {
        text: 'Veinott, B., Klein, G.A. & Wiggins, S.L. (2010). "Evaluating the Effectiveness of the PreMortem Technique on Plan Confidence." Proceedings of the 7th International ISCRAM Conference.',
      },
    ],
    year: 2007,
    tryItHref: '/pipeline',
    tryItLabel: 'Open a project',
  },
  {
    id: 'discovery-driven-planning',
    name: 'Discovery-Driven Planning: Test What Must Be True Before You Spend on It',
    shortName: 'Discovery-Driven Planning',
    category: 'complementary',
    description: 'Write down what must be true for a project to work, and name the gate that tests each statement.',
    theory: `A plan for something new rests on more assumptions than facts. Rita McGrath and Ian MacMillan (1995) propose to write the assumptions down, say how each one is measured, and let the milestones test them, so that the large spending waits until the last milestone shows it is justified. They also ask for a keeper of the assumptions, whose task is to see each one checked.

**How Pippin uses it.** The Risks and Assumptions card on a project page keeps what must be true, its test, its owner and the gate that tests it. The gate review lists the ones due and still untested, and the meeting answers each: held up, or proved wrong. An assumption never blocks a Go and changes no number. One proved wrong between gates is a signal for a review, since the plan agreed at the last gate rested on it; what it does to the costs, the cash flows and the chances is for the team to enter.

**An assumption is not a risk.** A risk says what could go wrong, and the team reduces it. An assumption says what must be true, and the team tests it.

**What the evidence is.** The 1995 article proposes the method and does not test it. The nearest test is a randomized trial of 116 Italian startups: the founders taught to state hypotheses and test them did better, and dropped weak ideas more precisely (Camuffo et al., 2020). Startups are not materials firms, so read it as support for testing assumptions, not as proof of this method. Pippin leaves out the reverse income statement, the article's other half.`,
    formula: {
      main: '\\text{Must be true} \\to \\text{Test} \\to \\text{Gate} \\to (\\text{Held up} \\;|\\; \\text{Proved wrong})',
      variables: [
        { symbol: 'Must be true', description: 'A statement the project fails without', unit: 'text' },
        { symbol: 'Test', description: 'How the team finds out', unit: 'text' },
        { symbol: 'Gate', description: 'The gate that needs the answer', unit: '1–5' },
        { symbol: 'Held up', description: 'The test showed it is true', unit: 'answer' },
        { symbol: 'Proved wrong', description: 'The test showed it is not, so the plan needs new numbers', unit: 'answer' },
      ],
    },
    citations: [
      {
        text: 'McGrath, R.G. & MacMillan, I.C. (1995). "Discovery-Driven Planning." Harvard Business Review, 73(4), 44–54.',
        url: 'https://hbr.org/1995/07/discovery-driven-planning',
      },
      {
        text: 'Camuffo, A., Cordova, A., Gambardella, A. & Spina, C. (2020). "A Scientific Approach to Entrepreneurial Decision Making: Evidence from a Randomized Control Trial." Management Science, 66(2), 564–586.',
        doi: '10.1287/mnsc.2018.3249',
      },
    ],
    year: 1995,
    tryItHref: '/pipeline',
    tryItLabel: 'Open a project',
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

/** The frameworks with an interactive calculator, in the order the Calculators page lists them. */
export const CALCULATOR_IDS: ReadonlySet<string> = new Set([
  'prism',
  'ecv-standard',
  'ecv-gate-specific',
  'success-probabilities',
  'success-screen',
  'productivity-index',
  'npvi',
  'fuzzy-payoff',
]);

export const COOPER_FRAMEWORKS = cooperFrameworks;
export const COMPLEMENTARY_FRAMEWORKS = complementaryFrameworks;
