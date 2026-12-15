import { describe, expect, it } from 'vitest';
import { PrismEvaluationModelSchema, PrismRaterSchema } from '@/modules/projects/model';
import type { PrismEvaluationModel, PrismPromptRecord, PrismRater } from '@/modules/projects/model';
import { latestPrompt, promptOf, withCopiedPrompt } from '../prompt-records';
import { PRISM_PROMPT_VERSION } from '../prompt-generator';

const prompt = (id: string, copiedAt: string): PrismPromptRecord => ({
  id, kind: 'prism-score', version: PRISM_PROMPT_VERSION, text: `prompt ${id}`, copiedAt,
});

const aiRater = (id: string, promptId: string | null): PrismRater => ({
  id, name: `Claude run ${id}`, type: 'ai-generated', model: 'Claude',
  aiRun: { source: 'paste', promptId, promptVersion: promptId ? PRISM_PROMPT_VERSION : null, pastedAt: '2026-12-11T10:00:00.000Z', rawOutput: '{"scores":{}}' },
});

const evaluation = (raters: PrismRater[], prompts: PrismPromptRecord[]): Pick<PrismEvaluationModel, 'raters' | 'prompts'> => ({ raters, prompts });

describe('the prompt version (P-05)', () => {
  // /6: the conversion is no longer called calibrated (handoff block 3; P-06 made it /5, P-14 /4).
  it('is prism-score/6', () => {
    expect(PRISM_PROMPT_VERSION).toBe('prism-score/6');
  });
});

describe('withCopiedPrompt (P-05)', () => {
  it('keeps one unanswered prompt: a second copy replaces the first', () => {
    const first = withCopiedPrompt(evaluation([], []), prompt('p1', '2026-12-11T09:00:00.000Z'));
    const second = withCopiedPrompt(evaluation([], first), prompt('p2', '2026-12-11T09:05:00.000Z'));
    expect(second.map((p) => p.id)).toEqual(['p2']);
  });

  it('keeps a prompt a rater answered through later copies', () => {
    const raters = [aiRater('r1', 'p1')];
    const prompts = withCopiedPrompt(evaluation(raters, [prompt('p1', '2026-12-11T09:00:00.000Z')]), prompt('p2', '2026-12-11T09:05:00.000Z'));
    const third = withCopiedPrompt(evaluation(raters, prompts), prompt('p3', '2026-12-11T09:10:00.000Z'));
    expect(third.map((p) => p.id)).toEqual(['p1', 'p3']);
  });

  it('reuses a kept prompt with the same text and version, bringing it forward, instead of storing it again', () => {
    const raters = [aiRater('r1', 'p1')];
    const kept = [prompt('p1', '2026-12-11T09:00:00.000Z'), prompt('p2', '2026-12-11T09:05:00.000Z')];
    const again = withCopiedPrompt(evaluation(raters, kept), { ...prompt('p3', '2026-12-11T09:10:00.000Z'), text: 'prompt p1' });
    expect(again).toEqual([{ ...kept[0]!, copiedAt: '2026-12-11T09:10:00.000Z' }]);

    const unanswered = withCopiedPrompt(evaluation([], [prompt('p2', '2026-12-11T09:05:00.000Z')]), { ...prompt('p4', '2026-12-11T09:20:00.000Z'), text: 'prompt p2' });
    expect(unanswered.map((p) => [p.id, p.copiedAt])).toEqual([['p2', '2026-12-11T09:20:00.000Z']]);
  });

  it('starts the list for an evaluation saved before prompts were kept', () => {
    expect(withCopiedPrompt({ raters: [] }, prompt('p1', '2026-12-11T09:00:00.000Z')).map((p) => p.id)).toEqual(['p1']);
  });
});

describe('latestPrompt and promptOf (P-05)', () => {
  it('finds the newest prompt, and the one a rater answered', () => {
    const prompts = [prompt('p1', '2026-12-11T09:00:00.000Z'), prompt('p2', '2026-12-11T09:05:00.000Z')];
    expect(latestPrompt({ prompts })?.id).toBe('p2');
    expect(latestPrompt({})).toBeUndefined();
    expect(promptOf({ prompts }, aiRater('r1', 'p1'))?.id).toBe('p1');
    expect(promptOf({ prompts }, aiRater('r2', null))).toBeUndefined();
    expect(promptOf({ prompts }, { id: 'h', name: 'Human', type: 'human' })).toBeUndefined();
  });
});

describe('the stored audit record (P-05)', () => {
  it('keeps an AI run’s raw output and prompt version when the rater is read back', () => {
    const rater = aiRater('r1', 'p1');
    expect(PrismRaterSchema.parse(rater).aiRun).toEqual(rater.aiRun);
  });

  it('caps a pasted output at 50,000 characters and a prompt at 60,000', () => {
    const long = { ...aiRater('r1', null), aiRun: { ...aiRater('r1', null).aiRun!, rawOutput: 'x'.repeat(50_001) } };
    expect(PrismRaterSchema.safeParse(long).success).toBe(false);
    const evaluationWith = (text: string) => ({
      id: 'e', projectId: 'p', name: 'E', mode: 'group', raters: [], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 0, totalScore: null, ps: null, psModel: 'lookup' },
      prompts: [{ ...prompt('p1', '2026-12-11T09:00:00.000Z'), text }],
      createdAt: '2026-12-11T09:00:00.000Z', updatedAt: '2026-12-11T09:00:00.000Z',
    });
    expect(PrismEvaluationModelSchema.safeParse(evaluationWith('x'.repeat(60_000))).success).toBe(true);
    expect(PrismEvaluationModelSchema.safeParse(evaluationWith('x'.repeat(60_001))).success).toBe(false);
  });
});
