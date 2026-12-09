/**
 * Shared canvas + project test fixtures for B-1 stage-gated canvas validation.
 *
 * Robo-Picker analog regression fixtures (CLAUDE.md mandate for canonical scenarios).
 * Used by canvas-validation tests and ProjectCanvas component tests.
 */

import type {
  PrismProject,
  ProcessVariant,
  ProjectCanvas,
  TrackType,
} from '@/modules/projects/model/prism-project';

export const EMPTY_CANVAS: ProjectCanvas = {
  productDescription: '',
  targetMarket: '',
  valueProposition: '',
  technicalApproach: '',
  competitiveLandscape: '',
};

export const PARTIAL_CANVAS_GATE2: ProjectCanvas = {
  productDescription: '',
  targetMarket: 'Industrial cleanroom operators',
  valueProposition: '40% lower contamination rate vs incumbent',
  technicalApproach: '',
  competitiveLandscape: '',
};

export const COMPLETE_CANVAS: ProjectCanvas = {
  productDescription: 'Autonomous cleanroom inspector',
  targetMarket: 'Industrial cleanroom operators',
  valueProposition: '40% lower contamination rate vs incumbent',
  technicalApproach: 'Computer vision + UV-C sterilization arm',
  competitiveLandscape: 'Two incumbents; both manual-only',
};

export const WHITESPACE_ONLY_CANVAS: ProjectCanvas = {
  productDescription: '   ',
  targetMarket: '\t\n',
  valueProposition: ' ',
  technicalApproach: '   \n  ',
  competitiveLandscape: '',
};

/**
 * Robo-Picker projection: canonical Gate 3 scenario from Cooper case study.
 * Used as a regression guard analogous to the Robo-Picker ECV fixture.
 */
export const RP_CANVAS_GATE3: ProjectCanvas = {
  productDescription: 'Robotic apple harvester (Robo-Picker)',
  targetMarket: 'Mid-size commercial orchards (50-500 acres)',
  valueProposition: '60% labor cost reduction vs manual picking',
  technicalApproach: 'Stereoscopic CV + soft-grip end-effector',
  competitiveLandscape: '',
};

interface MakeProjectOptions {
  gate?: number;
  canvasCompleteness?: 'empty' | 'partial' | 'complete' | 'whitespace' | 'rp' | 'undefined';
  processVariant?: ProcessVariant;
  trackType?: TrackType;
  name?: string;
  description?: string;
}

const CANVAS_BY_KIND: Record<Exclude<MakeProjectOptions['canvasCompleteness'], undefined | 'undefined'>, ProjectCanvas> = {
  empty: EMPTY_CANVAS,
  partial: PARTIAL_CANVAS_GATE2,
  complete: COMPLETE_CANVAS,
  whitespace: WHITESPACE_ONLY_CANVAS,
  rp: RP_CANVAS_GATE3,
};

/**
 * Parameterized PrismProject factory for canvas tests.
 * Defaults to a commercial+full Gate 3 project with COMPLETE_CANVAS.
 */
export function makeProject(options: MakeProjectOptions = {}): PrismProject {
  const {
    gate = 3,
    canvasCompleteness = 'complete',
    processVariant = 'full',
    trackType = 'commercial',
    name = 'Test Project',
    description = 'A project for canvas validation tests.',
  } = options;

  const canvas = canvasCompleteness === 'undefined' ? undefined : CANVAS_BY_KIND[canvasCompleteness];

  return {
    id: 'test-proj-1',
    portfolioId: 'test-portfolio-1',
    name,
    description,
    stage: 'business-case',
    gateNumber: gate,
    innovationType: 'incremental',
    status: 'active',
    trl: 4,
    processVariant,
    trackType,
    sponsor: 'Test Sponsor',
    lead: 'Test Lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: {
      devCost: 100,
      commercializationCost: 200,
      validationCost: 50,
      feasibilityCost: 25,
      discountRate: 0.1,
      cashFlows: [],
      probabilityDevelopmentSuccess: 0.8,
      probabilityValidationSuccess: 0.7,
      probabilityCommercialSuccess: 0.6,
      probabilityFeasibilitySuccess: 0.9,
      resourcesRemaining: 100,
      resourcesRemainingUnit: 'dollars',
      pv: 0,
      ecv: 0,
    },
    gateDecisions: [],
    tags: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...(canvas === undefined ? {} : { canvas }),
  };
}
