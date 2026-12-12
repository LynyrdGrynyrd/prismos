/**
 * Cooper case-study sample set (the second set in composition/demo/demo-sets.ts), based on Bob Cooper's published case studies.
 *
 * Includes the exact "Robo-Crop" evaluator scores from Cooper (2025, RTM) and the
 * "Robo-Picker" ECV fixture from Cooper (2019). All other projects are generic
 * consumer/industrial products designed to demonstrate the full portfolio toolset.
 *
 * MANDATORY FIXTURE:
 *   Robo-Picker Gate 3 ECV = $1,112,500 (1.1M)
 *   Inputs: S=$8,000,000, Pd=0.625, Pv=0.80, Pc=0.60, D=$600,000, V=$700,000, C=$500,000
 *   Formula: ECV = S×Ps - C×Pt - V×Pd - D = 8000000×0.30 - 500000×0.50 - 700000×0.625 - 600000 = 1,112,500
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2019). "Expected Commercial Value of New-Product Projects." bobcooper.ca.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import type { Portfolio, PortfolioSettings } from '@/modules/portfolio/model/prism-portfolio';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model/ps-model';
import { PRISM_CRITERIA_VERSION } from '@/modules/projects/model/prism-evaluation';
import { raterScores, type Spread } from './demo-scores';
import { DEMO_PORTFOLIO_ID } from '@/modules/portfolio/model/prism-portfolio';

// ---------------------------------------------------------------------------
// Helpers: sub-factor score arrays
// ---------------------------------------------------------------------------
// Sub-factor IDs match the PRISM_CRITERIA structure in modules/prism/model/prism-criteria.ts.
// Each sub-factor score is 0-10 (discrete button input, no sliders).
// To hit a target criterion-level score C, we need:
//   criterionScore = sum(subScore_j × subWeight_j) / 10  ← criterion-level weighted mean
// For simplicity when sub-factor weights are equal-ish, we set sub-scores uniformly
// and adjust one sub-factor to hit the published criterion score exactly.

/**
 * Build a criterion score object from uniform sub-scores or explicit sub-scores.
 * criterionId and subFactorIds must match PRISM_CRITERIA.
 */
// ---------------------------------------------------------------------------
// Helper: build a PRISM rater score set for one rater
// The 7 criteria with their sub-factor IDs:
//   PA  → PA1, PA2, PA3  (weights 4.0, 3.0, 3.0)
//   MA  → MA1, MA2, MA3  (weights 3.5, 3.5, 3.0)
//   LMS → LMS1, LMS2, LMS3 (weights 4.0, 3.0, 3.0)
//   LTS → LTS1, LTS2, LTS3 (weights 4.0, 3.0, 3.0)
//   CNL → CNL1, CNL2, CNL3 (weights 4.0, 3.0, 3.0)
//   TF  → TF1,  TF2,  TF3  (weights 4.0, 3.0, 3.0)
//   EF  → EF1,  EF2          (weights 5.0, 5.0)
// ---------------------------------------------------------------------------

/**
 * Create a full 7-criterion score set for a rater.
 * pa/ma/lms/lts/cnl/tf/ef = criterion-level scores (0-10). Every sub-factor carries its criterion
 * score, moved by `spread` where the project's notes say why; a spread keeps the criterion score.
 */
function buildRaterScores(
  raterId: string,
  pa: number,
  ma: number,
  lms: number,
  lts: number,
  cnl: number,
  tf: number,
  ef: number,
  spread: Spread = {},
) {
  return raterScores(raterId, [pa, ma, lms, lts, cnl, tf, ef], spread);
}

/**
 * Compute total PRISM score (0-100) from criterion-level scores.
 * Formula: sum(criterionScore_i × criterionWeight_i) where weights sum to 10.
 * Uniform sub-scores produce criterionScore = sub-score exactly.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */
function computeTotal(pa: number, ma: number, lms: number, lts: number, cnl: number, tf: number, ef: number): number {
  return pa * 2.8 + ma * 1.8 + lms * 1.4 + lts * 1.4 + cnl * 1.4 + tf * 0.8 + ef * 0.4;
}

/**
 * Lookup-table Ps from total score. Mirror of the DEFAULT_PS_MODEL lookup table.
 * Linear interpolation between knots; clamped to [5, 95].
 *
 * @see DEFAULT_PS_MODEL in modules/prism/model/ps-model.ts
 * @see docs/research/14-ps-reconstruction.md
 */
function lookupPs(score: number): number {
  const table = [
    { score: 0, ps: 5 },
    { score: 50, ps: 35 },
    { score: 68, ps: 60 },
    { score: 72, ps: 66 },
    { score: 74, ps: 68 },
    { score: 76, ps: 70.6 },
    { score: 78.8, ps: 74 },
    { score: 81, ps: 76 },
    { score: 85, ps: 82 },
    { score: 92, ps: 90 },
    { score: 100, ps: 95 },
  ];
  // The table is a non-empty literal, so every index below exists.
  if (score <= table[0]!.score) return table[0]!.ps;
  if (score >= table[table.length - 1]!.score) return table[table.length - 1]!.ps;
  for (let i = 1; i < table.length; i++) {
    if (score <= table[i]!.score) {
      const lo = table[i - 1]!;
      const hi = table[i]!;
      const t = (score - lo.score) / (hi.score - lo.score);
      return lo.ps + t * (hi.ps - lo.ps);
    }
  }
  return 5;
}

// ---------------------------------------------------------------------------
// Project 1: Robo-Crop Autonomous Harvester
// Cooper's exact case study from RTM (2025) paper — 4 human evaluators.
// Published criterion scores: TAM(85/82%), ROB(71/65%), LEC(68/60%), RW(72/66%).
// Group mode evaluation with full scoring from all 4 raters.
// ---------------------------------------------------------------------------

// TAM: PA=9, MA=9, LMS=7, LTS=8, CNL=9, TF=8, EF=10 → total≈85.4→~85, Ps=82%
// ROB: PA=8, MA=9, LMS=4, LTS=4, CNL=9, TF=7, EF=8 → check:
//   8×2.8 + 9×1.8 + 4×1.4 + 4×1.4 + 9×1.4 + 7×0.8 + 8×0.4
//   = 22.4 + 16.2 + 5.6 + 5.6 + 12.6 + 5.6 + 3.2 = 71.2 ≈ 71 ✓ Ps=65%
// LEC: PA=8, MA=8, LMS=4, LTS=6, CNL=6, TF=7, EF=7 → check:
//   8×2.8 + 8×1.8 + 4×1.4 + 6×1.4 + 6×1.4 + 7×0.8 + 7×0.4
//   = 22.4 + 14.4 + 5.6 + 8.4 + 8.4 + 5.6 + 2.8 = 67.6 ≈ 68 ✓ Ps=60%
// RW:  PA=7, MA=8, LMS=3, LTS=10, CNL=8, TF=6, EF=9 → check:
//   7×2.8 + 8×1.8 + 3×1.4 + 10×1.4 + 8×1.4 + 6×0.8 + 9×0.4
//   = 19.6 + 14.4 + 4.2 + 14.0 + 11.2 + 4.8 + 3.6 = 71.8 ≈ 72 ✓ Ps=66%

const ROBO_CROP_ID = 'proj-robo-crop';
const ROBO_CROP_EVAL_ID = 'eval-robo-crop-g3';

// Sub-factor scores (P-14): Cooper (2025, RTM) publishes each evaluator's criterion scores only, so every
// sub-factor carries its criterion score.
const roboCropTamScores = buildRaterScores('rater-tam', 9, 9, 7, 8, 9, 8, 10);
const roboCropRobScores = buildRaterScores('rater-rob', 8, 9, 4, 4, 9, 7, 8);
const roboCropLecScores = buildRaterScores('rater-lec', 8, 8, 4, 6, 6, 7, 7);
const roboCropRwScores  = buildRaterScores('rater-rw',  7, 8, 3, 10, 8, 6, 9);

// Mean criterion scores across 4 raters (as reported in RTM paper):
// PA=(9+8+8+7)/4=8.0, MA=(9+9+8+8)/4=8.5, LMS=(7+4+4+3)/4=4.5,
// LTS=(8+4+6+10)/4=7.0, CNL=(9+9+6+8)/4=8.0, TF=(8+7+7+6)/4=7.0, EF=(10+8+7+9)/4=8.5
// Mean total = 8.0×2.8+8.5×1.8+4.5×1.4+7.0×1.4+8.0×1.4+7.0×0.8+8.5×0.4
//            = 22.4+15.3+6.3+9.8+11.2+5.6+3.4 = 74.0 ✓ Ps=68%

const roboCropMeanTotal = computeTotal(8.0, 8.5, 4.5, 7.0, 8.0, 7.0, 8.5); // 74.0
const roboCropMeanPs = lookupPs(roboCropMeanTotal); // 68%

export const roboCropProject: PrismProject = {
  id: ROBO_CROP_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'Robo-Crop Autonomous Harvester',
  description:
    'An autonomous robotic harvesting system using computer vision to identify, pick, and sort specialty crops. Addresses severe agricultural labor shortages. Validated prototype demonstrated 90% pick success rate in field trials.',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'transformational',
  status: 'active',
  trl: 6,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Operations',
  lead: 'Dr. Sarah Chen',
  teamMembers: [
    { id: 'tm-sc', name: 'Dr. Sarah Chen', role: 'Project Leader', allocationPercent: 80 },
    { id: 'tm-jk', name: 'James Kowalski', role: 'Robotics Engineer', allocationPercent: 100 },
    { id: 'tm-lp', name: 'Laura Patel', role: 'Marketing Lead', allocationPercent: 50 },
  ],
  stakeholders: [
    { id: 'sh-1', name: 'AgriCo Farms', role: 'Lead Customer', influence: 'high' },
    { id: 'sh-2', name: 'Board Innovation Committee', role: 'Sponsor', influence: 'high' },
  ],
  vocEvidenceNotes:
    'Focus groups with 12 farm operators confirmed critical pain point: labor costs represent 40% of harvest cost. All operators expressed strong willingness to pay for autonomous solution with ≥85% pick accuracy.',
  prismEvaluations: [
    {
      id: ROBO_CROP_EVAL_ID,
      projectId: ROBO_CROP_ID,
      name: 'Gate 3 Review — 4 Evaluators (Cooper RTM 2025)',
      mode: 'group',
      raters: [
        { id: 'rater-tam', name: 'TAM', type: 'human', scoredAt: '2025-08-15T10:00:00Z' },
        { id: 'rater-rob', name: 'ROB', type: 'human', scoredAt: '2025-08-15T10:00:00Z' },
        { id: 'rater-lec', name: 'LEC', type: 'human', scoredAt: '2025-08-15T10:00:00Z' },
        { id: 'rater-rw',  name: 'RW',  type: 'human', scoredAt: '2025-08-15T10:00:00Z' },
      ],
      raterScores: [roboCropTamScores, roboCropRobScores, roboCropLecScores, roboCropRwScores],
      calculations: {
        mainScores: { PA: 8.0, MA: 8.5, LMS: 4.5, LTS: 7.0, CNL: 8.0, TF: 7.0, EF: 8.5 },
        scoredCriteria: 7,
        totalScore: roboCropMeanTotal,
        ps: roboCropMeanPs,
        psModel: 'lookup',
        groupStats: {
          standardDeviations: {
            // σ from published RTM paper Figure 2
            PA: 0.71, MA: 0.50, LMS: 1.50, LTS: 2.24, CNL: 1.22, TF: 0.71, EF: 1.12,
          },
          debateZones: ['LTS'], // σ=2.24 > 1.5 threshold
        },
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-08-15T09:00:00Z',
      updatedAt: '2025-08-15T11:00:00Z',
    },
  ],
  financials: {
    devCost: 1800000,           // $1.8M development
    commercializationCost: 2200000,  // $2.2M launch
    validationCost: 900000,    // $900K testing/validation
    feasibilityCost: 250000,   // $250K scoping (completed)
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 787000 },
      { year: 2, amount: 2361000 },
      { year: 3, amount: 4132000 },
      { year: 4, amount: 5018000 },
      { year: 5, amount: 4723877 },
    ],
    probabilityFeasibilitySuccess: 1.0,  // Pf — feasibility stage complete
    probabilityDevelopmentSuccess: 0.70, // Pd
    probabilityValidationSuccess: 0.85,  // Pv
    probabilityCommercialSuccess: 0.65,  // Pc — market success given tech success
    probabilityTechnicalSuccess: 0.595,  // Pt = Pd × Pv (derived)
    probabilityOverallSuccess: 0.387,    // Ps = Pc × Pt (derived)
    resourcesRemaining: 2700000,            // D+V remaining: $2.7M
    resourcesRemainingUnit: 'dollars',
    // Gate 3 ECV = S×Ps - C×Pt - V×Pd - D
    // PV of cash flows discounted at 5%:
    // 800000/1.05 + 2400000/1.05² + 4200000/1.05³ + 5100000/1.05⁴ + 4800000/1.05⁵ ≈ 14,290,000
    pv: 14290000,
    // ECV = 14290000×0.387 - 2200000×0.595 - 900000×0.70 - 1800000 = 5530000 - 1309000 - 630000 - 1800000 = 1791000
    ecv: 1791000,
    productivityIndex: 0.663, // ECV / resourcesRemaining = 1791000 / 2700000
  },
  tags: ['robotics', 'agriculture', 'autonomy', 'cooper-case-study'],
  createdAt: '2024-09-01T08:00:00Z',
  updatedAt: '2025-08-15T14:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 2: Robo-Picker Automated Sortation System
// MANDATORY ECV FIXTURE — Cooper (2019) worked example (scaled to full dollars).
// Gate 3: S=$8,000,000, Pd=0.625, Pv=0.80, Pc=0.60, D=$600,000, V=$700,000, C=$500,000
// Pt = Pd×Pv = 0.625×0.80 = 0.50
// Ps = Pc×Pt = 0.60×0.50 = 0.30
// ECV = 8000000×0.30 - 500000×0.50 - 700000×0.625 - 600000 = 2400000 - 250000 - 437500 - 600000 = 1112500
// ---------------------------------------------------------------------------

const ROBO_PICKER_ID = 'proj-robo-picker';
const ROBO_PICKER_EVAL_ID = 'eval-robo-picker-g3';

// Robo-Picker individual PRISM score (1 rater). Working backward from Ps≈30%:
// Ps=30% → total score ≈ 43 (from linear: 1.2255×43 - 22.56 ≈ 30.1)
// We assign lower-mid criterion scores consistent with a challenging project:
// PA=5, MA=6, LMS=4, LTS=5, CNL=5, TF=4, EF=6
// total = 5×2.8 + 6×1.8 + 4×1.4 + 5×1.4 + 5×1.4 + 4×0.8 + 6×0.4
//       = 14.0 + 10.8 + 5.6 + 7.0 + 7.0 + 3.2 + 2.4 = 50.0
// Ps(50) = 35% from lookup table — close enough to Pc×Pt=30% (ECV uses Pc×Pt not PRISM Ps)
// NOTE: The ECV here uses Pd/Pv/Pc directly, NOT the PRISM Ps.

const roboPicker_pa = 5, roboPicker_ma = 6, roboPicker_lms = 4;
const roboPicker_lts = 5, roboPicker_cnl = 5, roboPicker_tf = 4, roboPicker_ef = 6;
const roboPickerTotal = computeTotal(roboPicker_pa, roboPicker_ma, roboPicker_lms, roboPicker_lts, roboPicker_cnl, roboPicker_tf, roboPicker_ef);
const roboPickerPs = lookupPs(roboPickerTotal);

export const roboPickerProject: PrismProject = {
  id: ROBO_PICKER_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'Robo-Picker Automated Sortation',
  description:
    'Automated pick-and-sort system for warehouse fulfillment centers. Leverages proprietary gripper technology and computer vision to sort mixed SKU packages at high throughput. Positioned as a mid-market alternative to premium robotic arms.',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Chief Technology Officer',
  lead: 'Marcus Webb',
  teamMembers: [
    { id: 'tm-mw', name: 'Marcus Webb', role: 'Project Leader', allocationPercent: 100 },
    { id: 'tm-ak', name: 'Ananya Kumar', role: 'Software Engineer', allocationPercent: 100 },
    { id: 'tm-tr', name: 'Tom Rodriguez', role: 'Manufacturing Engineer', allocationPercent: 60 },
  ],
  stakeholders: [
    { id: 'sh-wp', name: 'WareEx Logistics', role: 'Pilot Customer', influence: 'high' },
    { id: 'sh-bt', name: 'Board Technology Committee', role: 'Sponsor', influence: 'medium' },
  ],
  vocEvidenceNotes:
    'Interviews with 8 fulfillment center managers. Primary pain: labor cost and turnover for repetitive pick tasks. Three customers committed to paid pilot if throughput ≥500 units/hour.',
  prismEvaluations: [
    {
      id: ROBO_PICKER_EVAL_ID,
      projectId: ROBO_PICKER_ID,
      name: 'Gate 3 Review',
      mode: 'individual',
      raters: [
        { id: 'rater-mw-picker', name: 'Marcus Webb', type: 'human', scoredAt: '2025-06-10T10:00:00Z' },
      ],
      raterScores: [
        // Sub-factor scores (P-14). LMS: warehouse operators need a direct sales force the business lacks
        // (LMS2 -1); a mid-market alternative fits the strategy (LMS3 +1). CNL: the pilot's throughput data
        // makes the need plain (CNL2 +1); mid-market fulfillment centers are a limited base (CNL3 -1). EF:
        // no product regulation beyond machine safety (EF1 +1); safety certification for robots working
        // near people takes months (EF2 -1).
        buildRaterScores('rater-mw-picker', roboPicker_pa, roboPicker_ma, roboPicker_lms, roboPicker_lts, roboPicker_cnl, roboPicker_tf, roboPicker_ef, { LMS: [0, -1, 1], CNL: [0, 1, -1], EF: [1, -1] }),
      ],
      calculations: {
        mainScores: {
          PA: roboPicker_pa, MA: roboPicker_ma, LMS: roboPicker_lms,
          LTS: roboPicker_lts, CNL: roboPicker_cnl, TF: roboPicker_tf, EF: roboPicker_ef,
        },
        scoredCriteria: 7,
        totalScore: roboPickerTotal,
        ps: roboPickerPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-06-10T09:00:00Z',
      updatedAt: '2025-06-10T11:00:00Z',
    },
  ],
  financials: {
    // MANDATORY FIXTURE — Cooper (2019) exact values (scaled to full dollars):
    devCost: 600000,                    // D = $600K
    commercializationCost: 500000,      // C = $500K
    validationCost: 700000,             // V = $700K
    feasibilityCost: 150000,            // F (completed)
    discountRate: 0.05,
    // Illustrative yearly flows, sized so they discount to S = $8M at 5%.
    cashFlows: [
      { year: 1, amount: 1375000 },
      { year: 2, amount: 2292000 },
      { year: 3, amount: 2750000 },
      { year: 4, amount: 2063000 },
      { year: 5, amount: 687630 },
    ],
    // Probabilities — Cooper (2019) exact values:
    probabilityFeasibilitySuccess: 1.0,  // Pf — complete
    probabilityDevelopmentSuccess: 0.625, // Pd = 62.5% (Cooper 2019)
    probabilityValidationSuccess: 0.80,   // Pv = 80%  (Cooper 2019)
    probabilityCommercialSuccess: 0.60,   // Pc = 60%  (Cooper 2019)
    probabilityTechnicalSuccess: 0.50,    // Pt = Pd×Pv = 0.625×0.80 = 0.50 (DERIVED)
    probabilityOverallSuccess: 0.30,      // Ps = Pc×Pt = 0.60×0.50 = 0.30 (DERIVED)
    resourcesRemaining: 1300000,             // D+V remaining: $1.3M
    resourcesRemainingUnit: 'dollars',
    pv: 8000000,                             // S = $8,000,000 — Cooper (2019) exact value (scaled)
    // Gate 3 ECV = S×Ps - C×Pt - V×Pd - D
    //            = 8000000×0.30 - 500000×0.50 - 700000×0.625 - 600000
    //            = 2400000 - 250000 - 437500 - 600000 = 1112500 ← MANDATORY FIXTURE
    ecv: 1112500,
    productivityIndex: 0.856, // ECV / resourcesRemaining = 1112500 / 1300000
    // Phase 3: Fuzzy Pay-Off scenario analysis
    fuzzyPayoff: {
      npvPessimistic: -500000,
      npvMostLikely: 1112500,
      npvOptimistic: 3500000,
      computedAt: '2025-06-10T12:00:00Z',
      rov: 1218750,
      positiveAreaFraction: 0.84,
      possibilisticMean: 1279167,
    },
    // Phase 3: Monte Carlo summary (pre-computed, no raw samples)
    monteCarlo: {
      config: {
        iterations: 10000,
        pcDistribution: { type: 'triangular' as const, min: 0.45, mode: 0.60, max: 0.75 },
        pdDistribution: { type: 'triangular' as const, min: 0.50, mode: 0.625, max: 0.80 },
        pvDistribution: { type: 'triangular' as const, min: 0.65, mode: 0.80, max: 0.95 },
      },
      gateNumber: 3,
      p10: 420000,
      p50: 1080000,
      p90: 2150000,
      mean: 1120000,
      probabilityPositive: 0.88,
      computedAt: '2025-06-10T12:05:00Z',
    },
  },
  tags: ['robotics', 'warehouse', 'automation', 'ecv-fixture', 'cooper-2019'],
  createdAt: '2024-11-15T08:00:00Z',
  updatedAt: '2025-06-10T15:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 3: ThermalShield Pro — Incremental improvement, Stage Testing
// High PRISM score (~82), positive ECV, approaching launch
// ---------------------------------------------------------------------------

const THERMAL_ID = 'proj-thermal-shield';
const THERMAL_EVAL_ID = 'eval-thermal-g4';

const thermal_pa = 8, thermal_ma = 7, thermal_lms = 8;
const thermal_lts = 9, thermal_cnl = 7, thermal_tf = 9, thermal_ef = 8;
const thermalTotal = computeTotal(thermal_pa, thermal_ma, thermal_lms, thermal_lts, thermal_cnl, thermal_tf, thermal_ef);
const thermalPs = lookupPs(thermalTotal);
// total = 8×2.8+7×1.8+8×1.4+9×1.4+7×1.4+9×0.8+8×0.4 = 22.4+12.6+11.2+12.6+9.8+7.2+3.2 = 79.0 → Ps≈74.6%

export const thermalShieldProject: PrismProject = {
  id: THERMAL_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'ThermalShield Pro Coating',
  description:
    'Next-generation thermal barrier coating for industrial exhaust systems. Extends service life by 2× over current product using a novel ceramic micro-structure formulation. Incremental extension of existing product platform.',
  stage: 'testing',
  gateNumber: 4,
  innovationType: 'incremental',
  status: 'active',
  trl: 8,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'VP Product Management',
  lead: 'Dr. Elena Vasquez',
  teamMembers: [
    { id: 'tm-ev', name: 'Dr. Elena Vasquez', role: 'Project Leader', allocationPercent: 60 },
    { id: 'tm-rb', name: 'Rob Brennan', role: 'Applications Engineer', allocationPercent: 80 },
  ],
  stakeholders: [
    { id: 'sh-ic', name: 'Industrial Coatings Div.', role: 'Business Owner', influence: 'high' },
  ],
  vocEvidenceNotes: 'Durability testing with 3 OEM customers confirmed 2× life extension spec. Price premium of 15% over current product validated in willingness-to-pay study.',
  prismEvaluations: [
    {
      id: THERMAL_EVAL_ID,
      projectId: THERMAL_ID,
      name: 'Gate 4 Review',
      mode: 'individual',
      raters: [
        { id: 'rater-ev-th', name: 'Dr. Elena Vasquez', type: 'human', scoredAt: '2025-11-05T10:00:00Z' },
      ],
      // Sub-factor scores (P-14). LMS: the same industrial coatings customers, channel and strategy (all at
      // the criterion score). CNL: exhaust makers write service life into contracts (CNL2 +1); only
      // high-temperature exhaust users need double the life (CNL3 -1). EF: the same chemistry family as the
      // current coating, already cleared (both at the criterion score).
      raterScores: [buildRaterScores('rater-ev-th', thermal_pa, thermal_ma, thermal_lms, thermal_lts, thermal_cnl, thermal_tf, thermal_ef, { CNL: [0, 1, -1] })],
      calculations: {
        mainScores: { PA: thermal_pa, MA: thermal_ma, LMS: thermal_lms, LTS: thermal_lts, CNL: thermal_cnl, TF: thermal_tf, EF: thermal_ef },
        scoredCriteria: 7,
        totalScore: thermalTotal,
        ps: thermalPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-11-05T09:00:00Z',
      updatedAt: '2025-11-05T11:00:00Z',
    },
  ],
  financials: {
    devCost: 420000,
    commercializationCost: 280000,
    validationCost: 180000,
    feasibilityCost: 60000,
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 930000 },
      { year: 2, amount: 1446000 },
      { year: 3, amount: 1653000 },
      { year: 4, amount: 1549000 },
      { year: 5, amount: 1238544 },
    ],
    probabilityFeasibilitySuccess: 1.0,
    probabilityDevelopmentSuccess: 1.0,  // Dev complete
    probabilityValidationSuccess: 0.92,  // Pv — high, late stage
    probabilityCommercialSuccess: 0.78,  // Pc
    probabilityTechnicalSuccess: 0.92,   // Pt = Pd×Pv (derived)
    probabilityOverallSuccess: 0.717,    // Ps = Pc×Pt (derived)
    resourcesRemaining: 280000,             // Only launch cost remaining
    resourcesRemainingUnit: 'dollars',
    // Gate 4: ECV = S×Pc×Pv - C×Pv - V
    // PV ≈ 5,870,000; ECV = 5870000×0.78×0.92 - 280000×0.92 - 180000 = 4213000 - 258000 - 180000 = 3775000
    pv: 5870000,
    ecv: 3775000,
    productivityIndex: 13.48, // ECV/resourcesRemaining = 3775000/280000 — high PI, late-stage
  },
  tags: ['coatings', 'industrial', 'incremental', 'high-pi'],
  createdAt: '2024-06-01T08:00:00Z',
  updatedAt: '2025-11-05T16:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 4: NovaBind Biopolymer Adhesive — Transformational, Stage Business-Case
// Mid PRISM score (~71), Gate 2, positive ECV but high uncertainty
// ---------------------------------------------------------------------------

const NOVABIND_ID = 'proj-novabind';
const NOVABIND_EVAL_ID = 'eval-novabind-g2';

const nova_pa = 8, nova_ma = 8, nova_lms = 4, nova_lts = 6;
const nova_cnl = 8, nova_tf = 4, nova_ef = 5;
const NOVA_SPREAD: Spread = { LMS: [0, -1, 1], CNL: [0, 1, -1], EF: [-1, 1] };
// The evaluation's total is the two raters' mean (mainScores below), not Priya's alone (67.2).
const novaTotal = computeTotal(7.5, 7.5, 3.5, 5.5, 7.5, 3.5, 5.0);
const novaPs = lookupPs(novaTotal);
// total = 7.5×2.8+7.5×1.8+3.5×1.4+5.5×1.4+7.5×1.4+3.5×0.8+5×0.4 = 21+13.5+4.9+7.7+10.5+2.8+2.0 = 62.4 → Ps≈52.2%

export const novabindProject: PrismProject = {
  id: NOVABIND_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'NovaBind Biopolymer Adhesive',
  description:
    'A transformational bio-based adhesive for sustainable packaging, derived from agricultural waste streams. Replaces petrochemical adhesives with equivalent bond strength and biodegradable end-of-life profile. Early-stage — business case being developed.',
  stage: 'business-case',
  gateNumber: 2,
  innovationType: 'transformational',
  status: 'active',
  trl: 3,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Chief Sustainability Officer',
  lead: 'Dr. Priya Sharma',
  teamMembers: [
    { id: 'tm-ps', name: 'Dr. Priya Sharma', role: 'Project Leader', allocationPercent: 70 },
    { id: 'tm-cl', name: 'Chris Lennon', role: 'Process Chemist', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh-cso', name: 'CSO Office', role: 'Sponsor', influence: 'high' },
    { id: 'sh-pkg', name: 'Global Packaging CPG Co.', role: 'Target Customer', influence: 'high' },
  ],
  vocEvidenceNotes: 'Exploratory interviews with 5 CPG sustainability directors. Regulatory pressure on single-use plastics driving strong interest. Willingness-to-pay TBD — price sensitivity high.',
  prismEvaluations: [
    {
      id: NOVABIND_EVAL_ID,
      projectId: NOVABIND_ID,
      name: 'Gate 2 Review',
      mode: 'group',
      raters: [
        { id: 'rater-ps-nb', name: 'Dr. Priya Sharma', type: 'human', scoredAt: '2025-07-12T09:00:00Z' },
        { id: 'rater-clb', name: 'Chris Lennon', type: 'human', scoredAt: '2025-07-12T09:30:00Z' },
      ],
      raterScores: [
        // Sub-factor scores (P-14). LMS: packaging adhesives are new ground for the sales force (LMS2 -1);
        // sustainable packaging is a strategic arena (LMS3 +1). CNL: CPG recyclability pledges name the need
        // (CNL2 +1); the first buyers are a few global CPGs (CNL3 -1). EF: a new bio-based chemistry needs
        // food-contact clearance (EF1 -1); compostability certification is routine (EF2 +1).
        buildRaterScores('rater-ps-nb', nova_pa, nova_ma, nova_lms, nova_lts, nova_cnl, nova_tf, nova_ef, NOVA_SPREAD),
        buildRaterScores('rater-clb', 7, 7, 3, 5, 7, 3, 5, NOVA_SPREAD),
      ],
      calculations: {
        mainScores: { PA: 7.5, MA: 7.5, LMS: 3.5, LTS: 5.5, CNL: 7.5, TF: 3.5, EF: 5.0 },
        scoredCriteria: 7,
        totalScore: novaTotal,
        ps: novaPs,
        psModel: 'lookup',
        groupStats: {
          standardDeviations: { PA: 0.50, MA: 0.50, LMS: 0.50, LTS: 0.50, CNL: 0.50, TF: 0.50, EF: 0.0 },
          debateZones: [],
        },
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-07-12T08:00:00Z',
      updatedAt: '2025-07-12T11:00:00Z',
    },
  ],
  financials: {
    devCost: 2400000,
    commercializationCost: 1800000,
    validationCost: 800000,
    feasibilityCost: 320000,
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 562000 },
      { year: 2, amount: 1685000 },
      { year: 3, amount: 3371000 },
      { year: 4, amount: 5056000 },
      { year: 5, amount: 5618000 },
      { year: 6, amount: 5149970 },
    ],
    probabilityFeasibilitySuccess: 0.70,  // Pf — scoping underway
    probabilityDevelopmentSuccess: 0.55,  // Pd — TRL 3, significant unknowns
    probabilityValidationSuccess: 0.75,   // Pv
    probabilityCommercialSuccess: 0.55,   // Pc — market not yet proven
    probabilityTechnicalSuccess: 0.413,   // Pt = Pd×Pv (derived)
    probabilityOverallSuccess: 0.227,     // Ps = Pc×Pt (derived)
    resourcesRemaining: 4000000,             // All stages remain
    resourcesRemainingUnit: 'dollars',
    // Gate 2: ECV = S×Ps×Pf - C×Pt×Pf - V×Pd×Pf - D×Pf - F
    // PV ≈ 17,380,000
    // ECV = 17380000×0.227×0.70 - 1800000×0.413×0.70 - 800000×0.55×0.70 - 2400000×0.70 - 320000
    //     = 2758000 - 520000 - 308000 - 1680000 - 320000 = -70000 (negative — high risk, early stage)
    pv: 17380000,
    ecv: -70000,
    productivityIndex: -0.018, // Negative ECV → negative PI
    // Phase 3: Fuzzy Pay-Off — high uncertainty (early stage, wide distribution)
    fuzzyPayoff: {
      npvPessimistic: -2000000,
      npvMostLikely: 200000,
      npvOptimistic: 8000000,
      computedAt: '2025-08-01T10:00:00Z',
      rov: 1533333,
      positiveAreaFraction: 0.42,
      possibilisticMean: 1033333,
    },
  },
  tags: ['biopolymer', 'sustainability', 'packaging', 'transformational'],
  createdAt: '2025-03-01T08:00:00Z',
  updatedAt: '2025-07-12T15:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 5: FlexSeal 360 — Incremental, Stage Scoping, On Hold
// Good PRISM score (~77), but portfolio gridlock forced hold
// ---------------------------------------------------------------------------

const FLEXSEAL_ID = 'proj-flexseal-360';
const FLEXSEAL_EVAL_ID = 'eval-flexseal-g1';

const flex_pa = 7, flex_ma = 6, flex_lms = 8;
const flex_lts = 8, flex_cnl = 7, flex_tf = 8, flex_ef = 7;
const flexTotal = computeTotal(flex_pa, flex_ma, flex_lms, flex_lts, flex_cnl, flex_tf, flex_ef);
const flexPs = lookupPs(flexTotal);
// total = 7×2.8+6×1.8+8×1.4+8×1.4+7×1.4+8×0.8+7×0.4 = 19.6+10.8+11.2+11.2+9.8+6.4+2.8 = 71.8 ≈ 72 → Ps≈66%

export const flexsealProject: PrismProject = {
  id: FLEXSEAL_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'FlexSeal 360 Pipe Repair Kit',
  description:
    'A next-generation flexible pipe repair system for industrial maintenance. One-product solution replaces a fragmented toolkit. Strong channel fit through existing MRO distribution. Placed on hold due to resource constraints — R&D bandwidth consumed by Robo-Crop.',
  stage: 'scoping',
  gateNumber: 1,
  innovationType: 'incremental',
  status: 'on-hold',
  trl: 4,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'VP Industrial Sales',
  lead: 'Dan Foster',
  teamMembers: [
    { id: 'tm-df', name: 'Dan Foster', role: 'Project Leader', allocationPercent: 20 },
  ],
  stakeholders: [
    { id: 'sh-mro', name: 'MRO Distribution Partners', role: 'Channel', influence: 'medium' },
  ],
  vocEvidenceNotes: 'Phone survey with 20 maintenance managers. Problem confirmed but urgency rated moderate (6/10). Replacement cycle 2-3 years.',
  prismEvaluations: [
    {
      id: FLEXSEAL_EVAL_ID,
      projectId: FLEXSEAL_ID,
      name: 'Gate 1 Screening',
      mode: 'individual',
      raters: [
        { id: 'rater-df-fs', name: 'Dan Foster', type: 'human', scoredAt: '2025-05-20T10:00:00Z' },
      ],
      // Sub-factor scores (P-14). LMS: sold through the existing MRO distribution (LMS1); maintenance
      // products are a sales strength (LMS2 +1); a one-product kit departs from the catalog strategy
      // (LMS3 -1). CNL: a fragmented toolkit is a known, widespread pain (all at the criterion score). EF:
      // pressure ratings as for the current repair products (both at the criterion score).
      raterScores: [buildRaterScores('rater-df-fs', flex_pa, flex_ma, flex_lms, flex_lts, flex_cnl, flex_tf, flex_ef, { LMS: [0, 1, -1] })],
      calculations: {
        mainScores: { PA: flex_pa, MA: flex_ma, LMS: flex_lms, LTS: flex_lts, CNL: flex_cnl, TF: flex_tf, EF: flex_ef },
        scoredCriteria: 7,
        totalScore: flexTotal,
        ps: flexPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-05-20T09:00:00Z',
      updatedAt: '2025-05-20T11:00:00Z',
    },
  ],
  financials: {
    devCost: 380000,
    commercializationCost: 220000,
    validationCost: 130000,
    feasibilityCost: 80000,
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 423000 },
      { year: 2, amount: 740000 },
      { year: 3, amount: 951000 },
      { year: 4, amount: 844086 },
    ],
    probabilityFeasibilitySuccess: 0.80,
    probabilityDevelopmentSuccess: 0.80,
    probabilityValidationSuccess: 0.90,
    probabilityCommercialSuccess: 0.70,
    probabilityTechnicalSuccess: 0.72,
    probabilityOverallSuccess: 0.504,
    resourcesRemaining: 810000,
    resourcesRemainingUnit: 'dollars',
    // Gate 1: ECV not computable (too early) — use Gate 2 formula as approximation
    // PV ≈ 2,590,000
    pv: 2590000,
    ecv: 780000,
    productivityIndex: 0.963,
  },
  tags: ['industrial', 'MRO', 'incremental', 'on-hold'],
  createdAt: '2025-04-15T08:00:00Z',
  updatedAt: '2025-05-20T16:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 6: SynFlow Smart Valve — Adjacent/Tech Dev, Stage Discovery
// Low PRISM score (~52), Gate 1, recently killed after poor scoring
// ---------------------------------------------------------------------------

const SYNFLOW_ID = 'proj-synflow-valve';
const SYNFLOW_EVAL_ID = 'eval-synflow-g1';

const syn_pa = 4, syn_ma = 5, syn_lms = 3;
const syn_lts = 6, syn_cnl = 4, syn_tf = 5, syn_ef = 4;
const synTotal = computeTotal(syn_pa, syn_ma, syn_lms, syn_lts, syn_cnl, syn_tf, syn_ef);
const synPs = lookupPs(synTotal);
// total = 4×2.8+5×1.8+3×1.4+6×1.4+4×1.4+5×0.8+4×0.4 = 11.2+9.0+4.2+8.4+5.6+4.0+1.6 = 44.0 → Ps≈22.2%

export const synflowProject: PrismProject = {
  id: SYNFLOW_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'SynFlow Smart Valve Platform',
  description:
    'IoT-connected smart valve with predictive maintenance diagnostics for industrial fluid systems. High technical ambition — requires new materials platform and cloud connectivity capabilities not in current portfolio. Killed at Gate 1 due to insufficient strategic fit and poor PRISM scoring.',
  stage: 'discovery',
  gateNumber: 1,
  innovationType: 'adjacent',
  status: 'killed',
  trl: 2,
  processVariant: 'full',
  trackType: 'technology-development',
  sponsor: 'CTO',
  lead: 'Kim Park',
  teamMembers: [
    { id: 'tm-kp', name: 'Kim Park', role: 'Project Leader', allocationPercent: 0 },
  ],
  stakeholders: [],
  vocEvidenceNotes: 'Insufficient VoC gathered before kill decision.',
  prismEvaluations: [
    {
      id: SYNFLOW_EVAL_ID,
      projectId: SYNFLOW_ID,
      name: 'Gate 1 Screening',
      mode: 'individual',
      raters: [
        { id: 'rater-kp-sf', name: 'Kim Park', type: 'human', scoredAt: '2025-09-08T09:00:00Z' },
      ],
      // Sub-factor scores (P-14). LMS: valve buyers already know the brand (LMS2 +1); connected services sit
      // outside the marketing strategy, the fit that killed it (LMS3 -1). CNL: predictive-maintenance demand
      // was vague in interviews (CNL2 -1); many fluid-system operators could use it (CNL3 +1). EF:
      // hazardous-area certification for a connected valve (both at the criterion score).
      raterScores: [buildRaterScores('rater-kp-sf', syn_pa, syn_ma, syn_lms, syn_lts, syn_cnl, syn_tf, syn_ef, { LMS: [0, 1, -1], CNL: [0, -1, 1] })],
      calculations: {
        mainScores: { PA: syn_pa, MA: syn_ma, LMS: syn_lms, LTS: syn_lts, CNL: syn_cnl, TF: syn_tf, EF: syn_ef },
        scoredCriteria: 7,
        totalScore: synTotal,
        ps: synPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-09-08T08:00:00Z',
      updatedAt: '2025-09-08T10:00:00Z',
    },
  ],
  financials: {
    devCost: 3200000,
    commercializationCost: 2400000,
    validationCost: 1200000,
    feasibilityCost: 400000,
    discountRate: 0.05,
    cashFlows: [
      { year: 2, amount: 469000 },
      { year: 3, amount: 1408000 },
      { year: 4, amount: 2816000 },
      { year: 5, amount: 3754297 },
    ],
    probabilityFeasibilitySuccess: 0.40,
    probabilityDevelopmentSuccess: 0.35,
    probabilityValidationSuccess: 0.60,
    probabilityCommercialSuccess: 0.40,
    probabilityTechnicalSuccess: 0.21,
    probabilityOverallSuccess: 0.084,
    resourcesRemaining: 0, // Killed — no resources remaining
    resourcesRemainingUnit: 'dollars',
    pv: 6900000,
    // Gate 2 ECV formula (approx): heavily negative due to low probabilities and high cost
    ecv: -2980000,
  },
  tags: ['IoT', 'valves', 'killed', 'tech-dev'],
  createdAt: '2025-07-01T08:00:00Z',
  updatedAt: '2025-09-08T12:00:00Z',
  killedAt: '2025-09-08T12:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 7: CleanBurn Combustion Catalyst — Transformational, Post-Launch
// High PRISM score (~84), Gate 5 complete, launched — NPVI contribution
// ---------------------------------------------------------------------------

const CLEANBURN_ID = 'proj-cleanburn';
const CLEANBURN_EVAL_ID = 'eval-cleanburn-g3';

const cb_pa = 9, cb_ma = 8, cb_lms = 7, cb_lts = 9;
const cb_cnl = 9, cb_tf = 8, cb_ef = 10;
const cbTotal = computeTotal(cb_pa, cb_ma, cb_lms, cb_lts, cb_cnl, cb_tf, cb_ef);
const cbPs = lookupPs(cbTotal);
// total = 9×2.8+8×1.8+7×1.4+9×1.4+9×1.4+8×0.8+10×0.4 = 25.2+14.4+9.8+12.6+12.6+6.4+4.0 = 85.0 → Ps=82%

export const cleanburnProject: PrismProject = {
  id: CLEANBURN_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'CleanBurn Combustion Catalyst',
  description:
    'Revolutionary combustion catalyst that reduces industrial boiler NOx emissions by 60% without post-combustion treatment. Launched Q1 2025. Exceeding Year 1 revenue targets by 18%. Contributing to portfolio NPVI.',
  stage: 'post-launch',
  gateNumber: 5,
  innovationType: 'transformational',
  status: 'completed',
  trl: 9,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Technology',
  lead: 'Dr. Fatima Al-Hassan',
  teamMembers: [
    { id: 'tm-fah', name: 'Dr. Fatima Al-Hassan', role: 'Project Leader', allocationPercent: 30 },
  ],
  stakeholders: [
    { id: 'sh-epa', name: 'Regulatory Affairs', role: 'Compliance', influence: 'high' },
    { id: 'sh-util', name: 'Industrial Utilities Div.', role: 'Sales Channel', influence: 'high' },
  ],
  vocEvidenceNotes: 'Field validation with 6 utility customers. All confirmed ≥55% NOx reduction. Three 5-year supply agreements signed at launch.',
  prismEvaluations: [
    {
      id: CLEANBURN_EVAL_ID,
      projectId: CLEANBURN_ID,
      name: 'Gate 3 Review (archived)',
      mode: 'individual',
      raters: [
        { id: 'rater-fah-cb', name: 'Dr. Fatima Al-Hassan', type: 'human', scoredAt: '2024-03-15T10:00:00Z' },
      ],
      // Sub-factor scores (P-14). LMS: the same boiler-service channel (LMS1); combustion engineering is a
      // strength (LMS2 +1); selling on emissions compliance was a newer message (LMS3 -1). CNL: NOx limits
      // make the need explicit (CNL2 +1); only boilers under tight limits need it (CNL3 -1). EF: it cuts
      // emissions and needs no approval (both 10).
      raterScores: [buildRaterScores('rater-fah-cb', cb_pa, cb_ma, cb_lms, cb_lts, cb_cnl, cb_tf, cb_ef, { LMS: [0, 1, -1], CNL: [0, 1, -1] })],
      calculations: {
        mainScores: { PA: cb_pa, MA: cb_ma, LMS: cb_lms, LTS: cb_lts, CNL: cb_cnl, TF: cb_tf, EF: cb_ef },
        scoredCriteria: 7,
        totalScore: cbTotal,
        ps: cbPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2024-03-15T09:00:00Z',
      updatedAt: '2024-03-15T11:00:00Z',
    },
  ],
  financials: {
    devCost: 1100000,
    commercializationCost: 700000,
    validationCost: 450000,
    feasibilityCost: 120000,
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 1470000 },
      { year: 2, amount: 2745000 },
      { year: 3, amount: 3431000 },
      { year: 4, amount: 3725000 },
      { year: 5, amount: 3431000 },
      { year: 6, amount: 2939543 },
    ],
    probabilityFeasibilitySuccess: 1.0,
    probabilityDevelopmentSuccess: 1.0,
    probabilityValidationSuccess: 1.0,
    probabilityCommercialSuccess: 1.0,  // Launched — probabilities realized
    probabilityTechnicalSuccess: 1.0,
    probabilityOverallSuccess: 1.0,
    resourcesRemaining: 700000,            // Launch cost (post-launch support)
    resourcesRemainingUnit: 'dollars',
    // Gate 5: ECV = S×Pc - C = 14,800,000×1.0 - 700,000 = 14,100,000
    pv: 14800000,
    ecv: 14100000,
    productivityIndex: 20.14, // ECV/resourcesRemaining
    npvi: 0.18,               // 18% of annual revenue from this new product
    // Phase 3: Fuzzy Pay-Off — all-positive (launched product, known revenue)
    fuzzyPayoff: {
      npvPessimistic: 8000000,
      npvMostLikely: 14100000,
      npvOptimistic: 22000000,
      computedAt: '2025-03-01T10:00:00Z',
      rov: 14433333,
      positiveAreaFraction: 1.0,
      possibilisticMean: 14433333,
    },
  },
  // Phase 3: Post-launch review data
  postLaunchReviewComplete: true,
  hitRateMet: true,
  actualLaunchDate: '2025-01-15',
  tags: ['emissions', 'catalyst', 'transformational', 'launched', 'npvi'],
  createdAt: '2023-06-01T08:00:00Z',
  updatedAt: '2025-10-01T08:00:00Z',
};

// ---------------------------------------------------------------------------
// Project 8: QuietFlow Acoustic Insulation — Adjacent, Stage Launch (near-launch)
// PRISM ~77, Gate 4 passed, entering launch
// ---------------------------------------------------------------------------

const QUIETFLOW_ID = 'proj-quietflow';
const QUIETFLOW_EVAL_ID = 'eval-quietflow-g3';

const qf_pa = 7, qf_ma = 8, qf_lms = 7, qf_lts = 7;
const qf_cnl = 8, qf_tf = 7, qf_ef = 8;
const qfTotal = computeTotal(qf_pa, qf_ma, qf_lms, qf_lts, qf_cnl, qf_tf, qf_ef);
const qfPs = lookupPs(qfTotal);
// total = 7×2.8+8×1.8+7×1.4+7×1.4+8×1.4+7×0.8+8×0.4 = 19.6+14.4+9.8+9.8+11.2+5.6+3.2 = 73.6 → Ps≈67.4%

export const quietflowProject: PrismProject = {
  id: QUIETFLOW_ID,
  portfolioId: DEMO_PORTFOLIO_ID,
  name: 'QuietFlow Acoustic Insulation Panel',
  description:
    'A lightweight acoustic insulation panel for commercial HVAC systems. Achieves 40% better noise reduction than current fiberglass products at equal weight. Adjacent extension of core thermal insulation competency into acoustic performance.',
  stage: 'launch',
  gateNumber: 5,
  innovationType: 'adjacent',
  status: 'active',
  trl: 9,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP Building Products',
  lead: 'Natalie Brooks',
  teamMembers: [
    { id: 'tm-nb', name: 'Natalie Brooks', role: 'Project Leader', allocationPercent: 80 },
    { id: 'tm-sg', name: 'Sam Grant', role: 'Market Development', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh-hvac', name: 'HVAC OEM Partners', role: 'Channel', influence: 'high' },
    { id: 'sh-arch', name: 'Architecture Specifiers', role: 'Influencer', influence: 'medium' },
  ],
  vocEvidenceNotes: 'Beta tests with 4 HVAC OEMs. Acoustic performance certified by independent lab. Three OEMs have placed launch orders contingent on certification.',
  prismEvaluations: [
    {
      id: QUIETFLOW_EVAL_ID,
      projectId: QUIETFLOW_ID,
      name: 'Gate 3 Review',
      mode: 'individual',
      raters: [
        { id: 'rater-nb-qf', name: 'Natalie Brooks', type: 'human', scoredAt: '2025-04-18T10:00:00Z' },
      ],
      // Sub-factor scores (P-14). LMS: the same HVAC insulation channel (LMS1); selling on acoustics is a new
      // skill (LMS2 -1); an adjacent extension fits the strategy (LMS3 +1). CNL: noise limits in commercial
      // buildings are written (CNL2 +1); acoustic-critical HVAC jobs are a subset (CNL3 -1). EF: building-
      // code fire ratings as for the current panels (both at the criterion score).
      raterScores: [buildRaterScores('rater-nb-qf', qf_pa, qf_ma, qf_lms, qf_lts, qf_cnl, qf_tf, qf_ef, { LMS: [0, -1, 1], CNL: [0, 1, -1] })],
      calculations: {
        mainScores: { PA: qf_pa, MA: qf_ma, LMS: qf_lms, LTS: qf_lts, CNL: qf_cnl, TF: qf_tf, EF: qf_ef },
        scoredCriteria: 7,
        totalScore: qfTotal,
        ps: qfPs,
        psModel: 'lookup',
      },
      criteriaVersion: PRISM_CRITERIA_VERSION,
      createdAt: '2025-04-18T09:00:00Z',
      updatedAt: '2025-04-18T11:00:00Z',
    },
  ],
  financials: {
    devCost: 560000,
    commercializationCost: 380000,
    validationCost: 200000,
    feasibilityCost: 90000,
    discountRate: 0.05,
    cashFlows: [
      { year: 1, amount: 669000 },
      { year: 2, amount: 1338000 },
      { year: 3, amount: 1912000 },
      { year: 4, amount: 2103000 },
      { year: 5, amount: 1911169 },
    ],
    probabilityFeasibilitySuccess: 1.0,
    probabilityDevelopmentSuccess: 1.0,
    probabilityValidationSuccess: 0.98,
    probabilityCommercialSuccess: 0.82,
    probabilityTechnicalSuccess: 0.98,
    probabilityOverallSuccess: 0.804,
    resourcesRemaining: 380000,
    resourcesRemainingUnit: 'dollars',
    // Gate 5: ECV = S×Pc - C = 6,730,000×0.82 - 380,000 = 5,518,600 - 380,000 = 5,138,600 ≈ 5,139,000
    pv: 6730000,
    ecv: 5139000,
    productivityIndex: 13.52,
  },
  tags: ['acoustics', 'HVAC', 'adjacent', 'near-launch'],
  createdAt: '2024-04-01T08:00:00Z',
  updatedAt: '2025-09-22T16:00:00Z',
};

// ---------------------------------------------------------------------------
// DEMO_PROJECTS array
// ---------------------------------------------------------------------------

export const DEMO_PROJECTS: PrismProject[] = [
  roboCropProject,     // transformational — development — active    — PRISM 74/68%  (Cooper RTM 2025)
  roboPickerProject,   // adjacent         — development — active    — PRISM 50/35%  (ECV fixture)
  thermalShieldProject,// incremental      — testing     — active    — PRISM 79/74%
  novabindProject,     // transformational — business-case — active  — PRISM 67/58%  (neg ECV)
  flexsealProject,     // incremental      — scoping     — on-hold   — PRISM 72/66%
  synflowProject,      // adjacent         — discovery   — killed    — PRISM 44/22%
  cleanburnProject,    // transformational — post-launch — completed — PRISM 85/82%
  quietflowProject,    // adjacent         — launch      — active    — PRISM 74/67%
];

// ---------------------------------------------------------------------------
// DEMO_IDEAS — 3 ideas in the pipeline
// ---------------------------------------------------------------------------

export const DEMO_GATE_REVIEWS: GateReviewRecord[] = [
  {
    id: 'gd-robo-crop-g1',
    projectId: ROBO_CROP_ID,
    gateNumber: 1,
    reviewDate: '2024-09-10',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Strategic alignment confirmed', met: true },
      { criterion: 'No regulatory barriers identified', met: true },
    ],
    shouldMeet: [
      { criterion: 'Market size adequate', score: 9 },
      { criterion: 'Technical feasibility plausible', score: 7 },
    ],
    resourcesCommitted: true,
    committedFtes: 1.5,
    committedBudget: 250000,
    rationale: 'Green light for Scoping stage. Labor shortage is a validated macro trend.',
    decidedBy: 'VP Operations',
    createdAt: '2024-09-10',
    updatedAt: '2024-09-10',
  },
  {
    id: 'gd-robo-crop-g2',
    projectId: ROBO_CROP_ID,
    gateNumber: 2,
    reviewDate: '2025-02-20',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Business case completed', met: true },
      { criterion: 'VoC research conducted (≥10 customers)', met: true },
      { criterion: 'IP freedom-to-operate confirmed', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV positive', score: 8 },
      { criterion: 'PRISM Ps ≥ 60%', score: 8 },
      { criterion: 'Resource plan realistic', score: 7 },
    ],
    resourcesCommitted: true,
    committedFtes: 5.0,
    committedBudget: 900000,
    rationale: 'Approved for Development. PRISM mean Ps 68%. Technology Leverage debate zone (σ=2.24) resolved via additional technical assessment.',
    prismEvaluationId: ROBO_CROP_EVAL_ID,
    snapshot: {
      gateNumber: 2,
      capturedAt: '2025-02-20T14:00:00Z',
      ecv: 1420000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 12800000,
        probabilityCommercialSuccess: 0.65,
        probabilityValidationSuccess: 0.85,
        probabilityDevelopmentSuccess: 0.70,
        probabilityFeasibilitySuccess: 0.80,
        commercializationCost: 2200000,
        validationCost: 900000,
        devCost: 1800000,
        feasibilityCost: 250000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-02-20',
    updatedAt: '2025-02-20',
  },
  {
    id: 'gd-robo-crop-g3',
    projectId: ROBO_CROP_ID,
    gateNumber: 3,
    reviewDate: '2025-08-15',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Development plan approved', met: true },
      { criterion: 'Prototype meets spec', met: true },
      { criterion: 'Launch plan defined', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV above portfolio hurdle', score: 8 },
      { criterion: 'PRISM Ps ≥ 65%', score: 7 },
      { criterion: 'Key risk mitigated', score: 7 },
    ],
    resourcesCommitted: true,
    committedFtes: 8.0,
    committedBudget: 1800000,
    rationale: 'Approved for full Development. PRISM group mean Ps 68% (TAM 82%, LEC 60%). Technology Leverage dispersion resolved.',
    prismEvaluationId: ROBO_CROP_EVAL_ID,
    snapshot: {
      gateNumber: 3,
      capturedAt: '2025-08-15T14:00:00Z',
      ecv: 1791000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 14290000,
        probabilityCommercialSuccess: 0.65,
        probabilityValidationSuccess: 0.85,
        probabilityDevelopmentSuccess: 0.70,
        probabilityFeasibilitySuccess: 1.0,
        commercializationCost: 2200000,
        validationCost: 900000,
        devCost: 1800000,
        feasibilityCost: 250000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-08-15',
    updatedAt: '2025-08-15',
  },
  {
    id: 'gd-picker-g3',
    projectId: ROBO_PICKER_ID,
    gateNumber: 3,
    reviewDate: '2025-06-10',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Prototype validated at 500 units/hour', met: true },
      { criterion: 'Three pilot customers committed', met: true },
      { criterion: 'IP filing in progress', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV exceeds $1M threshold', score: 8 },
      { criterion: 'Competitive advantage sustainable', score: 6 },
      { criterion: 'Manufacturing plan viable', score: 7 },
    ],
    resourcesCommitted: true,
    committedFtes: 6.0,
    committedBudget: 1300000,
    rationale: 'ECV = $1,112,500. Go to Development. Pc=60% reflects competitive uncertainty. Pilot customer commitments reduce commercial risk.',
    snapshot: {
      gateNumber: 3,
      capturedAt: '2025-06-10T15:00:00Z',
      ecv: 1112500,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 8000000,
        probabilityCommercialSuccess: 0.60,
        probabilityValidationSuccess: 0.80,
        probabilityDevelopmentSuccess: 0.625,
        probabilityFeasibilitySuccess: 1.0,
        commercializationCost: 500000,
        validationCost: 700000,
        devCost: 600000,
        feasibilityCost: 150000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-06-10',
    updatedAt: '2025-06-10',
  },
  {
    id: 'gd-thermal-g4',
    projectId: THERMAL_ID,
    gateNumber: 4,
    reviewDate: '2025-11-05',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Beta testing complete with 3 OEM customers', met: true },
      { criterion: 'Manufacturing scale-up validated', met: true },
      { criterion: 'Launch plan approved', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV exceeds hurdle rate', score: 9 },
      { criterion: 'Customer satisfaction ≥8/10', score: 9 },
      { criterion: 'Margin target met', score: 8 },
    ],
    resourcesCommitted: true,
    committedFtes: 3.0,
    committedBudget: 280000,
    rationale: 'Full green light for launch. High-confidence project with strong customer pull.',
    prismEvaluationId: THERMAL_EVAL_ID,
    snapshot: {
      gateNumber: 4,
      capturedAt: '2025-11-05T16:00:00Z',
      ecv: 3775000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 5870000,
        probabilityCommercialSuccess: 0.78,
        probabilityValidationSuccess: 0.92,
        probabilityDevelopmentSuccess: 1.0,
        probabilityFeasibilitySuccess: 1.0,
        commercializationCost: 280000,
        validationCost: 180000,
        devCost: 420000,
        feasibilityCost: 60000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'VP Product Management',
    createdAt: '2025-11-05',
    updatedAt: '2025-11-05',
  },
  {
    id: 'gd-novabind-g2',
    projectId: NOVABIND_ID,
    gateNumber: 2,
    reviewDate: '2025-07-12',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Lab synthesis feasibility confirmed', met: true },
      { criterion: 'Market size data collected', met: true },
      { criterion: 'No blocking patents identified', met: true },
    ],
    shouldMeet: [
      { criterion: 'ECV positive (adjusted for early uncertainty)', score: 4 },
      { criterion: 'Strategic fit with sustainability mandate', score: 9 },
      { criterion: 'Technical risk mitigation plan exists', score: 6 },
    ],
    resourcesCommitted: true,
    committedFtes: 3.0,
    committedBudget: 320000,
    rationale: 'ECV slightly negative ($-70,000) but strategic imperative to develop sustainable product line overrides. Decision to proceed to Business Case with focused VoC and cost-of-goods work.',
    prismEvaluationId: NOVABIND_EVAL_ID,
    decidedBy: 'Chief Sustainability Officer',
    createdAt: '2025-07-12',
    updatedAt: '2025-07-12',
  },
  {
    id: 'gd-flexseal-g1',
    projectId: FLEXSEAL_ID,
    gateNumber: 1,
    reviewDate: '2025-05-20',
    decision: 'hold',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Idea aligns with business strategy', met: true },
    ],
    shouldMeet: [
      { criterion: 'Market size adequate', score: 6 },
      { criterion: 'Technical approach plausible', score: 8 },
    ],
    resourcesCommitted: false,
    rationale: 'HOLD — not killed. Viable project (PRISM Ps=66%) but portfolio is at capacity. Reassess at next quarterly portfolio review when Robo-Crop transitions to Validation.',
    prismEvaluationId: FLEXSEAL_EVAL_ID,
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-05-20',
    updatedAt: '2025-05-20',
  },
  {
    id: 'gd-synflow-g1',
    projectId: SYNFLOW_ID,
    gateNumber: 1,
    reviewDate: '2025-09-08',
    decision: 'kill',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Aligns with core competencies', met: false, notes: 'IoT platform requires capabilities we do not possess' },
      { criterion: 'Market size adequate', met: true },
    ],
    shouldMeet: [
      { criterion: 'PRISM score ≥ 60', score: 2, notes: 'PRISM Ps only 22% — well below portfolio threshold' },
      { criterion: 'Technical feasibility plausible', score: 3 },
      { criterion: 'Strategic fit', score: 3 },
    ],
    resourcesCommitted: false,
    rationale: 'KILLED. Must-meet criterion failed (core competency misalignment). PRISM Ps=22% confirms poor fit. Resources redirected to Robo-Crop and NovaBind.',
    prismEvaluationId: SYNFLOW_EVAL_ID,
    decidedBy: 'CTO',
    createdAt: '2025-09-08',
    updatedAt: '2025-09-08',
  },
  {
    id: 'gd-cleanburn-g5',
    projectId: CLEANBURN_ID,
    gateNumber: 5,
    reviewDate: '2025-01-08',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'EPA pre-compliance confirmed', met: true },
      { criterion: 'Launch supply chain secured', met: true },
      { criterion: 'Sales force trained', met: true },
    ],
    shouldMeet: [
      { criterion: 'Revenue forecast validated', score: 9 },
      { criterion: 'Launch budget approved', score: 9 },
    ],
    resourcesCommitted: true,
    committedFtes: 2.0,
    committedBudget: 700000,
    rationale: 'Full launch approved. Supply agreements with 3 anchor customers in place.',
    snapshot: {
      gateNumber: 5,
      capturedAt: '2025-01-08T16:00:00Z',
      ecv: 14100000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 14800000,
        probabilityCommercialSuccess: 1.0,
        probabilityValidationSuccess: 1.0,
        probabilityDevelopmentSuccess: 1.0,
        probabilityFeasibilitySuccess: 1.0,
        commercializationCost: 700000,
        validationCost: 450000,
        devCost: 1100000,
        feasibilityCost: 120000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-01-08',
    updatedAt: '2025-01-08',
  },
  {
    id: 'gd-quietflow-g4',
    projectId: QUIETFLOW_ID,
    gateNumber: 4,
    reviewDate: '2025-09-22',
    decision: 'go',
    attendees: [],
    deliverables: [],
    mustMeet: [
      { criterion: 'Acoustic certification obtained', met: true },
      { criterion: 'Manufacturing process validated', met: true },
      { criterion: 'Launch supply chain ready', met: true },
    ],
    shouldMeet: [
      { criterion: 'Pre-launch orders in hand', score: 8 },
      { criterion: 'ECV exceeds hurdle', score: 9 },
    ],
    resourcesCommitted: true,
    committedFtes: 4.0,
    committedBudget: 380000,
    rationale: 'Full launch approval. Three OEM orders secured. Launch Q1 2026.',
    prismEvaluationId: QUIETFLOW_EVAL_ID,
    snapshot: {
      gateNumber: 4,
      capturedAt: '2025-09-22T16:00:00Z',
      ecv: 5139000,
      formulaVariant: 'gate-specific',
      inputs: {
        payoff: 6730000,
        probabilityCommercialSuccess: 0.82,
        probabilityValidationSuccess: 0.98,
        probabilityDevelopmentSuccess: 1.0,
        probabilityFeasibilitySuccess: 1.0,
        commercializationCost: 380000,
        validationCost: 200000,
        devCost: 560000,
        feasibilityCost: 90000,
      },
      ps: null,
      prismScore: null,
      pi: null,
      resourcesRemaining: null,
    },
    decidedBy: 'Portfolio Review Board',
    createdAt: '2025-09-22',
    updatedAt: '2025-09-22',
  },
];

export const DEMO_IDEAS: IdeaModel[] = [
  {
    id: 'idea-001',
    title: 'Self-Healing Pipeline Liner',
    description:
      'A micro-encapsulated polymer liner that autonomously repairs small cracks in water and gas pipelines, reducing maintenance downtime by an estimated 70%.',
    submittedBy: 'Field Operations Team',
    submittedAt: '2026-01-15T09:00:00Z',
    status: 'under-review',
    score: 7.5,
    reviewNotes: 'Strong concept with large market. Need VoC and IP landscape review before Gate 1.',
    reviewedAt: '2026-01-22T14:00:00Z',
    reviewedBy: 'Innovation Team',
    tags: ['pipeline', 'self-healing', 'infrastructure'],
    createdAt: '2026-01-15T09:00:00Z',
    updatedAt: '2026-01-22T14:00:00Z',
  },
  {
    id: 'idea-002',
    title: 'Wearable Vibration Monitor for Rotating Equipment',
    description:
      'Clip-on IoT sensor that monitors bearing vibration in industrial motors and compressors. Sends predictive maintenance alerts before failure. Targets SME market underserved by existing PLC-based systems.',
    submittedBy: 'Maintenance Engineering',
    submittedAt: '2026-02-03T11:00:00Z',
    status: 'submitted',
    tags: ['IoT', 'predictive-maintenance', 'industrial'],
    createdAt: '2026-02-03T11:00:00Z',
    updatedAt: '2026-02-03T11:00:00Z',
  },
  {
    id: 'idea-003',
    title: 'Recyclable Thermal Packaging Film',
    description:
      'A curbside-recyclable thermal barrier film for cold-chain food delivery packaging. Drop-in replacement for EPS foam liners currently used in grocery delivery boxes.',
    submittedBy: 'Dr. Priya Sharma (NovaBind team)',
    submittedAt: '2026-03-01T08:00:00Z',
    status: 'submitted',
    score: 6.8,
    tags: ['sustainability', 'packaging', 'cold-chain'],
    createdAt: '2026-03-01T08:00:00Z',
    updatedAt: '2026-03-01T08:00:00Z',
  },
];

// ---------------------------------------------------------------------------
// Portfolio settings
// ---------------------------------------------------------------------------

const DEMO_PORTFOLIO_SETTINGS: PortfolioSettings = {
  defaultDiscountRate: 0.05,
  npviLookbackYears: 5,
  psModel: DEFAULT_PS_MODEL,
  strategicBuckets: [
    {
      id: 'bucket-incremental',
      name: 'Incremental',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-adjacent',
      name: 'Adjacent',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-transformational',
      name: 'Transformational',
      targetAllocationPercent: 40,
    },
  ],
  gateTemplates: {
    '1': {
      mustMeet: ['Strategic alignment confirmed', 'No regulatory barriers identified'],
      shouldMeet: ['Market size adequate', 'Technical feasibility plausible', 'Team available'],
    },
    '2': {
      mustMeet: ['Business case completed', 'VoC research conducted (≥10 customers)', 'IP freedom-to-operate confirmed'],
      shouldMeet: ['ECV positive', 'PRISM score ≥ 65', 'Resource plan realistic'],
    },
    '3': {
      mustMeet: ['Development plan approved', 'Prototype meets spec', 'Launch plan defined'],
      shouldMeet: ['ECV above portfolio hurdle', 'PRISM score ≥ 65', 'Key technical risk mitigated'],
    },
    '4': {
      mustMeet: ['Beta testing complete', 'Manufacturing process validated', 'Launch supply chain ready'],
      shouldMeet: ['ECV exceeds hurdle rate', 'Customer satisfaction ≥8/10', 'Margin target met'],
    },
    '5': {
      mustMeet: ['Regulatory/compliance confirmed', 'Launch supply chain secured', 'Sales force trained'],
      shouldMeet: ['Revenue forecast validated', 'Launch budget approved'],
    },
  },
};

// ---------------------------------------------------------------------------
// DEMO_PORTFOLIO
// ---------------------------------------------------------------------------

export const DEMO_PORTFOLIO: Portfolio = {
  id: DEMO_PORTFOLIO_ID,
  name: 'Cooper Innovation Portfolio — Demo',
  description:
    'Pre-loaded sample portfolio based on Bob Cooper\'s published NPD case studies (PRISM, ECV, the stage-gate process). Includes exact Robo-Crop evaluator scores from Cooper (2025, RTM) and the Robo-Picker ECV fixture from Cooper (2019). Use this data to explore all portfolio tools, then replace with your own projects.',
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2026-03-24T00:00:00Z',
  strategicBuckets: DEMO_PORTFOLIO_SETTINGS.strategicBuckets,
  settings: DEMO_PORTFOLIO_SETTINGS,
};
