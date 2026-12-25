import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { nextStep } from '../next-step';

const SCORED = { scored: true, finalReviewDone: false };
const UNSCORED = { scored: false, finalReviewDone: false };
const priced = makeProject().financials;
const unpriced = { ...priced, cashFlows: [] };

describe('nextStep', () => {
  it('asks for a cash flow first where the next gate needs an ECV', () => {
    const project = makeProject({ stage: 'development', gateNumber: 3, financials: unpriced });
    expect(nextStep(project, UNSCORED)).toEqual({ kind: 'cash-flow' });
    // Gate 2 closes scoping and takes an ECV, though the project is still at Gate 1.
    expect(nextStep({ ...project, stage: 'scoping', gateNumber: 1 }, UNSCORED)).toEqual({ kind: 'cash-flow' });
  });

  it('asks for the scorecard alone before Gate 1, where there is no ECV', () => {
    const idea = makeProject({ stage: 'discovery', gateNumber: 1, financials: unpriced });
    expect(nextStep(idea, UNSCORED)).toEqual({ kind: 'score' });
    expect(nextStep(idea, SCORED)).toEqual({ kind: 'decision', gate: 1 });
  });

  it('asks an AI-adoption project for its scorecard and never for a cash flow', () => {
    const tool = makeProject({ stage: 'development', gateNumber: 2, trackType: 'ai-adoption', processVariant: 'rapid', financials: unpriced });
    expect(nextStep(tool, UNSCORED)).toEqual({ kind: 'score' });
    expect(nextStep(tool, SCORED)).toEqual({ kind: 'decision', gate: 3 });
  });

  it('asks for the decision of the gate that closes the stage once the numbers are in', () => {
    expect(nextStep(makeProject({ stage: 'business-case', gateNumber: 2, financials: priced }), SCORED)).toEqual({ kind: 'decision', gate: 3 });
  });

  it('names the next stage where no gate stands between', () => {
    expect(nextStep(makeProject({ stage: 'development', gateNumber: 3, processVariant: 'lite', financials: priced }), SCORED)).toEqual({
      kind: 'move',
      stage: 'testing',
    });
  });

  it('asks for the post-launch review, then to complete the project', () => {
    const launched = makeProject({ stage: 'post-launch', gateNumber: 5, financials: priced });
    expect(nextStep(launched, UNSCORED)).toEqual({ kind: 'post-launch-review' });
    expect(nextStep(launched, { ...SCORED, finalReviewDone: true })).toEqual({ kind: 'complete' });
  });

  it.each(['killed', 'completed'] as const)('has none for a %s project', (status) => {
    expect(nextStep(makeProject({ status, financials: unpriced }), UNSCORED)).toBeNull();
  });
});
