import * as z from '@/shared/lib/zod';
import { AI_RUN_PASTE_MAX, AiRunOutputSchema, AiScoresJsonSchema, RiskLevelSchema, type AiRunOutput } from '@/modules/projects/model';
import { PRISM_CRITERIA } from './prism-criteria';

export type AiRunOutputSection = keyof AiRunOutput;

const CRITERION_IDS = PRISM_CRITERIA.map((c) => c.id);
/** All 20 sub-factor ids, in criterion order. */
export const SUB_FACTOR_IDS: readonly string[] = PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => sf.id));
const { shape } = AiRunOutputSchema;
const level = z.string().trim().toLowerCase().pipe(RiskLevelSchema);

/** Each section as a paste may hold it: known ids only, and risk levels in any case. */
const PASTED_SECTIONS: { [K in AiRunOutputSection]: z.ZodType<AiRunOutput[K]> } = {
  factorSd: z.record(z.string().refine((id) => CRITERION_IDS.includes(id)), shape.factorSd.unwrap().valueType),
  totalSd: shape.totalSd.unwrap(),
  reasoning: z.record(z.string().refine((id) => SUB_FACTOR_IDS.includes(id)), shape.reasoning.unwrap().valueType),
  strengths: shape.strengths.unwrap(),
  weaknesses: shape.weaknesses.unwrap(),
  bearCase: shape.bearCase.unwrap(),
  risks: z
    .array(shape.risks.unwrap().element.extend({ likelihood: level, impact: level }))
    .min(1)
    .max(20),
  nextSteps: shape.nextSteps.unwrap(),
  recommendation: shape.recommendation.unwrap(),
};

/** Keys a run may state that PrismOS computes itself, from the scores. */
const COMPUTED_KEYS = ['ps', 'probability', 'totalScore', 'tps'] as const;

export interface ParsedAiRunOutput {
  output: AiRunOutput;
  /** Sections present but invalid: each is dropped on its own. */
  dropped: AiRunOutputSection[];
  /** Computed keys the paste stated, which PrismOS ignores. */
  ignored: string[];
}

/**
 * Reads the AI-PRISM sections of a pasted run (P-04). The scores are parsed apart and stay
 * required; here each optional section validates on its own, so one bad section drops only itself.
 * A stated total or Ps is never kept: PrismOS computes both.
 *
 * @see Cooper, R.G. & Brem, A. (2026). "Stage-Gate Agentic." Table 1, tools 13 and 15.
 * @see Cooper, R.G. (2026). "Finding the CORE." The models' own SDs as uncertainty.
 */
export function parseAiRunOutput(pasted: Record<string, unknown>): ParsedAiRunOutput {
  const output: Record<string, unknown> = {};
  const dropped: AiRunOutputSection[] = [];
  for (const section of AiRunOutputSchema.keyof().options) {
    if (pasted[section] === undefined) continue;
    const result = PASTED_SECTIONS[section].safeParse(pasted[section]);
    if (result.success) output[section] = result.data;
    else dropped.push(section);
  }
  return {
    output: AiRunOutputSchema.parse(output),
    dropped,
    ignored: COMPUTED_KEYS.filter((key) => key in pasted),
  };
}

/** Section names as the parse status writes them. */
export const AI_RUN_OUTPUT_SECTION_LABELS: Record<AiRunOutputSection, string> = {
  factorSd: 'criterion SDs',
  totalSd: 'total SD',
  reasoning: 'reasoning',
  strengths: 'strengths',
  weaknesses: 'weaknesses',
  bearCase: 'bear case',
  risks: 'risks',
  nextSteps: 'next steps',
  recommendation: 'recommendation',
};

const SUB_FACTOR_NAMES = new Map(PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => [sf.id, sf.name] as const)));
/** "PA1-PA3, MA1-MA3, ...", for the unknown-id message. */
const SUB_FACTOR_RANGES = PRISM_CRITERIA.map((c) => `${c.subFactors[0]?.id}-${c.subFactors.at(-1)?.id}`).join(', ');

export type AiScoresPaste =
  | ({ kind: 'success'; scores: Record<string, number>; count: number } & ParsedAiRunOutput)
  | { kind: 'error'; message: string };

/**
 * The pasted JSON's first problem in plain words, not Zod's (B-23): which score is out of range,
 * and how many sub-factor scores are still missing.
 */
function schemaErrorMessage(issues: readonly { path: readonly PropertyKey[] }[], parsed: unknown): string {
  const [where, id] = issues[0]?.path ?? [];
  const scores = typeof parsed === 'object' && parsed !== null && 'scores' in parsed ? parsed.scores : undefined;
  if (where !== 'scores' || typeof scores !== 'object' || scores === null) {
    return 'Expected a JSON object with a "scores" object of sub-factor scores, e.g. {"scores": {"PA1": 8, ...}}.';
  }
  const given = Object.keys(scores).filter((key) => SUB_FACTOR_NAMES.has(key)).length;
  const missing = SUB_FACTOR_IDS.length - given;
  const name = typeof id === 'string' ? SUB_FACTOR_NAMES.get(id) : undefined;
  const score = typeof id === 'string' ? `${id}${name ? ` (${name})` : ''}: the score must be a number from 0 to 10.` : 'Each score must be a number from 0 to 10.';
  return missing > 0 ? `${score} ${missing} of ${SUB_FACTOR_IDS.length} scores are missing.` : score;
}

/**
 * Reads a pasted AI run: its sub-factor scores, which may be partial, and its AI-PRISM sections
 * (parseAiRunOutput). An error names the first problem in plain words.
 */
export function parseAiScoresPaste(text: string): AiScoresPaste {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { kind: 'error', message: 'Plain text detected — paste the full JSON object with a "scores" key, e.g. {"scores": {"PA1": 8, ...}}' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      kind: 'error',
      message:
        text.length >= AI_RUN_PASTE_MAX
          ? `Cut off at ${AI_RUN_PASTE_MAX.toLocaleString('en-US')} characters: ask the model for a shorter answer.`
          : 'Invalid JSON — check for missing commas, unquoted keys, or trailing commas.',
    };
  }
  const result = AiScoresJsonSchema.safeParse(parsed);
  if (!result.success) return { kind: 'error', message: schemaErrorMessage(result.error.issues, parsed) };

  const { scores } = result.data;
  const ids = Object.keys(scores);
  if (ids.length === 0) return { kind: 'error', message: 'No scores: the "scores" object is empty.' };
  const extra = ids.filter((id) => !SUB_FACTOR_NAMES.has(id));
  if (extra.length > 0) {
    return { kind: 'error', message: `Unrecognized sub-factor IDs: ${extra.join(', ')}. Expected only PRISM sub-factor IDs (${SUB_FACTOR_RANGES}).` };
  }
  // Partial scores are allowed: the count shows the gap.
  return { kind: 'success', scores, count: ids.length, ...parseAiRunOutput(result.data) };
}
