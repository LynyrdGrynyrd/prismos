/**
 * Realistic test fixtures for Phase 2 calculator tests.
 * All 8 projects have every required PrismProject field populated.
 */

import type { PrismProject } from '@/modules/projects/model/prism-project';

const BASE_FINANCIALS = {
  devCost: 500_000,
  commercializationCost: 200_000,
  validationCost: 100_000,
  feasibilityCost: 50_000,
  discountRate: 0.08,
  cashFlows: [
    { year: 1, amount: 800_000 },
    { year: 2, amount: 1_200_000 },
    { year: 3, amount: 900_000 },
  ],
  probabilityFeasibilitySuccess: 0.8,
  probabilityDevelopmentSuccess: 0.7,
  probabilityValidationSuccess: 0.8,
  probabilityCommercialSuccess: 0.6,
  resourcesRemaining: 400_000,
  resourcesRemainingUnit: 'dollars' as const,
  pv: 2_400_000,
  ecv: 1_200_000,
};

/** Project 1: Active early-stage — discovery, TRL 2, no launch dates */
const EARLY_DISCOVERY: PrismProject = {
  id: 'p1-discovery',
  portfolioId: 'portfolio-main',
  name: 'NextGen Thermal Interface Material',
  description: 'Exploratory graphene-based TIM for high-power electronics.',
  stage: 'discovery',
  gateNumber: 1,
  innovationType: 'radical',
  status: 'active',
  trl: 2,
  processVariant: 'full',
  trackType: 'technology-development',
  sponsor: 'Dr. Sarah Chen',
  lead: 'Marcus Webb',
  teamMembers: [
    { id: 'tm1', name: 'Marcus Webb', role: 'Project Leader', allocationPercent: 50 },
  ],
  stakeholders: [
    { id: 'sh1', name: 'Dr. Sarah Chen', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'new',
  marketNewness: 'familiar',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    devCost: 800_000,
    ecv: 2_500_000,
    resourcesRemaining: 750_000,
  },
  gateDecisions: [],
  tags: ['graphene', 'thermal'],
  createdAt: '2025-01-15T09:00:00Z',
  updatedAt: '2025-03-01T10:00:00Z',
};

/** Project 2: Active early-stage — scoping, TRL 3, no launch dates */
const EARLY_SCOPING: PrismProject = {
  id: 'p2-scoping',
  portfolioId: 'portfolio-main',
  name: 'Lightweight Structural Foam Composite',
  description: 'Bio-based foam for automotive lightweighting.',
  stage: 'scoping',
  gateNumber: 2,
  innovationType: 'adjacent',
  status: 'active',
  trl: 3,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'James Okafor',
  lead: 'Priya Nair',
  teamMembers: [
    { id: 'tm2', name: 'Priya Nair', role: 'Project Leader', allocationPercent: 75 },
  ],
  stakeholders: [
    { id: 'sh2', name: 'James Okafor', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'familiar',
  marketNewness: 'base',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    ecv: 4_100_000,
    resourcesRemaining: 480_000,
  },
  gateDecisions: [],
  tags: ['bio-based', 'automotive'],
  createdAt: '2025-02-01T09:00:00Z',
  updatedAt: '2025-03-10T10:00:00Z',
};

/** Project 3: Active development — TRL 5, targetLaunchDate set, gate 3 projected */
const ACTIVE_DEVELOPMENT: PrismProject = {
  id: 'p3-development',
  portfolioId: 'portfolio-main',
  name: 'High-Purity Graphite Anode',
  description: 'Battery-grade graphite anode for EV market.',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'adjacent',
  status: 'active',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Keiko Tanaka',
  lead: 'Raj Patel',
  teamMembers: [
    { id: 'tm3', name: 'Raj Patel', role: 'Project Leader', allocationPercent: 100 },
    { id: 'tm3b', name: 'Lisa Monroe', role: 'R&D Engineer', allocationPercent: 60 },
  ],
  stakeholders: [
    { id: 'sh3', name: 'Keiko Tanaka', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'base',
  marketNewness: 'new',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    devCost: 1_200_000,
    ecv: 8_700_000,
    resourcesRemaining: 900_000,
    plannedCostByStage: { discovery: 80_000, scoping: 120_000, 'business-case': 200_000 },
    actualCostByStage: { discovery: 82_000, scoping: 118_000, 'business-case': 204_000 },
  },
  gateDecisions: [],
  tags: ['battery', 'ev', 'anode'],
  createdAt: '2024-06-01T09:00:00Z',
  updatedAt: '2025-03-15T10:00:00Z',
  stageChangedAt: '2025-01-10T08:00:00Z',
  targetLaunchDate: '2026-06-30',
  projectedGateDates: { '3': '2025-02-01' },
};

/** Project 4: Active testing — TRL 7, on-time gate 4 */
const ACTIVE_TESTING: PrismProject = {
  id: 'p4-testing',
  portfolioId: 'portfolio-main',
  name: 'Flexible Graphite Heat Spreader',
  description: 'Roll-to-roll flexible graphite for electronics thermal management.',
  stage: 'testing',
  gateNumber: 4,
  innovationType: 'incremental',
  status: 'active',
  trl: 7,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Tom Bradley',
  lead: 'Anita Sharma',
  teamMembers: [
    { id: 'tm4', name: 'Anita Sharma', role: 'Project Leader', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh4', name: 'Tom Bradley', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'base',
  marketNewness: 'base',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    devCost: 600_000,
    ecv: 5_300_000,
    resourcesRemaining: 150_000,
    plannedCostByStage: { discovery: 50_000, scoping: 100_000, 'business-case': 150_000, development: 300_000 },
    actualCostByStage: { discovery: 49_000, scoping: 98_000, 'business-case': 148_000, development: 295_000 },
  },
  gateDecisions: [],
  tags: ['flexible', 'heat-spreader'],
  createdAt: '2023-09-01T09:00:00Z',
  updatedAt: '2025-03-20T10:00:00Z',
  stageChangedAt: '2025-03-01T08:00:00Z',
  targetLaunchDate: '2025-09-30',
  projectedGateDates: { '4': '2025-03-15' },
};

/** Project 5: Completed — hitRateMet=true, postLaunchReviewComplete=true */
export const COMPLETED_HIT_PROJECT: PrismProject = {
  id: 'p5-completed',
  portfolioId: 'portfolio-main',
  name: 'Natural Graphite Lubricant Additive',
  description: 'High-performance dry lubricant for industrial applications.',
  stage: 'post-launch',
  gateNumber: 5,
  innovationType: 'incremental',
  status: 'completed',
  trl: 9,
  processVariant: 'lite',
  trackType: 'commercial',
  sponsor: 'Maria Santos',
  lead: 'Kevin Liu',
  teamMembers: [
    { id: 'tm5', name: 'Kevin Liu', role: 'Project Leader', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh5', name: 'Maria Santos', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'base',
  marketNewness: 'base',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    devCost: 300_000,
    ecv: 3_200_000,
    resourcesRemaining: 0,
    plannedCostByStage: { discovery: 30_000, scoping: 60_000, development: 210_000 },
    actualCostByStage: { discovery: 31_000, scoping: 59_000, development: 208_000 },
  },
  gateDecisions: [],
  tags: ['lubricant', 'industrial'],
  createdAt: '2022-03-01T09:00:00Z',
  updatedAt: '2024-12-01T10:00:00Z',
  archivedAt: '2024-11-15T12:00:00Z',
  completedAt: '2024-11-15T12:00:00Z',
  targetLaunchDate: '2024-10-01',
  actualLaunchDate: '2024-11-01',
  hitRateMet: true,
  postLaunchReviewComplete: true,
};

/** Project 6: Killed */
export const KILLED_PROJECT: PrismProject = {
  id: 'p6-killed',
  portfolioId: 'portfolio-main',
  name: 'Carbon Nanotube Composite Film',
  description: 'CNT film for EMI shielding — killed after Gate 2 due to cost infeasibility.',
  stage: 'scoping',
  gateNumber: 2,
  innovationType: 'transformational',
  status: 'killed',
  trl: 3,
  processVariant: 'full',
  trackType: 'technology-development',
  sponsor: 'Dr. Fen Zhang',
  lead: 'Olga Petrov',
  teamMembers: [
    { id: 'tm6', name: 'Olga Petrov', role: 'Project Leader', allocationPercent: 100 },
  ],
  stakeholders: [
    { id: 'sh6', name: 'Dr. Fen Zhang', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'new',
  marketNewness: 'new',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    ecv: 1_100_000,
    resourcesRemaining: 0,
  },
  gateDecisions: [],
  tags: ['cnt', 'emi'],
  createdAt: '2024-01-10T09:00:00Z',
  updatedAt: '2024-08-20T10:00:00Z',
  archivedAt: '2024-08-20T10:00:00Z',
  killedAt: '2024-08-20T10:00:00Z',
};

/** Project 7: On-hold — 8% budget overrun */
export const OVER_BUDGET_PROJECT: PrismProject = {
  id: 'p7-overbudget',
  portfolioId: 'portfolio-main',
  name: 'Synthetic Graphite Electrode',
  description: 'High-density synthetic graphite for EDM electrodes.',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'incremental',
  status: 'on-hold',
  trl: 5,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'Rick Morrison',
  lead: 'Dana Fox',
  teamMembers: [
    { id: 'tm7', name: 'Dana Fox', role: 'Project Leader', allocationPercent: 50 },
  ],
  stakeholders: [
    { id: 'sh7', name: 'Rick Morrison', role: 'Sponsor', influence: 'medium' },
  ],
  technologyNewness: 'familiar',
  marketNewness: 'familiar',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    ecv: 2_800_000,
    resourcesRemaining: 220_000,
    // 8% overrun: actual = planned * 1.08
    plannedCostByStage: { discovery: 50_000, scoping: 100_000, 'business-case': 200_000 },
    actualCostByStage: { discovery: 54_000, scoping: 108_000, 'business-case': 216_000 },
    budgetVarianceNote: 'Scope expansion in scoping phase drove cost increase.',
  },
  gateDecisions: [],
  tags: ['electrode', 'edm'],
  createdAt: '2024-04-01T09:00:00Z',
  updatedAt: '2025-02-01T10:00:00Z',
};

/** Project 8: Active — very-high risk (new tech + new market) */
export const VERY_HIGH_RISK_PROJECT: PrismProject = {
  id: 'p8-veryhigh',
  portfolioId: 'portfolio-main',
  name: 'Graphene Quantum Dot Emitter',
  description: 'Quantum dot emitters for next-gen display applications.',
  stage: 'business-case',
  gateNumber: 3,
  innovationType: 'radical',
  status: 'active',
  trl: 4,
  processVariant: 'full',
  trackType: 'technology-development',
  sponsor: 'Dr. Yuki Nakamura',
  lead: 'Ethan Cross',
  teamMembers: [
    { id: 'tm8', name: 'Ethan Cross', role: 'Project Leader', allocationPercent: 100 },
    { id: 'tm8b', name: 'Sasha Ivanov', role: 'Scientist', allocationPercent: 80 },
  ],
  stakeholders: [
    { id: 'sh8', name: 'Dr. Yuki Nakamura', role: 'Sponsor', influence: 'high' },
  ],
  technologyNewness: 'new',
  marketNewness: 'new',
  prismEvaluations: [],
  financials: {
    ...BASE_FINANCIALS,
    devCost: 3_000_000,
    ecv: 18_500_000,
    resourcesRemaining: 2_800_000,
  },
  gateDecisions: [],
  tags: ['quantum-dot', 'display', 'radical'],
  createdAt: '2025-01-05T09:00:00Z',
  updatedAt: '2025-03-25T10:00:00Z',
};

export const PHASE2_FIXTURE_PROJECTS: PrismProject[] = [
  EARLY_DISCOVERY,
  EARLY_SCOPING,
  ACTIVE_DEVELOPMENT,
  ACTIVE_TESTING,
  COMPLETED_HIT_PROJECT,
  KILLED_PROJECT,
  OVER_BUDGET_PROJECT,
  VERY_HIGH_RISK_PROJECT,
];
