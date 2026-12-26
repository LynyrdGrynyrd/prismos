/**
 * Unit tests for modules/prism/model/prompt-generator.ts
 *
 * Coverage targets:
 * - Each prompt contains the project name
 * - PRISM prompt contains all 7 criteria names and IDs
 * - Ps disclaimer appears in PRISM prompt
 * - Existing evaluation scores appear in PRISM prompt when passed
 *
 * @see docs/research/05-ai-in-npd.md — AI-PRISM prompt engineering guidance.
 */

import { describe, it, expect } from 'vitest';
import {
  generatePrismPrompt,
  PS_DISCLAIMER,
} from '../prompt-generator';
import { PRISM_GATE_CUTOFF } from '../prism-criteria';
import { AiRunOutputSchema } from '@/modules/projects/model';
import { PRISM_CRITERIA } from '../prism-criteria';
import type { PrismProject } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------

function makeProject(overrides: Partial<PrismProject> = {}): PrismProject {
  return {
    id: 'proj-1',
    portfolioId: 'portfolio-1',
    name: 'Robo-Picker',
    description: 'Autonomous picking robot for warehouse fulfillment',
    stage: 'development',
    gateNumber: 3,
    innovationType: 'adjacent',
    status: 'active',
    trl: 4,
    processVariant: 'full',
    trackType: 'commercial',
    sponsor: 'Jane Sponsor',
    lead: 'John Lead',
    teamMembers: [],
    stakeholders: [],
    prismEvaluations: [],
    financials: {
      devCost: 600000,
      commercializationCost: 500000,
      validationCost: 700000,
      feasibilityCost: 100000,
      discountRate: 0.05,
      cashFlows: [{ year: 1, amount: 8000000 }],
      probabilityFeasibilitySuccess: 0.8,
      probabilityDevelopmentSuccess: 0.625,
      probabilityValidationSuccess: 0.8,
      probabilityCommercialSuccess: 0.6,
      resourcesRemaining: 1000000,
      resourcesRemainingUnit: 'dollars',
      pv: 8000000,
      ecv: 1112500,
      productivityIndex: 1.1125,
    },
    tags: ['hardware', 'robotics'],
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-15T00:00:00.000Z',
    ...overrides,
  };
}

function makeEvaluation(overrides: Partial<PrismEvaluationModel> = {}): PrismEvaluationModel {
  return {
    id: 'eval-1',
    projectId: 'proj-1',
    name: 'Gate 3 Review',
    mode: 'individual',
    raters: [{ id: 'rater-1', name: 'Analyst', type: 'human' }],
    raterScores: [],
    calculations: {
      mainScores: {
        PA: 7.5,
        MA: 6.8,
        LMS: 5.2,
        LTS: 7.0,
        CNL: 8.1,
        TF: 6.5,
        EF: 6.0,
      },
      scoredCriteria: 7,
      totalScore: 72.4,
      ps: 66.0,
      psModel: 'lookup',
    },
    createdAt: '2025-01-10T00:00:00.000Z',
    updatedAt: '2025-01-15T00:00:00.000Z',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// generatePrismPrompt
// ---------------------------------------------------------------------------

describe('generatePrismPrompt', () => {
  it('lets the AI recommend a Conditional Go', () => {
    expect(generatePrismPrompt(makeProject())).toContain('[Go / Conditional Go / Kill / Hold / Recycle]');
  });

  it('contains the project name', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain('Robo-Picker');
  });

  it('says a TRL nobody set is not set, rather than claim one', () => {
    const { trl: _trl, ...unclaimed } = makeProject();
    expect(generatePrismPrompt(unclaimed)).toContain('TRL: not set\n');
    expect(generatePrismPrompt(makeProject({ trl: 6 }))).toContain('TRL: 6 / 9\n');
  });

  it('contains all 7 PRISM criteria names', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    for (const criterion of PRISM_CRITERIA) {
      expect(prompt).toContain(criterion.name);
    }
  });

  it('contains all 7 PRISM criteria IDs', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    for (const criterion of PRISM_CRITERIA) {
      expect(prompt).toContain(criterion.id);
    }
  });

  it('includes the Ps disclaimer', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain(PS_DISCLAIMER);
  });

  it('includes project description and stage', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain(project.description);
    expect(prompt).toContain(project.stage);
  });

  it("includes the project's costs", () => {
    const prompt = generatePrismPrompt(makeProject());
    expect(prompt).toContain('Commercialization Cost (C)');
  });

  it("takes no evaluation, so the team's scores never reach the AI", () => {
    const project = makeProject();
    // @ts-expect-error the scoring prompt takes the project alone
    const prompt = generatePrismPrompt(project, makeEvaluation());
    expect(prompt).not.toContain('EXISTING EVALUATION FOR COMPARISON');
    expect(prompt).not.toContain('72.4');
  });

  it('includes instruction to conduct independent research', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt.toLowerCase()).toContain('independent research');
  });

  it('includes Cooper methodology reference', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain('Cooper');
  });

  it('requests Go/Kill/Hold/Recycle recommendation', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain('Go');
    expect(prompt).toContain('Kill');
    expect(prompt).toContain('Hold');
    expect(prompt).toContain('Recycle');
  });

  it('includes output format instructions', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain('REQUIRED OUTPUT FORMAT');
  });

  it('includes all sub-factor IDs from PRISM_CRITERIA', () => {
    const project = makeProject();
    const prompt = generatePrismPrompt(project);
    for (const criterion of PRISM_CRITERIA) {
      for (const sf of criterion.subFactors) {
        expect(prompt).toContain(sf.id);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// PS_DISCLAIMER export
// ---------------------------------------------------------------------------

describe('PS_DISCLAIMER', () => {
  it('is a non-empty string', () => {
    expect(typeof PS_DISCLAIMER).toBe('string');
    expect(PS_DISCLAIMER.length).toBeGreaterThan(0);
  });

  it('references Cooper, 2025', () => {
    expect(PS_DISCLAIMER).toContain('Cooper published (2025)');
  });

  it('mentions that exact algorithm was not disclosed', () => {
    expect(PS_DISCLAIMER.toLowerCase()).toContain('not disclosed');
  });
});

describe('the AI scores on its own against one cut-off', () => {
  const scored = makeProject({
    prismEvaluations: [makeEvaluation()],
    financials: { ...makeProject().financials, probabilityTechnicalSuccess: 0.8 },
  });
  const prompt = generatePrismPrompt(scored);

  it("sends none of the team's judgments: no PRISM total, Ps, Pc, Pt, or the ECV and PI built from them", () => {
    for (const line of ['PRISM Total Score', 'Ps (overall success probability)', 'Pc (', 'Pt (', 'Current PRISM Score', 'ECV:', 'Productivity Index']) {
      expect(prompt).not.toContain(line);
    }
    expect(prompt).toContain('Development Cost (D)');
  });

  it('says which amounts nobody has entered, which are not $0, and counts person-days as days', () => {
    const { financials } = makeProject();
    const blank = generatePrismPrompt(
      makeProject({
        financials: {
          ...financials, cashFlows: [], pv: 0, devCost: 0, commercializationCost: 0, zeroCosts: ['commercializationCost'],
          resourcesRemaining: 120, resourcesRemainingUnit: 'person-days',
        },
      }),
    );
    expect(blank).toContain('Present Value (S): not entered');
    expect(blank).toContain('Development Cost (D): not entered');
    expect(blank).toContain('Commercialization Cost (C): $0');
    expect(blank).toContain('Resources Remaining: 120 person-days');

    const noDays = makeProject({ financials: { ...financials, resourcesRemaining: 0, resourcesRemainingUnit: 'person-days' } });
    expect(generatePrismPrompt(noDays)).toContain('Resources Remaining: not entered');
    const noTesting = makeProject({ financials: { ...financials, validationCost: 0, resourcesRemaining: 600_000 } });
    expect(generatePrismPrompt(noTesting)).toContain('Resources Remaining: $600K (Testing cost not entered)');
  });

  it('asks for neither a total nor Ps: Pippin computes them from the sub-factor scores', () => {
    expect(prompt).not.toContain('**Total PRISM Score:**');
    expect(prompt).not.toContain('**Ps (Overall Success Probability):**');
  });

  it("states Cooper's 65-point cut-off once, with no score bands", () => {
    expect(PRISM_GATE_CUTOFF).toBe(65);
    expect(prompt).toContain('65 out of 100');
    for (const band of ['75–100', '60–74', '45–59', '<45']) expect(prompt).not.toContain(band);
  });
});

describe('the prompt asks for the AI-PRISM output', () => {
  const prompt = generatePrismPrompt(makeProject());

  it('names every section the paste keeps, and the SDs as the model\'s own uncertainty', () => {
    for (const section of AiRunOutputSchema.keyof().options) expect(prompt).toContain(`"${section}":`);
    expect(prompt).toContain('your own uncertainty: one standard deviation');
    // The paste keeps at most 50,000 characters, so the stated budget leaves room.
    expect(prompt).toContain('the whole JSON at most 40,000');
  });

  it('asks for no total or Ps in the JSON', () => {
    for (const key of ['"ps"', '"totalScore"', '"probability"', '"tps"']) expect(prompt).not.toContain(key);
  });
});
