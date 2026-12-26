/**
 * Pippin PRISM evaluation types — evaluation sessions, raters, scores, and calculations.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2025). "AI-PRISM." PDMA kHUB.
 */

import * as z from '@/shared/lib/zod';
import { Stage1ResearchSchema } from './stage1-research';
import type { TrackType } from './prism-project';

// ---------------------------------------------------------------------------
// Ps model type
// ---------------------------------------------------------------------------

/**
 * Which algorithm converts a PRISM total score (0-100) into Ps (probability of success, 0-100%).
 *
 * - 'lookup' (DEFAULT): piecewise linear interpolation through 8 points Cooper published and 3 extrapolated.
 *   Most faithful to Cooper's published examples. See DEFAULT_PS_MODEL in modules/prism/model/ps-model.ts.
 * - 'linear': Ps = clamp(0,100, slope × score + intercept).
 *   Only a stored setting selects it: least squares on report 14's 11 rows, slope=1.2255, intercept=-22.56 (R²=0.9969).
 *   NEVER use deprecated coefficients (1.29, -27.61).
 * - 'logistic': Ps = 100 / (1 + e^(-k × (score - midpoint))).
 *
 * @see docs/research/14-ps-reconstruction.md for full reconstruction analysis.
 */
export const PsModelTypeSchema = z.enum(['linear', 'logistic', 'lookup']);
export type PsModelType = z.infer<typeof PsModelTypeSchema>;

// ---------------------------------------------------------------------------
// Rater
// ---------------------------------------------------------------------------

const AiOutputText = z.string().trim().min(1).max(4_000);

/** Likelihood and impact. Cooper names no scale, so three levels is a Pippin convention. */
export const RiskLevelSchema = z.enum(['low', 'medium', 'high']);
export type RiskLevel = z.output<typeof RiskLevelSchema>;

/**
 * What an AI run said beyond its scores, in the AI-PRISM shape: its own uncertainty as
 * standard deviations, the reasoning per sub-factor, strengths, weaknesses, a bear case, a risk
 * register and next steps. A run never states the total or Ps: Pippin computes both.
 *
 * @see Cooper, R.G. & Brem, A. (2026). Table 1, tools 13 (Risk Registry) and 15 (AI-PRISM).
 */
export const AiRunOutputSchema = z.object({
  /** Per criterion id, 0-10: the model's own uncertainty about its criterion score. */
  factorSd: z.record(z.string(), z.number().min(0).max(10)).exactOptional(),
  /** 0-100: the same for the total. */
  totalSd: z.number().min(0).max(100).exactOptional(),
  /** Per sub-factor id. */
  reasoning: z.record(z.string(), AiOutputText).exactOptional(),
  strengths: z.array(AiOutputText).min(1).max(10).exactOptional(),
  weaknesses: z.array(AiOutputText).min(1).max(10).exactOptional(),
  bearCase: AiOutputText.exactOptional(),
  risks: z
    .array(z.object({ risk: AiOutputText, likelihood: RiskLevelSchema, impact: RiskLevelSchema, mitigation: AiOutputText }))
    .min(1)
    .max(20)
    .exactOptional(),
  nextSteps: z.array(AiOutputText).min(1).max(10).exactOptional(),
  recommendation: AiOutputText.exactOptional(),
});
export type AiRunOutput = z.output<typeof AiRunOutputSchema>;

/**
 * What an AI run answered and what it said, kept read-only for the audit trail: which prompt
 * (and its version) it answered, when it was pasted, and the raw output as pasted. The AI never
 * votes: its scores stay out of the team's PRISM score and Ps, and gate reviews hold no AI field.
 *
 * @see Cooper, R.G. (2026), keynote report N14: "build governance and audit trails before extending AI's
 *   decision rights" (reporter's paraphrase); N1: the "AI gatekeeper" never has a vote.
 */
/** The longest AI output a run keeps as pasted; the paste box cuts a longer one off. */
export const AI_RUN_PASTE_MAX = 50_000;
/** The longest AI model name a run keeps. */
export const AI_MODEL_NAME_MAX = 80;
/** The longest scoring prompt kept with the AI runs. */
export const PROMPT_RECORD_MAX = 60_000;

export const AiRunSchema = z.object({
  /** `agent`: an AI agent sent it itself, with a member's token. */
  source: z.enum(['paste', 'manual', 'agent']),
  /** The stored prompt this run answers, or null when none was chosen. */
  promptId: z.string().nullable(),
  promptVersion: z.string().nullable(),
  /** ISO 8601, when the run was saved. */
  pastedAt: z.string(),
  /** The output exactly as pasted; absent for a run entered by hand or sent by an agent. */
  rawOutput: z.string().max(AI_RUN_PASTE_MAX).exactOptional(),
  /** The sections of the output beside its scores; absent when it had none. */
  output: AiRunOutputSchema.exactOptional(),
});
export type AiRun = z.output<typeof AiRunSchema>;

export const PrismRaterSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['human', 'ai-generated']),
  /** The account that gave or added these scores, in DB mode: an evaluator changes only their own. */
  userId: z.string().exactOptional(),
  /** The AI model that made an 'ai-generated' run, e.g. "Claude". Older runs have none. */
  model: z.string().trim().min(1).max(AI_MODEL_NAME_MAX).exactOptional(),
  /** ISO 8601 timestamp when scores were submitted. */
  scoredAt: z.string().exactOptional(),
  /** An AI run's audit record; runs saved before it have none. */
  aiRun: AiRunSchema.exactOptional(),
});

export type PrismRater = z.output<typeof PrismRaterSchema>;

/** A scoring prompt as copied, kept so a run can show exactly what it answered. */
export const PrismPromptRecordSchema = z.object({
  id: z.string(),
  kind: z.literal('prism-score'),
  version: z.string(),
  text: z.string().max(PROMPT_RECORD_MAX),
  /** ISO 8601, when it was copied. */
  copiedAt: z.string(),
});
export type PrismPromptRecord = z.output<typeof PrismPromptRecordSchema>;

// ---------------------------------------------------------------------------
// Criterion Score (per rater, per criterion)
// ---------------------------------------------------------------------------

export const SubFactorScoreSchema = z.object({
  subFactorId: z.string(),
  /** Raw score 0-10. Use discrete button input — no sliders. */
  score: z.number().min(0).max(10),
});

export const CriterionScoreSchema = z.object({
  criterionId: z.string(),
  subFactorScores: z.array(SubFactorScoreSchema),
});

export type SubFactorScore = z.output<typeof SubFactorScoreSchema>;

export type CriterionScore = z.output<typeof CriterionScoreSchema>;

// ---------------------------------------------------------------------------
// Per-rater score set
// ---------------------------------------------------------------------------

export const PrismRaterScoresSchema = z.object({
  raterId: z.string(),
  criterionScores: z.array(CriterionScoreSchema),
});

export type PrismRaterScores = z.output<typeof PrismRaterScoresSchema>;

// ---------------------------------------------------------------------------
// PRISM Calculations (derived — do NOT store manually; always compute from scores)
// ---------------------------------------------------------------------------

/**
 * Derived calculations from a PRISM evaluation.
 *
 * CRITICAL: ps is PRISM's estimate of overall success (lives here). It is not
 * probabilityCommercialSuccess (Pc, given technical success) and not the ECV's
 * Ps = Pc × Pt (probabilityOverallSuccess); both live in ProjectFinancials.
 * Never plug a PrismCalculations ps into an ECV formula slot that expects Pc.
 * That mistake causes a 2× ECV error.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */
export const PrismCalculationsSchema = z.object({
  /** Weighted average criterion score for each criterion (0-10 scale). Key = criterionId. */
  /** Scored criteria only. Key = criterionId. */
  mainScores: z.record(z.string(), z.number()),
  /** Criteria (0-7) whose every sub-factor has at least one human score. */
  scoredCriteria: z.number().int().min(0).max(7).default(0),
  /**
   * Total weighted PRISM score (0-100); null until all 7 criteria are scored.
   * Formula: sum(criterionScore_i × criterionWeight_i) where criterionScore_i = sum(subScore_j × subWeight_j) / 10
   */
  totalScore: z.number().min(0).max(100).nullable(),
  /**
   * Ps = overall probability of success (0-100%); null until all 7 criteria are scored.
   * Derived from totalScore via the configured Ps model (lookup table default).
   *
   * WARNING: Ps ≠ Pc. This is the PRISM output. Do NOT pass this to ECV Pc slots.
   * UI must display: "Ps approximation from examples Cooper published (2025), never checked against outcomes.
   *                   The exact algorithm was not disclosed."
   */
  ps: z.number().min(0).max(100).nullable(),
  /** Which Ps model was used for this calculation. */
  psModel: PsModelTypeSchema,
  /** Group scoring stats: present once two human raters have scored one criterion. */
  groupStats: z
    .object({
      /** Per-criterion standard deviation across raters. Key = criterionId; absent where fewer than two scored it. */
      standardDeviations: z.record(z.string(), z.number()),
      /**
       * Criterion IDs where σ > 1.5 (Pippin convention — debate zone threshold).
       * Cooper specifies "high standard deviation items" without a numeric threshold.
       * 1.5 is the Pippin default; not a Cooper specification.
       */
      debateZones: z.array(z.string()),
    })
    .exactOptional(),
});

export type PrismCalculations = z.output<typeof PrismCalculationsSchema>;

/** A result with all 7 criteria scored, so the total and Ps are numbers. */
export type CompletePrismCalculations = PrismCalculations & { totalScore: number; ps: number };

/** True when all 7 criteria are scored; only then do the total and Ps exist. */
export function isPrismComplete(calculations: PrismCalculations): calculations is CompletePrismCalculations {
  return calculations.totalScore !== null && calculations.ps !== null;
}

// ---------------------------------------------------------------------------
// PRISM Evaluation (a named scoring session)
// ---------------------------------------------------------------------------

/**
 * The sub-factor wording new evaluations are scored against: 2 is Cooper's. An evaluation
 * without `criteriaVersion` was scored against the wording before it.
 */
export const PRISM_CRITERIA_VERSION = 2;

/**
 * A single PRISM evaluation — one named scenario for a project.
 * A project can have multiple evaluations (e.g., baseline, post-pivot, AI runs).
 *
 * @see Cooper, R.G. (2025). "AI-PRISM." PDMA kHUB.
 */
export const PrismEvaluationModelSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  /** Human-readable scenario name, e.g., "Gate 3 Review", "AI Run #3", "Post-Pivot Reeval". */
  name: z.string(),
  mode: z.enum(['individual', 'group']),
  raters: z.array(PrismRaterSchema),
  raterScores: z.array(PrismRaterScoresSchema),
  calculations: PrismCalculationsSchema,
  /** Copied scoring prompts: each one a run answers, and the latest unanswered one. */
  prompts: z.array(PrismPromptRecordSchema).exactOptional(),
  /** The sub-factor wording the scores answer (`PRISM_CRITERIA_VERSION`); absent is the earlier wording. */
  criteriaVersion: z.number().int().exactOptional(),
  /** Stage 1 research the team ran and reviewed before scoring. */
  stage1: Stage1ResearchSchema.exactOptional(),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
});

export type PrismEvaluationModel = z.output<typeof PrismEvaluationModelSchema>;

/** Whether any rater has scored any sub-factor on the evaluation. */
export function isScored(evaluation: Pick<PrismEvaluationModel, 'raterScores'>): boolean {
  return evaluation.raterScores.some((rater) => rater.criterionScores.some((criterion) => criterion.subFactorScores.length > 0));
}

/**
 * The evaluation every screen shows and the scoring page edits: the last one added. None for an
 * AI-adoption project, which SPARK scores instead, even when it keeps an evaluation from a
 * track it left, so no PRISM score, Ps or criterion score of it reaches a screen, an export or a
 * portfolio figure.
 */
export function currentEvaluation(project: {
  prismEvaluations: PrismEvaluationModel[];
  trackType?: TrackType;
}): PrismEvaluationModel | undefined {
  return project.trackType === 'ai-adoption' ? undefined : project.prismEvaluations.at(-1);
}

// ---------------------------------------------------------------------------
// AI Scores JSON (for parsing pasted AI output)
// ---------------------------------------------------------------------------

/** The required part of a pasted run; the other sections parse one by one (parseAiRunOutput). */
export const AiScoresJsonSchema = z.looseObject({
  scores: z.record(z.string(), z.number().min(0).max(10)),
});
export type AiScoresJson = z.infer<typeof AiScoresJsonSchema>;
