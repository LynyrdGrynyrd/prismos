import { z } from '@/shared/lib/zod';
import { AiRunOutputSchema, RiskLevelSchema, type AiRunOutput } from '@/modules/projects/model';
import { PRISM_CRITERIA } from './prism-criteria';

export type AiRunOutputSection = keyof AiRunOutput;

const CRITERION_IDS = PRISM_CRITERIA.map((c) => c.id);
const SUB_FACTOR_IDS = PRISM_CRITERIA.flatMap((c) => c.subFactors.map((sf) => sf.id));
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
