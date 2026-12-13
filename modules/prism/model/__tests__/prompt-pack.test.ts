import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import {
  PrismPromptRecordSchema,
  STAGE1_REVIEWED_MAX,
  STAGE1_STEPS,
  Stage1FindingSchema,
  currentEvaluation,
  type PrismProject,
  type Stage1Research,
} from '@/modules/projects/model';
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

const [MARKET, CUSTOMER_VOICE, TECHNICAL] = STAGE1_STEPS;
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

  it('caps a pasted answer at 20,000 characters and reviewed findings at 10,000', () => {
    expect(Stage1FindingSchema.safeParse({ pasted: 'x'.repeat(20_000), reviewed: 'x'.repeat(10_000), reviewedAt: null }).success).toBe(true);
    expect(Stage1FindingSchema.safeParse({ pasted: 'x'.repeat(20_001), reviewed: '', reviewedAt: null }).success).toBe(false);
    expect(Stage1FindingSchema.safeParse({ pasted: '', reviewed: 'x'.repeat(10_001), reviewedAt: null }).success).toBe(false);
  });

  it('counts a step only while every step before it is reviewed', () => {
    const research = { market: { ...reviewedMarket, reviewedAt: null }, customerVoice: { pasted: '', reviewed: 'Personae', reviewedAt: '2026-12-02T10:00:00.000Z' } };
    expect(generateStage1Prompt(withResearch(research), TECHNICAL)).not.toContain('Personae');
    expect(generatePrismPrompt(withResearch(research))).not.toContain('STAGE 1 EVIDENCE');
  });
});

describe('PRISM prompt with Stage 1 evidence (P-06)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('still fits a kept prompt (P-05) with all four findings at full length, on the longest demo project', () => {
    const longest = [...DEMO_PROJECTS].sort((a, b) => generatePrismPrompt(b).length - generatePrismPrompt(a).length)[0]!;
    const full = { pasted: '', reviewed: 'x'.repeat(STAGE1_REVIEWED_MAX), reviewedAt: '2026-12-02T10:00:00.000Z' };
    const stage1 = { market: full, customerVoice: full, technical: full, supply: full };
    const current = currentEvaluation(longest);
    const project = current
      ? { ...longest, prismEvaluations: longest.prismEvaluations.map((e) => (e.id === current.id ? { ...e, stage1 } : e)) }
      : { ...withResearch(stage1), name: longest.name };
    const prompt = generatePrismPrompt(project);
    expect(prompt).toContain('Supply (reviewed by the team');
    expect(PrismPromptRecordSchema.shape.text.safeParse(prompt).success).toBe(true);
  });

  it('keeps customer voice findings marked simulated wherever they go', () => {
    const project = withResearch({ market: reviewedMarket, customerVoice: { pasted: '', reviewed: 'Personae want clarity', reviewedAt: '2026-12-02T10:00:00.000Z' } });
    const mark = 'Customer voice (simulated by AI, not yet checked with real customers; reviewed by the team';
    expect(generatePrismPrompt(project)).toContain(mark);
    expect(generateStage1Prompt(project, TECHNICAL)).toContain(mark);
  });

  it("dates a review on the team's calendar, not in UTC", () => {
    vi.stubEnv('TZ', 'America/Los_Angeles');
    const evening = withResearch({ market: { ...reviewedMarket, reviewedAt: '2026-12-13T01:00:00.000Z' } });
    expect(generatePrismPrompt(evening)).toContain('Market (reviewed by the team Dec 12, 2026)');
  });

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
