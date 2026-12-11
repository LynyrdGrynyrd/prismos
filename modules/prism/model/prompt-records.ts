import type { PrismEvaluationModel, PrismPromptRecord, PrismRater } from '@/modules/projects/model';

type WithPrompts = Pick<PrismEvaluationModel, 'prompts'>;

/**
 * The evaluation's prompts after a new copy (P-05): every prompt a run answers stays, and the new
 * copy replaces the one unanswered prompt, so storage grows only with the runs. A copy identical
 * to a kept prompt (same text and version) reuses that record, brought forward to the copy's time.
 */
export function withCopiedPrompt(
  evaluation: Pick<PrismEvaluationModel, 'raters' | 'prompts'>,
  prompt: PrismPromptRecord,
): PrismPromptRecord[] {
  const answered = new Set(evaluation.raters.flatMap((r) => (r.aiRun?.promptId ? [r.aiRun.promptId] : [])));
  const same = (evaluation.prompts ?? []).find((p) => p.text === prompt.text && p.version === prompt.version);
  const kept = (evaluation.prompts ?? []).filter((p) => answered.has(p.id) && p.id !== same?.id);
  return [...kept, same ? { ...same, copiedAt: prompt.copiedAt } : prompt];
}

/** The most recently copied prompt: the one a new run most likely answers. */
export function latestPrompt(evaluation: WithPrompts): PrismPromptRecord | undefined {
  return (evaluation.prompts ?? []).toSorted((a, b) => a.copiedAt.localeCompare(b.copiedAt)).at(-1);
}

/** The stored prompt a run answered, if it named one that is still kept. */
export function promptOf(evaluation: WithPrompts, rater: PrismRater): PrismPromptRecord | undefined {
  const id = rater.aiRun?.promptId;
  return id ? evaluation.prompts?.find((p) => p.id === id) : undefined;
}
