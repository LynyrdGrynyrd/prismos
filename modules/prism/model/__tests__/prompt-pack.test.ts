import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { STAGE1_STEPS, Stage1FindingSchema, type PrismProject, type Stage1Research } from '@/modules/projects/model';
import { generatePrismPrompt } from '../prompt-generator';
import { generateStage1Prompt } from '../prompt-pack';

const EVALUATION_BASE = {
  name: 'Gate 3 Review',
  mode: 'individual' as const,
  raters: [],
  raterScores: [],
  calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' as const },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function withResearch(stage1: Stage1Research): PrismProject {
  const project = makeProject({ id: 'p1' });
  return { ...project, prismEvaluations: [{ ...EVALUATION_BASE, id: 'e1', projectId: project.id, stage1 }] };
}

const [MARKET, CUSTOMER_VOICE] = STAGE1_STEPS;
const reviewedMarket = { pasted: 'AI said: $2B market', reviewed: 'Served market about $300M, growing 6% a year', reviewedAt: '2026-12-02T10:00:00.000Z' };

describe('Stage 1 prompts (P-06)', () => {
  it.each(STAGE1_STEPS)("quotes Table 1's task $task, $taskName, asks for sources and stops after it", (step) => {
    const prompt = generateStage1Prompt(makeProject(), step);
    expect(prompt).toContain(`${step.taskName} (Cooper & Brem 2026, Table 1, task ${step.task})`);
    expect(prompt).toContain(`"${step.description}"`);
    expect(prompt).toMatch(/cite a source/i);
    expect(prompt.trimEnd().endsWith('Stop after this task.')).toBe(true);
  });

  it("carries the earlier steps' reviewed findings, never their pasted answers or unticked edits", () => {
    const prompt = generateStage1Prompt(
      withResearch({ market: reviewedMarket, technical: { pasted: '', reviewed: 'Draft', reviewedAt: null } }),
      CUSTOMER_VOICE,
    );
    expect(prompt).toContain('Served market about $300M, growing 6% a year');
    expect(prompt).not.toContain('AI said: $2B market');
    expect(prompt).not.toContain('Draft');
  });

  it("leaves a step's own and later findings out of its prompt", () => {
    expect(generateStage1Prompt(withResearch({ market: reviewedMarket }), MARKET)).not.toContain('Served market');
  });

  it('marks customer voice findings simulated until real customers confirm them', () => {
    const prompt = generateStage1Prompt(makeProject(), CUSTOMER_VOICE);
    expect(prompt).toContain('These findings are simulated. They must be verified by humans with real customers before the team relies on them.');
    expect(generateStage1Prompt(makeProject(), MARKET)).not.toContain('simulated');
  });

  it('caps each pasted answer and each reviewed text at 20,000 characters', () => {
    expect(Stage1FindingSchema.safeParse({ pasted: 'x'.repeat(20_000), reviewed: '', reviewedAt: null }).success).toBe(true);
    expect(Stage1FindingSchema.safeParse({ pasted: 'x'.repeat(20_001), reviewed: '', reviewedAt: null }).success).toBe(false);
  });
});

describe('PRISM prompt with Stage 1 evidence (P-06)', () => {
  it("adds the team's reviewed findings as Stage 1 evidence", () => {
    const prompt = generatePrismPrompt(withResearch({ market: reviewedMarket }));
    expect(prompt).toContain('STAGE 1 EVIDENCE');
    expect(prompt).toContain('Market (reviewed by the team');
    expect(prompt).toContain('Served market about $300M, growing 6% a year');
    expect(prompt).not.toContain('AI said: $2B market');
  });

  it('has no evidence section until a finding is reviewed', () => {
    expect(generatePrismPrompt(makeProject())).not.toContain('STAGE 1 EVIDENCE');
    expect(generatePrismPrompt(withResearch({ market: { ...reviewedMarket, reviewedAt: null } }))).not.toContain('STAGE 1 EVIDENCE');
  });
});
