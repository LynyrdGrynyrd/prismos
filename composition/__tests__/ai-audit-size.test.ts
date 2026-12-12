import { describe, expect, it } from 'vitest';
import { MATERIALS_PROJECTS } from '@/composition/demo/demo-materials';
import { withCopiedPrompt } from '@/modules/prism/model/prompt-records';
import { PRISM_PROMPT_VERSION } from '@/modules/prism/model/prompt-generator';
import { parseAiRunOutput } from '@/modules/prism/model/ai-run-output';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { PrismProjectSchema } from '@/modules/projects/model';
import type { PrismEvaluationModel, PrismRater } from '@/modules/projects/model';

/**
 * P-05: the audit trail keeps every answered prompt and each pasted output, so storage grows with the
 * runs. The caps (prompt 60,000 characters, output 50,000) and the retention rule bound it: the
 * flagship with five runs at the caps, each answering its own prompt, stays under 1 MB. Each run
 * also keeps the sections parsed from its paste (P-04), which are no bigger than the paste.
 */
const text = (n: number) => 'r'.repeat(n);
const pasted = {
  scores: {},
  reasoning: Object.fromEntries(PRISM_CRITERIA.flatMap((c) => c.subFactors).map((sf) => [sf.id, text(1_900)])),
  strengths: Array.from({ length: 10 }, () => text(100)),
  weaknesses: Array.from({ length: 10 }, () => text(100)),
  bearCase: text(4_000),
  risks: Array.from({ length: 5 }, () => ({ risk: text(200), likelihood: 'high', impact: 'high', mitigation: text(200) })),
  nextSteps: Array.from({ length: 10 }, () => text(100)),
  recommendation: text(500),
};
const rawOutput = JSON.stringify(pasted);
const { output } = parseAiRunOutput(pasted);
describe('AI audit trail storage (P-05)', () => {
  it('keeps the flagship with 5 runs at the caps under 1 MB', () => {
    const flagship = MATERIALS_PROJECTS.find((p) => p.id === 'proj-hffr-pa6')!;
    let evaluation: PrismEvaluationModel = flagship.prismEvaluations.at(-1)!;
    for (let run = 1; run <= 6; run++) {
      // Six copies: five answered, then one more copy that stays unanswered.
      const prompts = withCopiedPrompt(evaluation, {
        id: `prompt-${run}`, kind: 'prism-score', version: PRISM_PROMPT_VERSION, text: `${run}`.padEnd(60_000, 'p'), copiedAt: `2026-12-11T10:0${run}:00.000Z`,
      });
      const raters: PrismRater[] = run <= 5
        ? [...evaluation.raters, {
            id: `ai-${run}`, name: `Model ${run} run 1`, type: 'ai-generated', model: `Model ${run}`,
            aiRun: { source: 'paste', promptId: `prompt-${run}`, promptVersion: PRISM_PROMPT_VERSION, pastedAt: '2026-12-11T11:00:00.000Z', rawOutput, output },
          }]
        : evaluation.raters;
      evaluation = { ...evaluation, raters, prompts };
    }
    const project = PrismProjectSchema.parse({ ...flagship, prismEvaluations: [...flagship.prismEvaluations.slice(0, -1), evaluation] });

    expect(rawOutput.length).toBeGreaterThan(45_000);
    expect(rawOutput.length).toBeLessThanOrEqual(50_000);
    expect(project.prismEvaluations.at(-1)!.raters.at(-1)!.aiRun!.output!.reasoning).toHaveProperty('EF2');
    expect(project.prismEvaluations.at(-1)!.prompts).toHaveLength(6);
    expect(new TextEncoder().encode(JSON.stringify(project)).length).toBeLessThan(1_000_000);
  });
});
