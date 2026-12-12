/**
 * Zod schema validation tests — 100% coverage target on all schema exports.
 *
 * Tests:
 * - Valid data passes parse/safeParse
 * - Required field omission fails parse
 * - Out-of-range values fail (especially probability 0-1 bounds)
 * - Enum values — valid in, invalid rejects
 * - GateDecisionSchema resourcesCommitted field
 * - IdeaModel status transitions
 * - PRISM_CRITERIA weight sums (criterion = 10, each sub-factor group = 10)
 *
 * @see modules/projects/model/prism-project.ts
 * @see modules/projects/model/prism-evaluation.ts
 * @see modules/portfolio/model/prism-portfolio.ts
 * @see modules/projects/model/gate-decision.ts
 * @see modules/ideas/model/idea-model.ts
 * @see modules/financials/model/ecv.ts
 * @see modules/prism/model/prism-criteria.ts
 */

import { describe, it, expect } from 'vitest';

// Schemas
import { PrismProjectSchema, PrismProjectStatusSchema, InnovationTypeSchema, ProcessVariantSchema, TrackTypeSchema, StageGateStageSchema, PrismTeamMemberSchema, PrismStakeholderSchema } from '@/modules/projects/model/prism-project';
import { ProjectFinancialsSchema } from '@/modules/financials/model/project-financials';
import {
  PrismEvaluationModelSchema,
  PrismRaterSchema,
  PrismCalculationsSchema,
  SubFactorScoreSchema,
} from '@/modules/projects/model/prism-evaluation';
import { PortfolioSchema, PortfolioSettingsSchema } from '@/modules/portfolio/model/prism-portfolio';
import { StrategicBucketSchema } from '@/modules/strategy/model';
import { PsModelConfigSchema } from '@/modules/prism/model/ps-model';
import { PsModelTypeSchema } from '@/modules/projects/model/prism-evaluation';
import { GateReviewDecisionSchema, MustMeetCriterionSchema, ShouldMeetCriterionSchema } from '@/modules/gates/model/gate-review';
import { LegacyGateDecisionSchema } from '@/modules/gates/model/legacy-gate-decision';
import {
  IdeaModelSchema,
  IdeaStatusSchema,
} from '@/modules/ideas/model/idea-model';
import {
  EcvSnapshotSchema,
  EcvFormulaVariantSchema,
  AgileEcvInputsSchema,
} from '@/modules/financials/model/ecv';
import {
  PRISM_CRITERIA,
  assertCriterionWeightSum,
  assertSubFactorWeightSums,
} from '@/modules/prism/model/prism-criteria';

// ---------------------------------------------------------------------------
// Minimal valid fixtures
// ---------------------------------------------------------------------------

const VALID_FINANCIALS = {
  devCost: 600_000,
  commercializationCost: 500_000,
  validationCost: 700_000,
  feasibilityCost: 100_000,
  discountRate: 0.05,
  cashFlows: [{ year: 1, amount: 2_000_000 }],
  probabilityFeasibilitySuccess: 0.70,
  probabilityDevelopmentSuccess: 0.625,
  probabilityValidationSuccess: 0.80,
  probabilityCommercialSuccess: 0.60,
  resourcesRemaining: 1_300_000,
  resourcesRemainingUnit: 'dollars',
  pv: 1_904_762,
  ecv: 1_112_500,
};

const VALID_CALCULATIONS = {
  mainScores: { PA: 8.5, MA: 7.2 },
  totalScore: 74.0,
  ps: 68.0,
  psModel: 'lookup',
};

const VALID_EVALUATION: object = {
  id: 'eval-1',
  projectId: 'proj-1',
  name: 'Gate 3 Review',
  mode: 'individual',
  raters: [],
  raterScores: [],
  calculations: VALID_CALCULATIONS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const VALID_PROJECT: object = {
  id: 'proj-1',
  portfolioId: 'portfolio-1',
  name: 'Robo-Picker',
  description: 'Autonomous crop picker',
  stage: 'development',
  gateNumber: 3,
  innovationType: 'transformational',
  status: 'active',
  trl: 6,
  processVariant: 'full',
  trackType: 'commercial',
  sponsor: 'VP R&D',
  lead: 'Dr. Chen',
  teamMembers: [],
  stakeholders: [],
  prismEvaluations: [VALID_EVALUATION],
  financials: VALID_FINANCIALS,
  tags: ['robotics', 'agriculture'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const VALID_STRATEGIC_BUCKET = {
  id: 'bucket-1',
  name: 'Incremental',
  targetAllocationPercent: 30,
};

const VALID_PS_MODEL = {
  type: 'lookup',
  lookup: [
    { score: 0, ps: 5 },
    { score: 50, ps: 35 },
    { score: 100, ps: 95 },
  ],
};

const VALID_PORTFOLIO_SETTINGS = {
  defaultDiscountRate: 0.05,
  npviLookbackYears: 5,
  psModel: VALID_PS_MODEL,
  strategicBuckets: [VALID_STRATEGIC_BUCKET],
  gateTemplates: {
    '3': { mustMeet: ['Business case complete'], shouldMeet: ['ECV positive'] },
  },
};

const VALID_PORTFOLIO = {
  id: 'portfolio-1',
  name: 'Cooper Demo Portfolio',
  description: 'Robo-Picker demonstration portfolio',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  strategicBuckets: [VALID_STRATEGIC_BUCKET],
  settings: VALID_PORTFOLIO_SETTINGS,
};

// ---------------------------------------------------------------------------
// ProjectFinancialsSchema
// ---------------------------------------------------------------------------

describe('ProjectFinancialsSchema', () => {
  it('accepts valid financials', () => {
    expect(ProjectFinancialsSchema.safeParse(VALID_FINANCIALS).success).toBe(true);
  });

  it('rejects devCost < 0', () => {
    expect(ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, devCost: -1 }).success).toBe(false);
  });

  it('rejects discountRate > 1', () => {
    expect(ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, discountRate: 1.5 }).success).toBe(false);
  });

  it('rejects discountRate < 0', () => {
    expect(ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, discountRate: -0.1 }).success).toBe(false);
  });

  it('rejects probabilityCommercialSuccess > 1', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, probabilityCommercialSuccess: 1.01 }).success,
    ).toBe(false);
  });

  it('rejects probabilityCommercialSuccess < 0', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, probabilityCommercialSuccess: -0.01 }).success,
    ).toBe(false);
  });

  it('rejects probabilityDevelopmentSuccess out of [0,1]', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, probabilityDevelopmentSuccess: 2 }).success,
    ).toBe(false);
  });

  it('rejects probabilityValidationSuccess out of [0,1]', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, probabilityValidationSuccess: -0.01 }).success,
    ).toBe(false);
  });

  it('rejects probabilityFeasibilitySuccess out of [0,1]', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, probabilityFeasibilitySuccess: 1.1 }).success,
    ).toBe(false);
  });

  it('rejects resourcesRemaining < 0', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, resourcesRemaining: -1 }).success,
    ).toBe(false);
  });

  it('rejects invalid resourcesRemainingUnit', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, resourcesRemainingUnit: 'euros' }).success,
    ).toBe(false);
  });

  it('accepts optional plannedIterations when present', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, plannedIterations: 8 }).success,
    ).toBe(true);
  });

  it('rejects plannedIterations < 1', () => {
    expect(
      ProjectFinancialsSchema.safeParse({ ...VALID_FINANCIALS, plannedIterations: 0 }).success,
    ).toBe(false);
  });

  it('accepts optional derived fields (pv, ecv, ecvTwoFactor, productivityIndex)', () => {
    const result = ProjectFinancialsSchema.safeParse({
      ...VALID_FINANCIALS,
      ecvTwoFactor: 900_000,
      productivityIndex: 2.5,
    });
    expect(result.success).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// PrismProjectSchema
// ---------------------------------------------------------------------------

describe('PrismProjectSchema', () => {
  it('accepts a complete valid project', () => {
    expect(PrismProjectSchema.safeParse(VALID_PROJECT).success).toBe(true);
  });

  it('rejects an optional field present as undefined', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, nextGateDate: undefined }).success).toBe(false);
  });

  it('rejects gateNumber < 1', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, gateNumber: 0 }).success).toBe(false);
  });

  it('rejects gateNumber > 5', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, gateNumber: 6 }).success).toBe(false);
  });

  it('rejects non-integer gateNumber', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, gateNumber: 2.5 }).success).toBe(false);
  });

  it('rejects trl < 1', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, trl: 0 }).success).toBe(false);
  });

  it('rejects trl > 9', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, trl: 10 }).success).toBe(false);
  });

  it('rejects invalid status', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, status: 'archived' }).success).toBe(false);
  });

  it('rejects invalid innovationType', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, innovationType: 'disruptive' }).success).toBe(false);
  });

  it('rejects invalid processVariant', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, processVariant: 'stage-5' }).success).toBe(false);
  });

  it('rejects invalid trackType', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, trackType: 'research' }).success).toBe(false);
  });

  it('rejects invalid stage', () => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, stage: 'idea-screening' }).success).toBe(false);
  });

  it('accepts optional vocEvidenceNotes', () => {
    expect(
      PrismProjectSchema.safeParse({ ...VALID_PROJECT, vocEvidenceNotes: '10 customer interviews' }).success,
    ).toBe(true);
  });

  const COMMERCIAL_FIELDS = {
    customerQualifications: [
      {
        id: 'cq-1',
        customer: 'Tier 1 film converter',
        stage: 'lab-trial',
        trials: [
          { id: 'lt-1', date: '2026-03-02', grade: 'Grade A', result: 'pass', note: 'Met haze spec' },
          { id: 'lt-2', date: '2026-04-15', grade: 'Grade B', result: 'pending' },
        ],
      },
    ],
    mrl: 4,
    scaleUpStage: 'pilot',
    endMarkets: ['packaging', 'healthcare'],
    sustainability: ['recycled-content', 'design-for-recycling'],
    okrIds: ['okr-1'],
  };

  it('keeps the optional commercialization fields', () => {
    const result = PrismProjectSchema.safeParse({ ...VALID_PROJECT, ...COMMERCIAL_FIELDS });
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject(COMMERCIAL_FIELDS);
  });

  it.each([0, 11, 4.5])('rejects mrl %s', (mrl) => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, mrl }).success).toBe(false);
  });

  it.each([
    ['scaleUpStage', 'warehouse'],
    ['endMarkets', ['aerospace']],
    ['sustainability', ['carbon-neutral']],
    ['customerQualifications', [{ ...COMMERCIAL_FIELDS.customerQualifications[0], stage: 'pilot-order' }]],
  ])('rejects an unknown %s value', (field, value) => {
    expect(PrismProjectSchema.safeParse({ ...VALID_PROJECT, [field]: value }).success).toBe(false);
  });

  it.each(['2026-3-2', '2026-02-30', 'next week'])('rejects lab-trial date %s', (date) => {
    const qualification = {
      ...COMMERCIAL_FIELDS.customerQualifications[0],
      trials: [{ id: 'lt-1', date, grade: 'Grade A', result: 'pass' }],
    };
    expect(
      PrismProjectSchema.safeParse({ ...VALID_PROJECT, customerQualifications: [qualification] }).success,
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Enum schemas
// ---------------------------------------------------------------------------

describe('PrismProjectStatusSchema', () => {
  it.each(['active', 'on-hold', 'killed', 'completed', 'red-flag'])('accepts %s', (status) => {
    expect(PrismProjectStatusSchema.safeParse(status).success).toBe(true);
  });

  it('rejects unknown status', () => {
    expect(PrismProjectStatusSchema.safeParse('paused').success).toBe(false);
  });
});

describe('InnovationTypeSchema', () => {
  it.each(['incremental', 'adjacent', 'transformational', 'radical'])('accepts %s', (t) => {
    expect(InnovationTypeSchema.safeParse(t).success).toBe(true);
  });

  it('rejects unknown type', () => {
    expect(InnovationTypeSchema.safeParse('disruptive').success).toBe(false);
  });
});

describe('ProcessVariantSchema', () => {
  it.each(['full', 'lite', 'xpress', 'td', 'rapid'])('accepts %s', (v) => {
    expect(ProcessVariantSchema.safeParse(v).success).toBe(true);
  });

  it('rejects unknown variant', () => {
    expect(ProcessVariantSchema.safeParse('agile').success).toBe(false);
  });
});

describe('TrackTypeSchema', () => {
  it.each(['commercial', 'technology-development', 'ai-adoption'])('accepts %s', (t) => {
    expect(TrackTypeSchema.safeParse(t).success).toBe(true);
  });

  it('rejects unknown track', () => {
    expect(TrackTypeSchema.safeParse('research-only').success).toBe(false);
  });
});

describe('StageGateStageSchema', () => {
  it.each(['discovery', 'scoping', 'business-case', 'development', 'testing', 'launch', 'post-launch'])(
    'accepts %s',
    (s) => {
      expect(StageGateStageSchema.safeParse(s).success).toBe(true);
    },
  );

  it('rejects unknown stage', () => {
    expect(StageGateStageSchema.safeParse('ideation').success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Team / Stakeholder schemas
// ---------------------------------------------------------------------------

describe('PrismTeamMemberSchema', () => {
  const valid = { id: 'tm-1', name: 'Alice', role: 'PM', allocationPercent: 80 };

  it('accepts valid member', () => {
    expect(PrismTeamMemberSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects allocationPercent > 100', () => {
    expect(PrismTeamMemberSchema.safeParse({ ...valid, allocationPercent: 101 }).success).toBe(false);
  });

  it('rejects allocationPercent < 0', () => {
    expect(PrismTeamMemberSchema.safeParse({ ...valid, allocationPercent: -1 }).success).toBe(false);
  });
});

describe('PrismStakeholderSchema', () => {
  const valid = { id: 'sh-1', name: 'Bob', role: 'Sponsor', influence: 'high' };

  it('accepts valid stakeholder', () => {
    expect(PrismStakeholderSchema.safeParse(valid).success).toBe(true);
  });

  it.each(['high', 'medium', 'low'])('accepts influence=%s', (inf) => {
    expect(PrismStakeholderSchema.safeParse({ ...valid, influence: inf }).success).toBe(true);
  });

  it('rejects unknown influence', () => {
    expect(PrismStakeholderSchema.safeParse({ ...valid, influence: 'critical' }).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// PrismEvaluationModelSchema
// ---------------------------------------------------------------------------

describe('PrismEvaluationModelSchema', () => {
  it('accepts a valid evaluation', () => {
    expect(PrismEvaluationModelSchema.safeParse(VALID_EVALUATION).success).toBe(true);
  });

  it('rejects invalid mode', () => {
    expect(PrismEvaluationModelSchema.safeParse({ ...VALID_EVALUATION, mode: 'panel' }).success).toBe(false);
  });

  it('accepts mode group', () => {
    expect(PrismEvaluationModelSchema.safeParse({ ...VALID_EVALUATION, mode: 'group' }).success).toBe(true);
  });
});

describe('PrismRaterSchema', () => {
  const valid = { id: 'r-1', name: 'Alice', type: 'human' };

  it('accepts human rater', () => {
    expect(PrismRaterSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts ai-generated rater', () => {
    expect(PrismRaterSchema.safeParse({ ...valid, type: 'ai-generated' }).success).toBe(true);
  });

  it('accepts optional scoredAt', () => {
    expect(
      PrismRaterSchema.safeParse({ ...valid, scoredAt: '2026-01-01T00:00:00.000Z' }).success,
    ).toBe(true);
  });

  it('rejects unknown rater type', () => {
    expect(PrismRaterSchema.safeParse({ ...valid, type: 'llm' }).success).toBe(false);
  });

  it("keeps an AI run's model, trimmed, and rejects a blank one (P-03)", () => {
    const ai = { ...valid, type: 'ai-generated' };
    expect(PrismRaterSchema.parse({ ...ai, model: '  Claude ' }).model).toBe('Claude');
    expect(PrismRaterSchema.safeParse({ ...ai, model: '   ' }).success).toBe(false);
    expect(PrismRaterSchema.parse(ai)).not.toHaveProperty('model');
  });
});

describe('SubFactorScoreSchema', () => {
  it('accepts score 0', () => {
    expect(SubFactorScoreSchema.safeParse({ subFactorId: 'PA1', score: 0 }).success).toBe(true);
  });

  it('accepts score 10', () => {
    expect(SubFactorScoreSchema.safeParse({ subFactorId: 'PA1', score: 10 }).success).toBe(true);
  });

  it('rejects score > 10', () => {
    expect(SubFactorScoreSchema.safeParse({ subFactorId: 'PA1', score: 11 }).success).toBe(false);
  });

  it('rejects score < 0', () => {
    expect(SubFactorScoreSchema.safeParse({ subFactorId: 'PA1', score: -1 }).success).toBe(false);
  });
});

describe('PrismCalculationsSchema', () => {
  it('accepts valid calculations', () => {
    expect(PrismCalculationsSchema.safeParse(VALID_CALCULATIONS).success).toBe(true);
  });

  it('rejects totalScore > 100', () => {
    expect(PrismCalculationsSchema.safeParse({ ...VALID_CALCULATIONS, totalScore: 101 }).success).toBe(false);
  });

  it('rejects totalScore < 0', () => {
    expect(PrismCalculationsSchema.safeParse({ ...VALID_CALCULATIONS, totalScore: -1 }).success).toBe(false);
  });

  it('rejects ps > 100', () => {
    expect(PrismCalculationsSchema.safeParse({ ...VALID_CALCULATIONS, ps: 101 }).success).toBe(false);
  });

  it('rejects ps < 0', () => {
    expect(PrismCalculationsSchema.safeParse({ ...VALID_CALCULATIONS, ps: -1 }).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// LegacyGateDecisionSchema — the pre-G-01 decision the data boundary still reads
// ---------------------------------------------------------------------------

describe('LegacyGateDecisionSchema', () => {
  const validGate = {
    id: 'gate-1',
    projectId: 'proj-1',
    gate: 3,
    date: '2026-03-01',
    decision: 'go',
    mustMeetCriteria: [{ criterion: 'Business case complete', met: true }],
    shouldMeetCriteria: [{ criterion: 'ECV positive', score: 8 }],
    resourcesCommitted: true,
    committedFTEs: 2.5,
    committedBudget: 500_000,
    notes: 'Approved by board',
  };

  it('accepts a valid gate decision', () => {
    expect(LegacyGateDecisionSchema.safeParse(validGate).success).toBe(true);
  });

  it('accepts resourcesCommitted: false (hollow Go — schema allows it, UI warns)', () => {
    expect(
      LegacyGateDecisionSchema.safeParse({ ...validGate, resourcesCommitted: false }).success,
    ).toBe(true);
  });

  it('rejects gate < 1', () => {
    expect(LegacyGateDecisionSchema.safeParse({ ...validGate, gate: 0 }).success).toBe(false);
  });

  it('rejects gate > 5', () => {
    expect(LegacyGateDecisionSchema.safeParse({ ...validGate, gate: 6 }).success).toBe(false);
  });

  it('rejects non-integer gate', () => {
    expect(LegacyGateDecisionSchema.safeParse({ ...validGate, gate: 2.5 }).success).toBe(false);
  });

  it.each(['go', 'kill', 'hold', 'recycle'])('accepts decision %s', (d) => {
    expect(LegacyGateDecisionSchema.safeParse({ ...validGate, decision: d }).success).toBe(true);
  });

  it('rejects invalid decision', () => {
    expect(LegacyGateDecisionSchema.safeParse({ ...validGate, decision: 'pass' }).success).toBe(false);
  });
});

describe('GateReviewDecisionSchema', () => {
  it.each(['go', 'kill', 'hold', 'recycle'])('accepts %s', (d) => {
    expect(GateReviewDecisionSchema.safeParse(d).success).toBe(true);
  });
});

describe('MustMeetCriterionSchema', () => {
  it('accepts met: true', () => {
    expect(MustMeetCriterionSchema.safeParse({ criterion: 'Market research done', met: true }).success).toBe(true);
  });

  it('accepts met: false', () => {
    expect(MustMeetCriterionSchema.safeParse({ criterion: 'IP FTO confirmed', met: false }).success).toBe(true);
  });
});

describe('ShouldMeetCriterionSchema', () => {
  it('accepts score 0-10', () => {
    expect(ShouldMeetCriterionSchema.safeParse({ criterion: 'Business case', score: 7 }).success).toBe(true);
  });

  it('rejects score > 10', () => {
    expect(ShouldMeetCriterionSchema.safeParse({ criterion: 'X', score: 11 }).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// IdeaModelSchema — status transitions
// ---------------------------------------------------------------------------

describe('IdeaModelSchema', () => {
  const validIdea = {
    id: 'idea-1',
    title: 'New product idea',
    description: 'A great idea',
    submittedBy: 'John',
    submittedAt: '2026-01-01T00:00:00.000Z',
    status: 'submitted',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('accepts a minimal valid idea', () => {
    expect(IdeaModelSchema.safeParse(validIdea).success).toBe(true);
  });

  it.each(['submitted', 'under-review', 'promoted', 'declined'])('accepts status %s', (s) => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, status: s }).success).toBe(true);
  });

  it('rejects invalid status', () => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, status: 'approved' }).success).toBe(false);
  });

  it('rejects title longer than 200 chars', () => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, title: 'X'.repeat(201) }).success).toBe(false);
  });

  it('rejects empty title', () => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, title: '' }).success).toBe(false);
  });

  it('rejects score > 10', () => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, score: 11 }).success).toBe(false);
  });

  it('rejects score < 0', () => {
    expect(IdeaModelSchema.safeParse({ ...validIdea, score: -1 }).success).toBe(false);
  });

  it('accepts optional promotedToProjectId for promoted ideas', () => {
    expect(
      IdeaModelSchema.safeParse({ ...validIdea, status: 'promoted', promotedToProjectId: 'proj-1' }).success,
    ).toBe(true);
  });

  it('accepts optional declineReason for declined ideas', () => {
    expect(
      IdeaModelSchema.safeParse({ ...validIdea, status: 'declined', declineReason: 'Out of scope' }).success,
    ).toBe(true);
  });
});

describe('IdeaStatusSchema', () => {
  it.each(['submitted', 'under-review', 'promoted', 'declined'])('accepts %s', (s) => {
    expect(IdeaStatusSchema.safeParse(s).success).toBe(true);
  });

  it('rejects unknown status', () => {
    expect(IdeaStatusSchema.safeParse('archived').success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// ECV schemas
// ---------------------------------------------------------------------------

describe('EcvFormulaVariantSchema', () => {
  it.each(['gate-specific', 'standard', 'two-factor', 'agile'])('accepts %s', (v) => {
    expect(EcvFormulaVariantSchema.safeParse(v).success).toBe(true);
  });

  it('rejects unknown variant', () => {
    expect(EcvFormulaVariantSchema.safeParse('simplified').success).toBe(false);
  });
});

describe('EcvSnapshotSchema', () => {
  const validSnapshot = {
    gateNumber: 3,
    capturedAt: '2026-03-01T00:00:00.000Z',
    ecv: 1_112_500,
    formulaVariant: 'gate-specific',
    inputs: {
      payoff: 8_000_000,
      probabilityCommercialSuccess: 0.60,
      probabilityValidationSuccess: 0.80,
      probabilityDevelopmentSuccess: 0.625,
      probabilityFeasibilitySuccess: 0.70,
      commercializationCost: 500_000,
      validationCost: 700_000,
      devCost: 600_000,
      feasibilityCost: 100_000,
    },
  };

  it('accepts a valid snapshot', () => {
    expect(EcvSnapshotSchema.safeParse(validSnapshot).success).toBe(true);
  });

  it('accepts ecv: null (Gate 1 — too early)', () => {
    expect(EcvSnapshotSchema.safeParse({ ...validSnapshot, gateNumber: 1, ecv: null }).success).toBe(true);
  });

  it('rejects gateNumber < 1', () => {
    expect(EcvSnapshotSchema.safeParse({ ...validSnapshot, gateNumber: 0 }).success).toBe(false);
  });

  it('rejects gateNumber > 5', () => {
    expect(EcvSnapshotSchema.safeParse({ ...validSnapshot, gateNumber: 6 }).success).toBe(false);
  });

  it('rejects inputs.probabilityCommercialSuccess > 1', () => {
    expect(
      EcvSnapshotSchema.safeParse({
        ...validSnapshot,
        inputs: { ...validSnapshot.inputs, probabilityCommercialSuccess: 1.5 },
      }).success,
    ).toBe(false);
  });
});

describe('AgileEcvInputsSchema', () => {
  const valid = { plannedIterations: 8, reward: 5_000_000, probability: 0.7, cost: 2_000_000 };

  it('accepts valid agile ECV inputs', () => {
    expect(AgileEcvInputsSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects plannedIterations < 1', () => {
    expect(AgileEcvInputsSchema.safeParse({ ...valid, plannedIterations: 0 }).success).toBe(false);
  });

  it('rejects probability > 1', () => {
    expect(AgileEcvInputsSchema.safeParse({ ...valid, probability: 1.1 }).success).toBe(false);
  });

  it('rejects probability < 0', () => {
    expect(AgileEcvInputsSchema.safeParse({ ...valid, probability: -0.1 }).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Portfolio schemas
// ---------------------------------------------------------------------------

describe('StrategicBucketSchema', () => {
  it('accepts valid bucket', () => {
    expect(StrategicBucketSchema.safeParse(VALID_STRATEGIC_BUCKET).success).toBe(true);
  });

  it('rejects targetAllocationPercent > 100', () => {
    expect(
      StrategicBucketSchema.safeParse({ ...VALID_STRATEGIC_BUCKET, targetAllocationPercent: 101 }).success,
    ).toBe(false);
  });

  it('rejects targetAllocationPercent < 0', () => {
    expect(
      StrategicBucketSchema.safeParse({ ...VALID_STRATEGIC_BUCKET, targetAllocationPercent: -1 }).success,
    ).toBe(false);
  });
});

describe('PsModelTypeSchema', () => {
  it.each(['linear', 'logistic', 'lookup'])('accepts %s', (t) => {
    expect(PsModelTypeSchema.safeParse(t).success).toBe(true);
  });

  it('rejects unknown type', () => {
    expect(PsModelTypeSchema.safeParse('table').success).toBe(false);
  });
});

describe('PsModelConfigSchema', () => {
  it('accepts lookup model', () => {
    expect(PsModelConfigSchema.safeParse(VALID_PS_MODEL).success).toBe(true);
  });

  it('accepts linear model', () => {
    const linear = { type: 'linear', linear: { slope: 1.2255, intercept: -22.56 } };
    expect(PsModelConfigSchema.safeParse(linear).success).toBe(true);
  });

  it('accepts logistic model', () => {
    const logistic = { type: 'logistic', logistic: { k: 0.2, midpoint: 60 } };
    expect(PsModelConfigSchema.safeParse(logistic).success).toBe(true);
  });

  it('rejects invalid type', () => {
    expect(PsModelConfigSchema.safeParse({ type: 'neural' }).success).toBe(false);
  });
});

describe('PortfolioSettingsSchema', () => {
  it('accepts valid portfolio settings', () => {
    expect(PortfolioSettingsSchema.safeParse(VALID_PORTFOLIO_SETTINGS).success).toBe(true);
  });

  it('rejects defaultDiscountRate > 1', () => {
    expect(
      PortfolioSettingsSchema.safeParse({ ...VALID_PORTFOLIO_SETTINGS, defaultDiscountRate: 1.5 }).success,
    ).toBe(false);
  });

  it('rejects defaultDiscountRate < 0', () => {
    expect(
      PortfolioSettingsSchema.safeParse({ ...VALID_PORTFOLIO_SETTINGS, defaultDiscountRate: -0.1 }).success,
    ).toBe(false);
  });

  it('rejects npviLookbackYears < 1', () => {
    expect(
      PortfolioSettingsSchema.safeParse({ ...VALID_PORTFOLIO_SETTINGS, npviLookbackYears: 0 }).success,
    ).toBe(false);
  });

  it('rejects npviLookbackYears > 20', () => {
    expect(
      PortfolioSettingsSchema.safeParse({ ...VALID_PORTFOLIO_SETTINGS, npviLookbackYears: 21 }).success,
    ).toBe(false);
  });

  it('keeps optional OKRs', () => {
    const okrs = [
      { id: 'okr-1', objective: 'Grow circular revenue', keyResults: ['30% of new-product sales from recycled-content grades'] },
    ];
    const result = PortfolioSettingsSchema.safeParse({ ...VALID_PORTFOLIO_SETTINGS, okrs });
    expect(result.success).toBe(true);
    expect(result.data?.okrs).toEqual(okrs);
  });

  it('rejects an OKR without an objective', () => {
    expect(
      PortfolioSettingsSchema.safeParse({
        ...VALID_PORTFOLIO_SETTINGS,
        okrs: [{ id: 'okr-1', keyResults: [] }],
      }).success,
    ).toBe(false);
  });
});

describe('PortfolioSchema', () => {
  it('accepts valid portfolio', () => {
    expect(PortfolioSchema.safeParse(VALID_PORTFOLIO).success).toBe(true);
  });

  it('rejects missing id', () => {
    const { id: _id, ...rest } = VALID_PORTFOLIO;
    expect(PortfolioSchema.safeParse(rest).success).toBe(false);
  });

  it('rejects missing name', () => {
    const { name: _n, ...rest } = VALID_PORTFOLIO;
    expect(PortfolioSchema.safeParse(rest).success).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// PRISM_CRITERIA weight validation
// ---------------------------------------------------------------------------

describe('PRISM_CRITERIA — weight sum assertions', () => {
  it('criterion weights sum to 10.0', () => {
    // PA(2.8) + MA(1.8) + LMS(1.4) + LTS(1.4) + CNL(1.4) + TF(0.8) + EF(0.4) = 10.0
    expect(assertCriterionWeightSum(PRISM_CRITERIA)).toBe(true);
  });

  it('sub-factor weights sum to 10.0 for each criterion', () => {
    expect(assertSubFactorWeightSums(PRISM_CRITERIA)).toBe(true);
  });

  it('has exactly 7 criteria', () => {
    expect(PRISM_CRITERIA).toHaveLength(7);
  });

  it('has exactly 20 sub-factors total', () => {
    const total = PRISM_CRITERIA.reduce((acc, c) => acc + c.subFactors.length, 0);
    expect(total).toBe(20);
  });

  it('PA criterion has weight 2.8', () => {
    const pa = PRISM_CRITERIA.find((c) => c.id === 'PA');
    expect(pa?.weight).toBe(2.8);
  });

  it('EF criterion has weight 0.4 and 2 sub-factors', () => {
    const ef = PRISM_CRITERIA.find((c) => c.id === 'EF');
    expect(ef?.weight).toBe(0.4);
    expect(ef?.subFactors).toHaveLength(2);
  });

  it('criterion weight sum arithmetic: 2.8+1.8+1.4+1.4+1.4+0.8+0.4 = 10.0', () => {
    const sum = PRISM_CRITERIA.reduce((acc, c) => acc + c.weight, 0);
    expect(sum).toBeCloseTo(10.0, 5);
  });

  it.each(PRISM_CRITERIA.map((c) => [c.id, c] as [string, typeof PRISM_CRITERIA[0]]))(
    'sub-factors of criterion %s sum to 10.0',
    (_id, criterion) => {
      const sum = criterion.subFactors.reduce((acc, sf) => acc + sf.weight, 0);
      expect(sum).toBeCloseTo(10.0, 5);
    },
  );
});
