/**
 * Specialty-materials demo portfolio: the default sample data.
 *
 * A fictional specialty-polymer business (colorants, additives, engineered
 * compounds, TPEs, recycled-content grades). Every company, product, customer,
 * person and number here is invented. Stored PRISM results and financials are
 * computed with the app's own calculators, so they always match the formulas.
 */

import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import { PRISM_CRITERIA_VERSION } from '@/modules/projects/model/prism-evaluation';
import type { PrismEvaluationModel } from '@/modules/projects/model/prism-evaluation';
import { raterScores, type Scores, type Spread } from './demo-scores';
import { beforeSpending, calculateAllFinancials } from '@/modules/financials/model';
import { derived, inputs } from './demo-financials';
import { calculateAllPrism } from '@/modules/prism/model/prism-calculator';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model/ps-model';
import { gateSnapshot } from '@/modules/gates/model/decision-outcome';
import type { KeyResult, Objective, ScorecardRecord } from '@/modules/strategy/model';

export const MATERIALS_PORTFOLIO_ID = 'demo-portfolio-materials';

function evaluation(
  projectId: string,
  name: string,
  scoredAt: string,
  spread: Spread,
  raters: { id: string; name: string; scores: Scores }[],
  aiRuns: { id: string; model: string; scores: Scores }[] = [],
): PrismEvaluationModel {
  const scored = {
    raters: [
      ...raters.map((r) => ({ id: r.id, name: r.name, type: 'human' as const, scoredAt })),
      ...aiRuns.map((r) => ({ id: r.id, name: `Sample run (${r.model})`, type: 'ai-generated' as const, model: r.model, scoredAt })),
    ],
    raterScores: [...raters, ...aiRuns].map((r) => raterScores(r.id, r.scores, spread)),
  };
  return {
    id: `eval-${projectId}`,
    projectId,
    name,
    mode: raters.length > 1 ? 'group' : 'individual',
    ...scored,
    calculations: calculateAllPrism(scored, DEFAULT_PS_MODEL),
    criteriaVersion: PRISM_CRITERIA_VERSION,
    createdAt: scoredAt,
    updatedAt: scoredAt,
  };
}

const flows = (...amounts: number[]) => amounts.map((amount, i) => ({ year: i + 1, amount }));

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

const pcrColor: PrismProject = {
  id: 'proj-pcr-color-concentrate',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'PCR-Ready Color Concentrate',
  description:
    'Color concentrate that holds shade and opacity in bottles made with up to 50% post-consumer recycled HDPE, where the gray, variable base resin shifts color from lot to lot.',
  canvas: {
    productDescription: 'Color concentrate let down at 2-4% in HDPE blow molding, with a pigment and dispersant package tuned for 30-50% PCR base resin.',
    targetMarket: 'Bottle makers for household chemicals and personal care moving to 30-50% recycled HDPE.',
    valueProposition: 'Holds shade to ΔE under 1.0 across PCR lots, so bottle makers stop rejecting lots as recycled content rises.',
    technicalApproach: 'Rev B pigment package with a higher-opacity white and a dispersant that wets the gray PCR base; shade checked against a panel of PCR lots.',
    competitiveLandscape: 'Standard concentrates drift once PCR passes 30%; adding more pigment raises cost and still misses shade.',
  },
  stage: 'launch',
  gateNumber: 5,
  innovationType: 'incremental',
  status: 'active',
  trl: 9,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'VP Packaging Solutions',
  lead: 'Maya Okafor',
  teamMembers: [
    { id: 'tm-mo', name: 'Maya Okafor', role: 'Project Leader', allocationPercent: 60 },
    { id: 'tm-dr', name: 'Daniel Reyes', role: 'Color Lab Lead', allocationPercent: 80 },
    { id: 'tm-gl', name: 'Grace Liu', role: 'Market Development', allocationPercent: 40 },
  ],
  stakeholders: [
    { id: 'sh-hcb', name: 'Household-chemicals bottle maker', role: 'Lead Customer', influence: 'high' },
    { id: 'sh-ops', name: 'Plant Operations', role: 'Manufacturing', influence: 'medium' },
  ],
  vocEvidenceNotes:
    'Interviews with 11 bottle makers: 9 rejected lots once PCR content passed 30%. Two committed to plant trials before Gate 4.',
  technologyNewness: 'familiar',
  marketNewness: 'base',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: sold to the same bottle makers (LMS1); shade matching is the lab's strength (LMS2 +1); the
    // strategy has led with virgin-resin colors, so a PCR pitch is newer (LMS3 -1). CNL: makers name the
    // shade drift exactly (CNL2 +1); only those past 30% PCR face it yet (CNL3 -1). EF: the pigments are
    // already cleared, with nothing new to approve (both at the criterion score).
    evaluation('proj-pcr-color-concentrate', 'Gate 5 Review', '2026-10-20T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, 1, -1] }, [
      { id: 'rater-mo', name: 'Maya Okafor', scores: [8, 8, 8, 7, 8, 9, 9] },
      { id: 'rater-gl', name: 'Grace Liu', scores: [8, 7, 9, 7, 9, 9, 9] },
    ]),
  ],
  financials: inputs({
    devCost: 350000,
    commercializationCost: 450000,
    validationCost: 220000,
    feasibilityCost: 60000,
    discountRate: 0.05,
    cashFlows: flows(900000, 1800000, 2400000, 2600000, 2600000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 1,
    probabilityValidationSuccess: 1,
    probabilityCommercialSuccess: 0.85,
    plannedCostByStage: { development: 300000, testing: 200000 },
    actualCostByStage: { development: 340000, testing: 230000 },
  }),
  tags: ['color', 'pcr', 'packaging'],
  createdAt: '2025-03-10T09:00:00Z',
  updatedAt: '2026-11-04T09:00:00Z',
  stageChangedAt: '2026-10-21T09:00:00Z',
  projectedGateDates: { '4': '2026-07-31', '5': '2026-10-15' },
  targetLaunchDate: '2027-02-01',
  customerQualifications: [
    {
      id: 'cq-pcr-1',
      customer: 'Household-chemicals bottle maker',
      stage: 'first-order',
      trials: [
        { id: 'lt-pcr-1', date: '2026-04-14', grade: 'PCR-Ready Blue', result: 'fail', note: 'Shade drift ΔE 2.1 across PCR lots' },
        { id: 'lt-pcr-2', date: '2026-05-20', grade: 'PCR-Ready Blue rev B', result: 'pass', note: 'ΔE under 1.0 at 50% PCR' },
      ],
    },
    {
      id: 'cq-pcr-2',
      customer: 'Personal-care packaging converter',
      stage: 'spec-approval',
      trials: [{ id: 'lt-pcr-3', date: '2026-07-08', grade: 'PCR-Ready White', result: 'pass' }],
    },
    {
      id: 'cq-pcr-3',
      customer: 'Food-tray thermoformer',
      stage: 'plant-trial',
      trials: [{ id: 'lt-pcr-4', date: '2026-11-03', grade: 'PCR-Ready Black', result: 'pending' }],
    },
  ],
  mrl: 8,
  scaleUpStage: 'first-production',
  endMarkets: ['packaging', 'consumer'],
  sustainability: ['recycled-content', 'design-for-recycling'],
  okrIds: ['okr-circular'],
  keyResultIds: ['okr-circular-kr-1'],
};

const hffrNylon: PrismProject = {
  id: 'proj-hffr-pa6',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Halogen-Free Flame-Retardant PA6',
  description:
    'Flame-retardant nylon 6 compound without halogens, rated V-0 at 0.8 mm, for EV battery-module frames and high-voltage connectors.',
  canvas: {
    productDescription: 'Halogen-free flame-retardant PA6 compound, UL 94 V-0 at 0.8 mm and glow-wire 850 °C, for battery-module frames and high-voltage connectors.',
    targetMarket: 'EV battery-pack and high-voltage connector makers whose sourcing rules now require halogen-free materials.',
    valueProposition: 'V-0 at thin walls without halogens, keeping the tracking index connectors need and the strength of the current PA6 grade.',
    technicalApproach: 'Phosphinate and synergist package in PA6 on the twin-screw line; Rev C passed glow-wire at 850 °C.',
    competitiveLandscape: 'Brominated PA6 grades meet the flame spec but fail the new sourcing rules; halogen-free PA66 grades cost more and need redesigned parts.',
  },
  stage: 'testing',
  gateNumber: 4,
  innovationType: 'adjacent',
  status: 'active',
  trl: 7,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Mobility & Electrification',
  lead: 'Tomás Herrera',
  teamMembers: [
    { id: 'tm-th', name: 'Tomás Herrera', role: 'Project Leader', allocationPercent: 80 },
    { id: 'tm-ab', name: 'Aisha Bello', role: 'Compounding Engineer', allocationPercent: 100 },
    { id: 'tm-kw', name: 'Kenji Watanabe', role: 'Applications Engineer', allocationPercent: 70 },
  ],
  stakeholders: [
    { id: 'sh-bps', name: 'Tier 1 battery-pack supplier', role: 'Lead Customer', influence: 'high' },
    { id: 'sh-reg', name: 'Regulatory Affairs', role: 'Compliance', influence: 'medium' },
  ],
  vocEvidenceNotes:
    '14 interviews with battery and connector engineers: halogen-free is now a sourcing requirement at 5. Glow-wire and tracking-index tests set the spec.',
  technologyNewness: 'new',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: sold through the current compounds channel (LMS1); applications engineering at the customer
    // is a strength (LMS2 +1); the strategy sells on price and performance, this grade on compliance
    // (LMS3 -1). CNL: halogen-free is a written sourcing rule (CNL2 +1); buyers are battery-pack and
    // high-voltage connector makers only (CNL3 -1). EF: going halogen-free clears the restricted-
    // substance hurdle brominated grades face (EF1 +1); UL 94 and glow-wire listings take months and
    // fees (EF2 -1). The team splits on LMS (σ over 1.5, a debate zone): Tomás counts on the compounds
    // channel, Kenji doubts it sells a compliance grade. Each criterion's mean, so the total and Ps, is unchanged.
    evaluation('proj-hffr-pa6', 'Gate 4 Review', '2026-08-12T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, 1, -1], EF: [1, -1] }, [
      { id: 'rater-th', name: 'Tomás Herrera', scores: [8, 6, 9, 8, 8, 5, 7] },
      { id: 'rater-kw', name: 'Kenji Watanabe', scores: [8, 8, 5, 8, 9, 7, 8] },
      { id: 'rater-ab', name: 'Aisha Bello', scores: [7, 8, 6, 7, 8, 7, 7] },
    ], [
      { id: 'ai-hffr-claude', model: 'Claude', scores: [7, 6, 6, 7, 7, 5, 6] },
      { id: 'ai-hffr-perplexity', model: 'Perplexity Pro', scores: [7, 7, 6, 7, 8, 5, 6] },
      { id: 'ai-hffr-deepseek', model: 'DeepSeek', scores: [8, 7, 7, 8, 8, 6, 7] },
    ]),
  ],
  financials: inputs({
    devCost: 1400000,
    commercializationCost: 900000,
    validationCost: 650000,
    feasibilityCost: 120000,
    discountRate: 0.05,
    cashFlows: flows(1200000, 2800000, 3900000, 4400000, 4400000, 3800000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 1,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.7,
    plannedCostByStage: { development: 1200000, testing: 500000 },
    actualCostByStage: { development: 1350000, testing: 210000 },
  }),
  tags: ['nylon', 'flame-retardant', 'ev'],
  createdAt: '2025-02-03T09:00:00Z',
  updatedAt: '2026-11-18T09:00:00Z',
  stageChangedAt: '2026-08-13T09:00:00Z',
  nextGateDate: '2027-03-10',
  projectedGateDates: { '3': '2025-12-15', '4': '2026-08-01', '5': '2027-03-01' },
  targetLaunchDate: '2027-09-15',
  customerQualifications: [
    {
      id: 'cq-hffr-1',
      customer: 'Tier 1 battery-pack supplier',
      stage: 'plant-trial',
      trials: [
        { id: 'lt-hffr-1', date: '2026-05-06', grade: 'HFFR PA6 GF30', result: 'fail', note: 'Missed glow-wire at 850 °C' },
        { id: 'lt-hffr-2', date: '2026-06-24', grade: 'HFFR PA6 GF30 rev C', result: 'pass', note: 'V-0 at 0.8 mm; glow-wire met' },
        { id: 'lt-hffr-3', date: '2026-11-18', grade: 'HFFR PA6 GF30 rev C', result: 'pending', note: 'Molding trial on the production tool' },
      ],
    },
    {
      id: 'cq-hffr-2',
      customer: 'Connector manufacturer',
      stage: 'lab-trial',
      trials: [{ id: 'lt-hffr-4', date: '2026-10-02', grade: 'HFFR PA6 unfilled', result: 'pass' }],
    },
  ],
  mrl: 6,
  scaleUpStage: 'pilot',
  endMarkets: ['transportation', 'electrical-electronics'],
  sustainability: ['safer-chemistry'],
  okrIds: ['okr-electrify'],
  keyResultIds: ['okr-electrify-kr-1'],
  risks: [
    {
      id: 'risk-hffr-listing', title: 'The UL 94 listing slips past Gate 5', category: 'regulatory', likelihood: 'medium', impact: 'medium',
      owner: 'Kenji Watanabe', mitigation: 'File on the rev C data now; keep a lab slot in January.', reviewDate: '2027-01-29', status: 'open', createdAt: '2026-08-13T09:00:00Z',
    },
  ],
};

const antimicrobial: PrismProject = {
  id: 'proj-antimicrobial-mb',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Antimicrobial Masterbatch for Device Housings',
  description:
    'Antimicrobial masterbatch for polycarbonate and ABS housings of reusable medical devices, built to survive daily hospital disinfectant wipes.',
  canvas: {
    targetMarket: 'Makers of reusable medical devices with PC and ABS housings wiped with disinfectant every day.',
    valueProposition: 'Housings keep their antimicrobial effect and resist cracking and yellowing under daily quaternary-ammonium wipes, with biocompatibility data ready.',
    technicalApproach: 'Silver-ion additive in a chemical-resistant carrier; wipe-and-stress tests on molded housings over 1,000 cycles.',
    competitiveLandscape: 'Antimicrobial masterbatches exist, but none pairs the additive with disinfectant resistance, so device makers switch resins to stop cracking.',
  },
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Healthcare Materials',
  lead: 'Lena Fischer',
  teamMembers: [
    { id: 'tm-lf', name: 'Lena Fischer', role: 'Project Leader', allocationPercent: 70 },
    { id: 'tm-rm', name: 'Ravi Menon', role: 'Polymer Chemist', allocationPercent: 100 },
    { id: 'tm-hk', name: 'Hannah Kowal', role: 'Regulatory Specialist', allocationPercent: 40 },
  ],
  stakeholders: [
    { id: 'sh-dx', name: 'Diagnostic-device OEM', role: 'Lead Customer', influence: 'high' },
    { id: 'sh-qr', name: 'Quality & Regulatory', role: 'Compliance', influence: 'high' },
  ],
  vocEvidenceNotes:
    '9 device makers: housings crack and discolor under quaternary-ammonium wipes; 6 want a grade with biocompatibility data ready.',
  technologyNewness: 'familiar',
  marketNewness: 'new',
  prismEvaluations: [
    // Three raters split on marketing leverage (3 vs 6-7): a debate zone to settle at the gate.
    // Sub-factor scores.
    // LMS: masterbatch technical service carries over (LMS2 +1); reusable medical devices sit outside
    // the current marketing strategy (LMS3 -1). CNL: cracking from disinfectant wipes is documented in
    // device makers' complaints (CNL2 +1); reusable-device housings are a small base (CNL3 -1). EF:
    // antimicrobial claims fall under biocide rules (EF1 -1); the silver-ion additive is already
    // registered, so approvals reuse its file (EF2 +1).
    evaluation('proj-antimicrobial-mb', 'Gate 3 Review', '2026-05-14T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, 1, -1], EF: [-1, 1] }, [
      { id: 'rater-lf', name: 'Lena Fischer', scores: [7, 8, 6, 7, 8, 6, 7] },
      { id: 'rater-rm', name: 'Ravi Menon', scores: [6, 7, 3, 7, 7, 5, 6] },
      { id: 'rater-hk', name: 'Hannah Kowal', scores: [7, 8, 7, 6, 8, 6, 7] },
    ]),
  ],
  financials: inputs({
    devCost: 950000,
    commercializationCost: 700000,
    validationCost: 650000,
    feasibilityCost: 110000,
    discountRate: 0.05,
    cashFlows: flows(600000, 1600000, 2600000, 3100000, 3100000, 2800000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.75,
    probabilityCommercialSuccess: 0.8,
  }),
  tags: ['masterbatch', 'healthcare', 'antimicrobial'],
  createdAt: '2025-06-16T09:00:00Z',
  updatedAt: '2026-09-09T09:00:00Z',
  stageChangedAt: '2026-05-15T09:00:00Z',
  nextGateDate: '2027-05-20',
  projectedGateDates: { '2': '2025-11-30', '3': '2026-05-01', '4': '2027-05-01' },
  targetLaunchDate: '2028-03-31',
  customerQualifications: [
    {
      id: 'cq-am-1',
      customer: 'Diagnostic-device OEM',
      stage: 'lab-trial',
      trials: [
        { id: 'lt-am-1', date: '2026-09-09', grade: 'AM-PC 2%', result: 'pass', note: 'No cracking after 500 wipe cycles' },
      ],
    },
    { id: 'cq-am-2', customer: 'Hospital-bed manufacturer', stage: 'sample-request', trials: [] },
  ],
  mrl: 4,
  scaleUpStage: 'lab',
  endMarkets: ['healthcare'],
  okrIds: ['okr-healthcare'],
  keyResultIds: ['okr-healthcare-kr-1'],
  assumptions: [
    {
      id: 'assume-am-premium', text: 'Device makers pay a premium for wipe resistance', test: 'Price interviews with 5 device makers', gate: 3, owner: 'Lena Fischer',
      result: { held: true, note: '4 of 5 accept it for a grade with biocompatibility data', at: '2026-05-08T09:00:00Z' }, createdAt: '2025-12-15T09:00:00Z',
    },
    {
      id: 'assume-am-wipes', text: 'Molded housings pass 1,000 wipe cycles without cracking', test: 'Wipe-and-stress test on the lead customer\'s part', gate: 4,
      owner: 'Ravi Menon', createdAt: '2026-05-15T09:00:00Z',
    },
  ],
};

const bioTpe: PrismProject = {
  id: 'proj-bio-tpe',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Bio-Based Soft-Touch TPE',
  description:
    'Thermoplastic elastomer with 40% bio-based carbon for overmolded grips on razors, toothbrushes and power tools, matching the feel of the current grade.',
  canvas: {
    targetMarket: 'Brand owners of razors, toothbrushes and power tools with 2030 bio-based targets.',
    valueProposition: '40% bio-based carbon in overmolded grips with the same feel and bond to PP as the current grade.',
    technicalApproach: 'Styrenic TPE with bio-based oil and filler, tuned for hardness and PP adhesion; bond tested on customer tools.',
    competitiveLandscape: 'Bio-based TPEs on the market trade feel or PP bonding for bio content, which has kept brand owners on fossil grades.',
  },
  stage: 'business-case',
  gateNumber: 2,
  innovationType: 'adjacent',
  status: 'active',
  trl: 4,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Consumer & Industrial',
  lead: 'Owen Brady',
  teamMembers: [
    { id: 'tm-ob', name: 'Owen Brady', role: 'Project Leader', allocationPercent: 50 },
    { id: 'tm-sm', name: 'Sofia Marino', role: 'TPE Formulator', allocationPercent: 100 },
  ],
  stakeholders: [{ id: 'sh-pcb', name: 'Personal-care brand owner', role: 'Target Customer', influence: 'high' }],
  vocEvidenceNotes:
    '7 brand owners have 2030 bio-based targets; 4 would pay a 15% premium if feel and bonding to PP match the current grade.',
  technologyNewness: 'familiar',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: soft-touch overmolding support is a strength (LMS2 +1); bio-based claims are a new message
    // for the strategy (LMS3 -1). CNL: brand targets are 2030 goals, not yet specs (CNL2 -1); many brand
    // owners hold such targets (CNL3 +1). EF: consumer grips need no approvals (both at the criterion
    // score).
    evaluation('proj-bio-tpe', 'Gate 3 Pre-Review', '2026-09-30T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, -1, 1] }, [
      { id: 'rater-ob', name: 'Owen Brady', scores: [7, 6, 6, 7, 7, 6, 9] },
    ]),
  ],
  financials: inputs({
    devCost: 700000,
    commercializationCost: 450000,
    validationCost: 400000,
    feasibilityCost: 90000,
    discountRate: 0.05,
    cashFlows: flows(400000, 1100000, 1600000, 1800000, 1800000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 0.75,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.7,
  }),
  tags: ['tpe', 'bio-based', 'consumer'],
  createdAt: '2025-10-06T09:00:00Z',
  updatedAt: '2026-11-12T09:00:00Z',
  stageChangedAt: '2026-04-29T09:00:00Z',
  nextGateDate: '2027-01-27',
  projectedGateDates: { '2': '2026-04-30', '3': '2027-01-31' },
  targetLaunchDate: '2027-12-01',
  customerQualifications: [
    { id: 'cq-tpe-1', customer: 'Personal-care brand owner', stage: 'sample-request', trials: [] },
    {
      id: 'cq-tpe-2',
      customer: 'Power-tool brand',
      stage: 'lab-trial',
      trials: [
        { id: 'lt-tpe-1', date: '2026-11-12', grade: 'BioTPE 60A', result: 'fail', note: 'Peel strength to PP 30% below spec' },
      ],
    },
  ],
  mrl: 3,
  scaleUpStage: 'lab',
  endMarkets: ['consumer', 'industrial'],
  sustainability: ['bio-based'],
  okrIds: ['okr-circular'],
  keyResultIds: ['okr-circular-kr-1'],
};

const longGlassPp: PrismProject = {
  id: 'proj-long-glass-pp',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Long-Glass PP for Metal Replacement',
  description:
    'Long-glass-fiber polypropylene for seat frames and battery trays, cutting part weight about 40% against stamped steel.',
  canvas: {
    targetMarket: 'Tier 1 seating and battery-tray suppliers redesigning structures for EV platforms.',
    valueProposition: 'About 40% lighter than stamped-steel seat frames and battery trays, with several steel parts molded as one.',
  },
  stage: 'scoping',
  gateNumber: 1,
  innovationType: 'adjacent',
  status: 'active',
  trl: 4,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Mobility & Electrification',
  lead: 'Ben Adeyemi',
  teamMembers: [
    { id: 'tm-ba', name: 'Ben Adeyemi', role: 'Project Leader', allocationPercent: 40 },
    { id: 'tm-cd', name: 'Claire Dubois', role: 'Simulation Engineer', allocationPercent: 50 },
  ],
  stakeholders: [{ id: 'sh-seat', name: 'Seating supplier', role: 'Development Partner', influence: 'medium' }],
  vocEvidenceNotes:
    '5 Tier 1 suppliers are redesigning seat structures for EV platforms; crash performance at -30 °C is the open question.',
  technologyNewness: 'new',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: structural design support for metal replacement is not yet a strength (LMS2 -1);
    // lightweighting is the stated mobility strategy (LMS3 +1). CNL: EV platform weight targets are
    // explicit (CNL2 +1); few Tier 1s redesign seat frames and trays at once (CNL3 -1). EF: no approvals
    // beyond the automaker's own part tests (both at the criterion score).
    evaluation('proj-long-glass-pp', 'Gate 2 Review', '2026-06-18T10:00:00Z', { LMS: [0, -1, 1], CNL: [0, 1, -1] }, [
      { id: 'rater-ba', name: 'Ben Adeyemi', scores: [6, 7, 5, 6, 6, 5, 6] },
    ]),
  ],
  financials: inputs({
    devCost: 1500000,
    commercializationCost: 1100000,
    validationCost: 900000,
    feasibilityCost: 250000,
    discountRate: 0.05,
    cashFlows: flows(1500000, 3200000, 4500000, 5000000, 5000000),
    probabilityFeasibilitySuccess: 0.6,
    probabilityDevelopmentSuccess: 0.6,
    probabilityValidationSuccess: 0.75,
    probabilityCommercialSuccess: 0.5,
  }),
  tags: ['compound', 'lightweighting', 'ev'],
  createdAt: '2026-01-12T09:00:00Z',
  updatedAt: '2026-06-19T09:00:00Z',
  stageChangedAt: '2026-06-19T09:00:00Z',
  nextGateDate: '2027-02-17',
  projectedGateDates: { '2': '2026-06-30', '3': '2027-02-15' },
  targetLaunchDate: '2028-09-30',
  mrl: 3,
  scaleUpStage: 'lab',
  endMarkets: ['transportation', 'industrial'],
  sustainability: ['lightweighting'],
  okrIds: ['okr-electrify'],
  keyResultIds: ['okr-electrify-kr-2'],
};

const laserMark: PrismProject = {
  id: 'proj-laser-mark',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Laser-Marking Additive for Dark Polymers',
  description:
    'Additive that gives crisp light-on-dark laser marks on black PP and PBT for cable jackets and connector housings, replacing inkjet printing.',
  stage: 'discovery',
  gateNumber: 1,
  innovationType: 'incremental',
  status: 'active',
  trl: 3,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'Chief Technology Officer',
  lead: 'Kenji Watanabe',
  teamMembers: [{ id: 'tm-kw', name: 'Kenji Watanabe', role: 'Project Leader', allocationPercent: 20 }],
  stakeholders: [],
  technologyNewness: 'base',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: sold to the current cable and connector accounts on the current strategy (all at the criterion
    // score). CNL: makers live with inkjet and have not priced the saving (CNL2 -1); every black cable
    // jacket and housing is a candidate (CNL3 +1). EF: the additive is already cleared (both at the
    // criterion score).
    evaluation('proj-laser-mark', 'Gate 1 Screen', '2026-11-05T10:00:00Z', { CNL: [0, -1, 1] }, [
      { id: 'rater-kw', name: 'Kenji Watanabe', scores: [6, 5, 7, 5, 6, 8, 8] },
    ]),
  ],
  financials: inputs({
    devCost: 300000,
    commercializationCost: 200000,
    validationCost: 150000,
    feasibilityCost: 80000,
    discountRate: 0.05,
    cashFlows: flows(300000, 700000, 900000, 900000),
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.8,
    probabilityValidationSuccess: 0.85,
    probabilityCommercialSuccess: 0.7,
  }),
  tags: ['additive', 'laser-marking'],
  createdAt: '2026-09-21T09:00:00Z',
  updatedAt: '2026-11-05T09:00:00Z',
  nextGateDate: '2027-01-13',
  targetLaunchDate: '2028-01-31',
  mrl: 2,
  scaleUpStage: 'lab',
  endMarkets: ['electrical-electronics', 'industrial'],
};

const chemRecycledPe: PrismProject = {
  id: 'proj-chem-recycled-pe',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Chemically Recycled PE Film Grade',
  description:
    'Film grade made from pyrolysis-oil feedstock under mass balance, aiming to match virgin LLDPE on gels, odor and dart impact for food-contact pouches.',
  canvas: {
    targetMarket: 'Brand owners and converters of food-contact flexible pouches that need recycled content by 2030.',
    valueProposition: 'Certified recycled content for food-contact film that runs like virgin LLDPE on gels, odor and dart impact.',
    technicalApproach: 'Pyrolysis-oil feedstock polymerized under mass balance; gels and odor checked on a blown-film line against virgin LLDPE.',
    competitiveLandscape: 'Mechanically recycled PE cannot meet food contact; other certified grades are short on supply and priced well above virgin.',
  },
  stage: 'development',
  gateNumber: 3,
  innovationType: 'transformational',
  status: 'red-flag',
  trl: 6,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Packaging Solutions',
  lead: 'Priya Natarajan',
  teamMembers: [
    { id: 'tm-pn', name: 'Priya Natarajan', role: 'Project Leader', allocationPercent: 100 },
    { id: 'tm-ih', name: 'Ingrid Holm', role: 'Process Engineer', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh-flex', name: 'Flexible-packaging converter', role: 'Lead Customer', influence: 'high' },
    { id: 'sh-feed', name: 'Feedstock supplier', role: 'Supply Partner', influence: 'high' },
  ],
  vocEvidenceNotes:
    '6 brand owners need recycled content in food-contact flexible packs by 2030; mechanical recycling cannot meet food contact, so they will pay for certified chemical recycling.',
  technologyNewness: 'new',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: film grades are a thin line in this business's sales (LMS2 -1); circular-content grades are
    // the strategy's centerpiece (LMS3 +1). CNL: recycled-content commitments are public and specific,
    // and pouch makers are many (all at the criterion score). EF: food contact needs a no-objection
    // letter for the recycled content (EF1 -1); the mass-balance certification is already in hand
    // (EF2 +1).
    evaluation('proj-chem-recycled-pe', 'Gate 3 Review', '2026-02-24T10:00:00Z', { LMS: [0, -1, 1], EF: [-1, 1] }, [
      { id: 'rater-pn', name: 'Priya Natarajan', scores: [9, 7, 5, 8, 7, 4, 8] },
      { id: 'rater-ih', name: 'Ingrid Holm', scores: [8, 7, 6, 7, 8, 3, 8] },
    ]),
  ],
  financials: inputs({
    devCost: 2400000,
    commercializationCost: 1500000,
    validationCost: 1200000,
    feasibilityCost: 300000,
    discountRate: 0.05,
    cashFlows: flows(1500000, 4000000, 6000000, 7000000, 7000000, 6500000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 0.5,
    probabilityValidationSuccess: 0.7,
    probabilityCommercialSuccess: 0.6,
    plannedCostByStage: { development: 1800000 },
    actualCostByStage: { development: 2350000 },
    budgetVarianceNote: 'Two extra pilot runs after gel and odor failures.',
  }),
  tags: ['film', 'chemical-recycling', 'packaging'],
  createdAt: '2025-04-07T09:00:00Z',
  updatedAt: '2026-11-25T09:00:00Z',
  stageChangedAt: '2026-02-25T09:00:00Z',
  nextGateDate: '2027-03-31',
  projectedGateDates: { '3': '2026-01-31', '4': '2026-11-30' },
  targetLaunchDate: '2027-10-31',
  customerQualifications: [
    {
      id: 'cq-cpe-1',
      customer: 'Flexible-packaging converter',
      stage: 'lab-trial',
      trials: [
        { id: 'lt-cpe-1', date: '2026-06-03', grade: 'cPE film 1.0 MI', result: 'fail', note: 'Gel count 3x spec' },
        { id: 'lt-cpe-2', date: '2026-08-19', grade: 'cPE film rev B', result: 'fail', note: 'Odor panel failed after retort' },
        { id: 'lt-cpe-3', date: '2026-11-25', grade: 'cPE film rev C', result: 'pending', note: 'New feedstock lot' },
      ],
    },
  ],
  mrl: 4,
  scaleUpStage: 'pilot',
  endMarkets: ['packaging'],
  sustainability: ['recycled-content'],
  okrIds: ['okr-circular'],
  keyResultIds: ['okr-circular-kr-2'],
  risks: [
    {
      id: 'risk-cpe-gels', title: 'Gels and odor keep missing the film spec', category: 'technical', likelihood: 'medium', impact: 'high',
      owner: 'Ingrid Holm', mitigation: 'Run a new feedstock lot with a finer melt filter before Gate 4.', reviewDate: '2027-02-15', status: 'open', createdAt: '2026-06-04T09:00:00Z',
    },
    {
      id: 'risk-cpe-feedstock', title: 'One certified feedstock supplier', category: 'supply', likelihood: 'medium', impact: 'medium',
      owner: 'Priya Natarajan', mitigation: 'Qualify a second pyrolysis-oil source.', reviewDate: '2027-03-15', status: 'open', createdAt: '2026-02-25T09:00:00Z',
    },
  ],
};

const strainPigment: PrismProject = {
  id: 'proj-strain-pigment',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Strain-Indicating Pigment System',
  description:
    'Pigment that changes color when a molded part is overstressed, so inspectors can spot hidden damage on pipe fittings and safety equipment.',
  canvas: {
    targetMarket: 'Makers of pipe fittings and safety equipment that need to show hidden overload damage.',
    valueProposition: 'Parts change color where they were overstressed, so inspectors find hidden damage without tools.',
  },
  stage: 'business-case',
  gateNumber: 2,
  innovationType: 'radical',
  status: 'on-hold',
  trl: 2,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Chief Technology Officer',
  lead: 'Claire Dubois',
  teamMembers: [{ id: 'tm-cd', name: 'Claire Dubois', role: 'Project Leader', allocationPercent: 30 }],
  stakeholders: [{ id: 'sh-uni', name: 'University polymer lab', role: 'Research Partner', influence: 'high' }],
  vocEvidenceNotes:
    '3 pipe-fitting makers and 2 safety-equipment makers asked for a visible overload indicator; none has priced it yet.',
  technologyNewness: 'new',
  marketNewness: 'new',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: the color-development lab is the core strength (LMS2 +1); safety indication is a new message
    // for the strategy (LMS3 -1). CNL: inspectors ask for it, but no spec requires it (CNL2 -1); pipe
    // fittings and safety equipment are a broad base (CNL3 +1). EF: safety-equipment standards need the
    // part re-certified (both at the criterion score).
    evaluation('proj-strain-pigment', 'Gate 3 Review', '2026-04-08T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, -1, 1] }, [
      { id: 'rater-cd', name: 'Claire Dubois', scores: [5, 4, 6, 4, 5, 3, 4] },
    ]),
  ],
  financials: inputs({
    devCost: 1600000,
    commercializationCost: 800000,
    validationCost: 700000,
    feasibilityCost: 300000,
    discountRate: 0.05,
    cashFlows: flows(500000, 1500000, 2500000, 3000000, 3000000),
    probabilityFeasibilitySuccess: 0.5,
    probabilityDevelopmentSuccess: 0.4,
    probabilityValidationSuccess: 0.6,
    probabilityCommercialSuccess: 0.5,
  }),
  tags: ['pigment', 'smart-materials'],
  createdAt: '2025-11-17T09:00:00Z',
  updatedAt: '2026-04-08T09:00:00Z',
  mrl: 1,
  scaleUpStage: 'lab',
  endMarkets: ['industrial', 'building-construction'],
};

const uvStabilizer: PrismProject = {
  id: 'proj-uv-stabilizer',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'UV Stabilizer Package for Outdoor Furniture',
  description:
    'Light-stabilizer masterbatch that holds color and gloss through five years outdoors on PP chairs and tables. Launched June 2025.',
  canvas: {
    productDescription: 'Light-stabilizer masterbatch for PP outdoor furniture, let down at 2%, holding color and gloss for five years outdoors.',
    targetMarket: 'Makers of PP outdoor chairs and tables facing warranty claims for chalking and fading.',
    valueProposition: 'Five years of color and gloss outdoors, cutting warranty claims for chalking and fading.',
    technicalApproach: 'HALS and UV-absorber blend in a PP carrier, proven in accelerated weathering with 4 makers before launch.',
    competitiveLandscape: 'General-purpose UV packages hold color for two or three seasons; makers had raised loadings to make up for it.',
  },
  stage: 'post-launch',
  gateNumber: 5,
  innovationType: 'incremental',
  status: 'completed',
  trl: 9,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'VP Consumer & Industrial',
  lead: 'Grace Liu',
  teamMembers: [{ id: 'tm-gl', name: 'Grace Liu', role: 'Project Leader', allocationPercent: 20 }],
  stakeholders: [{ id: 'sh-ofm', name: 'Outdoor-furniture maker', role: 'Anchor Customer', influence: 'high' }],
  vocEvidenceNotes:
    'Warranty claims for chalking and fading drove the request; 4 makers joined accelerated-weathering trials.',
  technologyNewness: 'base',
  marketNewness: 'base',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: weathering data and service built the launch (LMS2 +1); outdoor furniture is a seasonal side
    // market for the strategy (LMS3 -1). CNL: warranty claims for chalking name the problem (CNL2 +1);
    // PP furniture makers are a modest base (CNL3 -1). EF: the stabilizers are already cleared (both at
    // the criterion score).
    evaluation('proj-uv-stabilizer', 'Gate 3 Review (archived)', '2024-09-10T10:00:00Z', { LMS: [0, 1, -1], CNL: [0, 1, -1] }, [
      { id: 'rater-gl', name: 'Grace Liu', scores: [8, 8, 9, 8, 8, 9, 9] },
    ]),
  ],
  financials: inputs({
    devCost: 280000,
    commercializationCost: 300000,
    validationCost: 150000,
    feasibilityCost: 50000,
    discountRate: 0.05,
    cashFlows: flows(1300000, 1900000, 2200000, 2200000, 2000000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 1,
    probabilityValidationSuccess: 1,
    probabilityCommercialSuccess: 1,
    npvi: 0.06,
    plannedCostByStage: { development: 280000, testing: 150000, launch: 300000 },
    actualCostByStage: { development: 290000, testing: 140000, launch: 200000 },
  }),
  tags: ['additive', 'uv', 'launched'],
  createdAt: '2024-05-06T09:00:00Z',
  updatedAt: '2026-06-30T09:00:00Z',
  completedAt: '2026-06-30T09:00:00Z',
  targetLaunchDate: '2025-05-01',
  actualLaunchDate: '2025-06-02',
  postLaunchReviewComplete: true,
  hitRateMet: true,
  customerQualifications: [
    {
      id: 'cq-uv-1',
      customer: 'Outdoor-furniture maker',
      stage: 'first-order',
      trials: [{ id: 'lt-uv-1', date: '2025-01-15', grade: 'UV-5 Gray', result: 'pass' }],
    },
    {
      id: 'cq-uv-2',
      customer: 'Deck-board extruder',
      stage: 'first-order',
      trials: [{ id: 'lt-uv-2', date: '2025-03-20', grade: 'UV-5 Natural', result: 'pass' }],
    },
  ],
  mrl: 10,
  scaleUpStage: 'full-scale',
  endMarkets: ['consumer', 'building-construction'],
};

const lowVocInterior: PrismProject = {
  id: 'proj-low-voc-interior',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'Low-Emission Interior Compound',
  description:
    'PP compound for door panels and consoles with low odor and fogging. Killed at the business case after the lead automaker chose an in-house grade.',
  canvas: {
    targetMarket: 'Automaker interior teams specifying low-odor, low-fogging compounds for door panels and consoles.',
    valueProposition: 'Meets interior odor and fogging limits without a separate degassing step after compounding.',
    technicalApproach: 'PP compound with low-emission stabilizers and vacuum venting on the compounding line, tested to the lead automaker\'s odor and fogging specs.',
  },
  stage: 'business-case',
  gateNumber: 1,
  innovationType: 'incremental',
  status: 'killed',
  trl: 5,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'VP Mobility & Electrification',
  lead: 'Ben Adeyemi',
  teamMembers: [{ id: 'tm-ba', name: 'Ben Adeyemi', role: 'Project Leader', allocationPercent: 10 }],
  stakeholders: [{ id: 'sh-oem', name: 'Automaker interior team', role: 'Lead Customer', influence: 'high' }],
  technologyNewness: 'base',
  marketNewness: 'familiar',
  prismEvaluations: [
    // Sub-factor scores.
    // LMS: no history selling to automaker interior teams (LMS2 -1); low-emission grades fit the
    // mobility strategy (LMS3 +1). CNL: odor and fogging limits are written specs (CNL2 +1); one lead
    // automaker, as the rest use in-house grades (CNL3 -1). EF: no approvals beyond the automaker's tests
    // (both at the criterion score).
    evaluation('proj-low-voc-interior', 'Gate 3 Review', '2026-03-18T10:00:00Z', { LMS: [0, -1, 1], CNL: [0, 1, -1] }, [
      { id: 'rater-ba', name: 'Ben Adeyemi', scores: [5, 5, 4, 6, 4, 7, 6] },
    ]),
  ],
  financials: inputs({
    devCost: 500000,
    commercializationCost: 400000,
    validationCost: 300000,
    feasibilityCost: 80000,
    discountRate: 0.05,
    cashFlows: flows(400000, 900000, 1100000, 1100000),
    probabilityFeasibilitySuccess: 1,
    probabilityDevelopmentSuccess: 0.8,
    probabilityValidationSuccess: 0.8,
    probabilityCommercialSuccess: 0.25,
  }),
  tags: ['compound', 'automotive', 'killed'],
  createdAt: '2025-08-11T09:00:00Z',
  updatedAt: '2026-03-18T15:00:00Z',
  killedAt: '2026-03-18T15:00:00Z',
  customerQualifications: [
    {
      id: 'cq-voc-1',
      customer: 'Automaker interior team',
      stage: 'lab-trial',
      trials: [{ id: 'lt-voc-1', date: '2026-01-21', grade: 'LE-PP 20T', result: 'pass', note: 'Fogging and odor met spec' }],
    },
  ],
  mrl: 5,
  scaleUpStage: 'lab',
  endMarkets: ['transportation'],
  sustainability: ['safer-chemistry'],
};

/**
 * The demo's AI-adoption project: a licensed tool at RAPID Stage 2,
 * Acquisition and Testing, past Gate 2. It has no ECV, and the product charts leave it out.
 * Innovation type and TRL are the stored defaults the track hides.
 */
const formulationAssistant: PrismProject = {
  id: 'proj-ai-formulation',
  portfolioId: MATERIALS_PORTFOLIO_ID,
  name: 'AI Formulation Assistant',
  description:
    'A licensed machine-learning tool that proposes compound formulations from past lab and production data, so chemists run fewer trial batches.',
  stage: 'development',
  gateNumber: 2,
  innovationType: 'incremental',
  status: 'active',
  trl: 1,
  processVariant: 'rapid',
  trackType: 'ai-adoption',
  sponsor: 'Chief Technology Officer',
  lead: 'Daniel Osei',
  teamMembers: [
    { id: 'tm-do', name: 'Daniel Osei', role: 'Project Leader', allocationPercent: 40 },
    { id: 'tm-lab', name: 'Formulation lab lead', role: 'Lead User', allocationPercent: 20 },
  ],
  stakeholders: [{ id: 'sh-it', name: 'IT security', role: 'Data and Access', influence: 'high' }],
  prismEvaluations: [],
  financials: inputs({
    devCost: 180000,
    commercializationCost: 120000,
    validationCost: 60000,
    feasibilityCost: 25000,
    discountRate: 0.05,
    cashFlows: flows(150000, 350000, 450000, 450000),
    probabilityFeasibilitySuccess: 0.8,
    probabilityDevelopmentSuccess: 0.7,
    probabilityValidationSuccess: 0.75,
    probabilityCommercialSuccess: 0.7,
  }),
  tags: ['ai', 'formulation'],
  createdAt: '2026-05-04T09:00:00Z',
  updatedAt: '2026-11-20T09:00:00Z',
  nextGateDate: '2027-03-15',
};

export const MATERIALS_PROJECTS: PrismProject[] = [
  pcrColor,
  hffrNylon,
  antimicrobial,
  bioTpe,
  longGlassPp,
  laserMark,
  chemRecycledPe,
  strainPigment,
  uvStabilizer,
  lowVocInterior,
  formulationAssistant,
].map(derived);

// ---------------------------------------------------------------------------
// Ideas
// ---------------------------------------------------------------------------

export const MATERIALS_GATE_REVIEWS: GateReviewRecord[] = [
  {
    // The project runs the Lite process (gates 1, 3 and 5): its decision before launch is Gate 3.
    id: 'gd-pcr-g3',
    projectId: 'proj-pcr-color-concentrate',
    gateNumber: 3,
    reviewDate: '2026-07-28',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Customer lab trials passed', met: true },
      { criterion: 'Pilot batch in spec', met: true },
      { criterion: 'Food-contact compliance letter issued', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV comfortably above $0', score: 8 },
      { criterion: 'Plant trial scheduled', score: 9 },
    ],
    resourcesCommitted: true,
    committedFtes: 2,
    committedBudget: 450000,
    rationale: 'Shade held to ΔE under 1.0 at 50% PCR after the rev B pigment package.',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-07-28',
    updatedAt: '2026-07-28',
  },
  {
    id: 'gd-pcr-g5',
    projectId: 'proj-pcr-color-concentrate',
    gateNumber: 5,
    reviewDate: '2026-10-20',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Customer spec approval', met: true },
      { criterion: 'Production scale-up validated', met: true },
      { criterion: 'Sales and technical service trained', met: true },
    ],
    shouldMeet: [{ criterion: 'First orders forecast', score: 8 }],
    resourcesCommitted: true,
    committedFtes: 1.5,
    committedBudget: 450000,
    rationale: 'Launch with the bottle maker in Q1; the thermoformer plant trial runs in parallel.',
    prismEvaluationId: 'eval-proj-pcr-color-concentrate',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-10-20',
    updatedAt: '2026-10-20',
  },
  {
    id: 'gd-hffr-g3',
    projectId: 'proj-hffr-pa6',
    gateNumber: 3,
    reviewDate: '2025-12-10',
    decision: 'go',
    attendees: [
      { id: 'att-hffr-g3-th', name: 'Tomás Herrera', role: 'Project Leader', signedOff: true },
      { id: 'att-hffr-g3-ab', name: 'Aisha Bello', role: 'Compounding Engineer', signedOff: true },
      { id: 'att-hffr-g3-kw', name: 'Kenji Watanabe', role: 'Applications Engineer', signedOff: true },
    ],
    deliverables: [
      { id: 'del-hffr-g3-0', label: 'Detailed market study (VoC)', required: true, complete: true },
      { id: 'del-hffr-g3-1', label: 'Detailed technical assessment', required: true, complete: true },
      { id: 'del-hffr-g3-2', label: 'Full business case', required: true, complete: true },
      { id: 'del-hffr-g3-3', label: 'Project charter', required: true, complete: true },
      { id: 'del-hffr-g3-4', label: 'Resource plan', required: true, complete: true },
      { id: 'del-hffr-g3-5', label: 'Risk assessment', required: true, complete: true },
    ],
    mustMeet: [
      { criterion: 'Lab prototype meets target spec', met: true },
      { criterion: 'Lead customer sampling agreed', met: true },
      { criterion: 'Scale-up route defined', met: true },
    ],
    shouldMeet: [
      { criterion: 'PI ranks well against the other projects', score: 8 },
      { criterion: 'MRL ≥ 4', met: true },
    ],
    resourcesCommitted: true,
    committedFtes: 4,
    committedBudget: 1400000,
    rationale: 'Go to development. Glow-wire performance is the main technical risk.',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-12-10',
    updatedAt: '2025-12-10',
  },
  {
    id: 'gd-hffr-g4',
    projectId: 'proj-hffr-pa6',
    gateNumber: 4,
    reviewDate: '2026-08-12',
    decision: 'conditional-go',
    conditions: [
      {
        id: 'cond-hffr-spec',
        text: 'Spec approval at Tier 1 battery-pack supplier',
        owner: 'Tomás Herrera',
        dueDate: '2027-02-15',
        qualificationLink: { customerQualificationId: 'cq-hffr-1', stage: 'spec-approval' },
      },
    ],
    attendees: [
      { id: 'att-hffr-g4-th', name: 'Tomás Herrera', role: 'Project Leader', signedOff: true },
      { id: 'att-hffr-g4-ab', name: 'Aisha Bello', role: 'Compounding Engineer', signedOff: true },
      { id: 'att-hffr-g4-kw', name: 'Kenji Watanabe', role: 'Applications Engineer', signedOff: true },
    ],
    deliverables: [
      { id: 'del-hffr-g4-0', label: 'Validated prototype', required: true, complete: true },
      { id: 'del-hffr-g4-1', label: 'Test plan', required: true, complete: true },
      { id: 'del-hffr-g4-2', label: 'Market launch plan', required: true, complete: true },
      { id: 'del-hffr-g4-3', label: 'Updated financial projections', required: true, complete: true },
    ],
    mustMeet: [
      { criterion: 'Customer lab trials passed', met: true },
      { criterion: 'Pilot batch in spec', met: true },
      { criterion: 'UL 94 V-0 listing filed', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV comfortably above $0', score: 9 },
      { criterion: 'Plant trial scheduled', score: 7 },
    ],
    resourcesCommitted: true,
    committedFtes: 3,
    committedBudget: 1550000,
    rationale: 'Rev C passed glow-wire at 850 °C. Plant trial on the customer tool in November.',
    prismEvaluationId: 'eval-proj-hffr-pa6',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-08-12',
    updatedAt: '2026-08-12',
  },
  {
    id: 'gd-am-g2',
    projectId: 'proj-antimicrobial-mb',
    gateNumber: 2,
    reviewDate: '2025-11-20',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Voice-of-customer with ≥8 customers', met: true },
      { criterion: 'Freedom to operate checked', met: true },
      { criterion: 'Target spec agreed with a lead customer', met: true },
    ],
    shouldMeet: [{ criterion: 'ECV > $0', met: true }],
    resourcesCommitted: true,
    committedFtes: 2,
    committedBudget: 110000,
    rationale: 'Go to business case.',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-11-20',
    updatedAt: '2025-11-20',
  },
  {
    id: 'gd-am-g3',
    projectId: 'proj-antimicrobial-mb',
    gateNumber: 3,
    reviewDate: '2026-05-14',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Lab prototype meets target spec', met: true },
      { criterion: 'Lead customer sampling agreed', met: true },
      { criterion: 'Scale-up route defined', met: true },
    ],
    shouldMeet: [
      { criterion: 'PRISM score ≥ 65', met: true },
      { criterion: 'MRL ≥ 4', met: true },
    ],
    resourcesCommitted: true,
    committedFtes: 3,
    committedBudget: 1600000,
    rationale: 'Go, on condition that sales names a healthcare channel lead before Gate 4.',
    prismEvaluationId: 'eval-proj-antimicrobial-mb',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-05-14',
    updatedAt: '2026-05-14',
  },
  {
    id: 'gd-tpe-g2',
    projectId: 'proj-bio-tpe',
    gateNumber: 2,
    reviewDate: '2026-04-28',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Voice-of-customer with ≥8 customers', met: false },
      { criterion: 'Freedom to operate checked', met: true },
      { criterion: 'Target spec agreed with a lead customer', met: true },
    ],
    shouldMeet: [{ criterion: 'Raw-material supply identified', score: 6 }],
    resourcesCommitted: true,
    committedFtes: 1.5,
    committedBudget: 90000,
    rationale: 'Go with a waiver: 7 interviews, not 8. Finish VoC before Gate 3.',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-04-28',
    updatedAt: '2026-04-28',
  },
  {
    id: 'gd-cpe-g3',
    projectId: 'proj-chem-recycled-pe',
    gateNumber: 3,
    reviewDate: '2026-02-24',
    decision: 'conditional-go',
    conditions: [
      {
        id: 'cond-cpe-plant',
        text: 'Plant trial at flexible-packaging converter',
        owner: 'Priya Natarajan',
        dueDate: '2026-09-30',
        qualificationLink: { customerQualificationId: 'cq-cpe-1', stage: 'plant-trial' },
      },
    ],
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Lab prototype meets target spec', met: true },
      { criterion: 'Lead customer sampling agreed', met: true },
      { criterion: 'Scale-up route defined', met: true },
    ],
    shouldMeet: [
      { criterion: 'PI ranks well against the other projects', score: 5 },
      { criterion: 'MRL ≥ 4', met: true },
    ],
    resourcesCommitted: true,
    committedFtes: 4,
    committedBudget: 3600000,
    rationale: 'Strategic bet on food-contact recycled content, on condition of a plant trial at the converter; feedstock consistency is the risk to watch.',
    prismEvaluationId: 'eval-proj-chem-recycled-pe',
    decidedBy: 'Portfolio Review Board',
    // The plan agreed at Gate 3: Pd was 0.7 before the gel and odor failures cut it to 0.5.
    snapshot: gateSnapshot(
      {
        ...chemRecycledPe,
        // Before Development had spent anything.
        financials: calculateAllFinancials({ ...beforeSpending(chemRecycledPe.financials), probabilityDevelopmentSuccess: 0.7 }, 3),
      },
      '2026-02-24T10:00:00.000Z',
    ),
    createdAt: '2026-02-24',
    updatedAt: '2026-02-24',
  },
  {
    id: 'gd-strain-g3',
    projectId: 'proj-strain-pigment',
    gateNumber: 3,
    reviewDate: '2026-04-08',
    decision: 'hold',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Voice-of-customer with ≥8 customers', met: false },
      { criterion: 'Freedom to operate checked', met: false },
      { criterion: 'Target spec agreed with a lead customer', met: false },
    ],
    shouldMeet: [{ criterion: 'ECV > $0', met: false }],
    resourcesCommitted: false,
    rationale: 'Hold until the university files its patent; no spend beyond the feasibility study.',
    prismEvaluationId: 'eval-proj-strain-pigment',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-04-08',
    updatedAt: '2026-04-08',
  },
  {
    id: 'gd-uv-g5',
    projectId: 'proj-uv-stabilizer',
    gateNumber: 5,
    reviewDate: '2025-05-28',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Customer spec approval', met: true },
      { criterion: 'Production scale-up validated', met: true },
      { criterion: 'Sales and technical service trained', met: true },
    ],
    shouldMeet: [{ criterion: 'First orders forecast', score: 9 }],
    resourcesCommitted: true,
    committedFtes: 0.5,
    committedBudget: 300000,
    rationale: 'Launch. Weathering data at 3,000 hours beat the incumbent package.',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-05-28',
    updatedAt: '2025-05-28',
  },
  {
    id: 'gd-voc-g3',
    projectId: 'proj-low-voc-interior',
    gateNumber: 3,
    reviewDate: '2026-03-18',
    decision: 'kill',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Lab prototype meets target spec', met: true },
      { criterion: 'Lead customer sampling agreed', met: false },
      { criterion: 'Scale-up route defined', met: true },
    ],
    shouldMeet: [{ criterion: 'PI ranks well against the other projects', score: 1 }],
    resourcesCommitted: false,
    rationale: 'The lead automaker chose an in-house grade and Pc fell to 25%. Two FTEs move to the HFFR PA6 plant trials.',
    prismEvaluationId: 'eval-proj-low-voc-interior',
    decidedBy: 'Portfolio Review Board',
    createdAt: '2026-03-18',
    updatedAt: '2026-03-18',
  },
];

export const MATERIALS_IDEAS: IdeaModel[] = [
  {
    id: 'idea-mat-001',
    title: 'Recycled-Carbon-Fiber Nylon Compound',
    description:
      'Nylon 66 reinforced with reclaimed carbon fiber from aerospace scrap, for stiff, light drone and tool housings at a lower price than virgin carbon fiber.',
    submittedBy: 'Applications Engineering',
    submittedAt: '2026-09-02T09:00:00Z',
    status: 'under-review',
    score: 7.2,
    reviewNotes: 'Promising. Check fiber-length consistency across scrap sources before Gate 1.',
    reviewedAt: '2026-09-16T14:00:00Z',
    reviewedBy: 'Innovation Team',
    tags: ['compound', 'recycled-content'],
    createdAt: '2026-09-02T09:00:00Z',
    updatedAt: '2026-09-16T14:00:00Z',
  },
  {
    id: 'idea-mat-002',
    title: 'Sorter-Detectable Black Colorant',
    description:
      'Black colorant that near-infrared sorting lines can see, so black packaging stops going to landfill at recycling plants.',
    submittedBy: 'Color Lab',
    submittedAt: '2026-10-14T09:00:00Z',
    status: 'submitted',
    score: 6.9,
    tags: ['color', 'design-for-recycling'],
    createdAt: '2026-10-14T09:00:00Z',
    updatedAt: '2026-10-14T09:00:00Z',
  },
  {
    id: 'idea-mat-003',
    title: 'Fluorine-Free Processing Aid',
    description:
      'Processing aid for blown film that removes melt fracture without fluoropolymers, ahead of PFAS restrictions.',
    submittedBy: 'Technical Service',
    submittedAt: '2026-11-20T09:00:00Z',
    status: 'submitted',
    tags: ['additive', 'safer-chemistry'],
    createdAt: '2026-11-20T09:00:00Z',
    updatedAt: '2026-11-20T09:00:00Z',
  },
];

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

const MATERIALS_SETTINGS: PortfolioSettings = {
  defaultDiscountRate: 0.05,
  npviLookbackYears: 5,
  psModel: DEFAULT_PS_MODEL,
  strategicBuckets: [
    { id: 'bucket-incremental', name: 'Incremental', targetAllocationPercent: 45 },
    { id: 'bucket-adjacent', name: 'Adjacent', targetAllocationPercent: 35 },
    { id: 'bucket-transformational', name: 'Transformational', targetAllocationPercent: 15 },
    { id: 'bucket-radical', name: 'Radical', targetAllocationPercent: 5 },
  ],
  gateTemplates: {
    '1': {
      mustMeet: ['Fits a target end market', 'No restricted substances (REACH SVHC, PFAS)'],
      shouldMeet: ['Market size adequate', 'Lab feasibility plausible', 'Sponsor named'],
    },
    '2': {
      mustMeet: ['Voice-of-customer with ≥8 customers', 'Freedom to operate checked', 'Target spec agreed with a lead customer'],
      shouldMeet: ['ECV > $0', 'PRISM score ≥ 65', 'Raw-material supply identified'],
    },
    '3': {
      mustMeet: ['Lab prototype meets target spec', 'Lead customer sampling agreed', 'Scale-up route defined'],
      shouldMeet: ['PI ranks well against the other projects', 'PRISM score ≥ 65', 'MRL ≥ 4'],
    },
    '4': {
      mustMeet: ['Customer lab trials passed', 'Pilot batch in spec', 'Regulatory file complete (food contact, UL, ISO 10993 as needed)'],
      shouldMeet: ['ECV comfortably above $0', 'Plant trial scheduled', 'Margin target met'],
    },
    '5': {
      mustMeet: ['Customer spec approval', 'Production scale-up validated', 'Sales and technical service trained'],
      shouldMeet: ['First orders forecast', 'Launch budget approved'],
    },
  },
};

/** A demo key result: fictional numbers, like the rest of the materials demo. */
function kr(id: string, title: string, unit: string, baseline: number, target: number, current: number): KeyResult {
  return { id, title, unit, baseline, target, current, dueDate: null };
}

function objective(id: string, title: string, sortOrder: number, keyResults: KeyResult[]): Objective {
  return { id, portfolioId: MATERIALS_PORTFOLIO_ID, title, owner: '', period: '', sortOrder, keyResults, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' };
}

/**
 * The portfolio's objectives. Today's project links stay at the objective:
 * okr-speed has none behind it, the finding the OKR coverage card reports.
 */
export const MATERIALS_OBJECTIVES: Objective[] = [
  objective('okr-circular', 'Grow circular-economy sales', 0, [
    kr('okr-circular-kr-1', 'New-product sales from recycled-content or bio-based grades', '%', 8, 25, 14),
    kr('okr-circular-kr-2', 'Grades with third-party recycled-content certification', 'grades', 0, 3, 1),
  ]),
  objective('okr-electrify', 'Win in vehicle electrification', 1, [
    kr('okr-electrify-kr-1', 'Grades approved by Tier 1 battery-pack suppliers', 'grades', 0, 2, 1),
    kr('okr-electrify-kr-2', 'Structural parts converted from metal', 'parts', 0, 3, 0),
  ]),
  objective('okr-healthcare', 'Build a healthcare materials line', 2, [
    kr('okr-healthcare-kr-1', 'Grades specified by device makers', 'grades', 0, 2, 0),
    kr('okr-healthcare-kr-2', 'Healthcare grades with ISO 10993 data', '%', 40, 100, 70),
  ]),
  objective('okr-speed', 'Qualify faster', 3, [
    kr('okr-speed-kr-1', 'Median sample-to-first-order', 'months', 14, 9, 12),
    kr('okr-speed-kr-2', 'Lab-trial pass rate', '%', 55, 70, 61),
  ]),
];

export const MATERIALS_PORTFOLIO: Portfolio = {
  id: MATERIALS_PORTFOLIO_ID,
  name: 'Specialty Materials Portfolio (Demo)',
  description:
    'A fictional specialty-polymer portfolio: colorants, additives, engineered compounds, TPEs and recycled-content grades. Every company, product, person and number is invented.',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  strategicBuckets: MATERIALS_SETTINGS.strategicBuckets,
  settings: MATERIALS_SETTINGS,
};

/**
 * The Value-Based Scorecard for HFFR PA6 at Gate 5, the gate its review decides: three
 * fictional gatekeepers who agree on strategy and the win factors and split on NPV (8, 6, 3), so NPV
 * is flagged as a disagreement.
 */
const hffrGatekeeper = (id: string, name: string, scores: Record<string, number>) => ({
  id,
  name,
  role: 'gatekeeper' as const,
  scores,
  scoredAt: '2026-11-18T15:00:00Z',
});

const sparkGatekeeper = (id: string, name: string, scores: Record<string, number>) => ({
  id,
  name,
  role: 'gatekeeper' as const,
  scores,
  scoredAt: '2026-11-25T15:00:00Z',
});

export const MATERIALS_SCORECARDS: ScorecardRecord[] = [
  {
    id: 'scorecard-hffr-pa6-g5',
    projectId: 'proj-hffr-pa6',
    kind: 'vbs-2023',
    gateNumber: 5,
    raters: [
      hffrGatekeeper('gk-hffr-1', 'Priya Nair', { S1: 9, S2: 7, R1: 8, R2: 7, W1: 8, W2: 7, W3: 8, W4: 6, W5: 6, W6: 7 }),
      hffrGatekeeper('gk-hffr-2', 'Marco Ruiz', { S1: 8, S2: 6, R1: 6, R2: 7, W1: 7, W2: 7, W3: 7, W4: 7, W5: 5, W6: 8 }),
      hffrGatekeeper('gk-hffr-3', 'Helen Okafor', { S1: 8, S2: 7, R1: 3, R2: 6, W1: 8, W2: 6, W3: 8, W4: 6, W5: 6, W6: 7 }),
    ],
    createdAt: '2026-11-18T15:00:00Z',
    updatedAt: '2026-11-18T15:00:00Z',
  },
  // SPARK for the AI Formulation Assistant at Gate 3, Go to Pilots, which its review decides:
  // 69.8, positive, with the gatekeepers split on data availability and quality (8, 4, 3).
  {
    id: 'scorecard-ai-formulation-g3',
    projectId: 'proj-ai-formulation',
    kind: 'spark-2025',
    gateNumber: 3,
    raters: [
      sparkGatekeeper('gk-ai-1', 'Priya Nair', { alignment: 9, impact: 8, feasibility: 7, data: 8, cost: 7, implementation: 6, ethics: 7 }),
      sparkGatekeeper('gk-ai-2', 'Marco Ruiz', { alignment: 8, impact: 7, feasibility: 6, data: 4, cost: 7, implementation: 7, ethics: 8 }),
      sparkGatekeeper('gk-ai-3', 'Helen Okafor', { alignment: 8, impact: 8, feasibility: 7, data: 3, cost: 6, implementation: 6, ethics: 7 }),
    ],
    createdAt: '2026-11-25T15:00:00Z',
    updatedAt: '2026-11-25T15:00:00Z',
  },
];
