/**
 * PrismOS PRISM evaluation types — evaluation sessions, raters, scores, and calculations.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * @see Cooper, R.G. (2025). "AI-PRISM." PDMA kHUB.
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Ps model type
// ---------------------------------------------------------------------------

/**
 * Which algorithm converts a PRISM total score (0-100) into Ps (probability of success, 0-100%).
 *
 * - 'lookup' (DEFAULT): piecewise linear interpolation from 11 published calibration points.
 *   Most faithful to Cooper's published examples. See DEFAULT_PS_MODEL in modules/prism/model/ps-model.ts.
 * - 'linear': Ps = clamp(0,100, slope × score + intercept).
 *   OLS-fitted linear fallback: slope=1.2255, intercept=-22.56 (R²=0.9969).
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

export const PrismRaterSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['human', 'ai-generated']),
  /** ISO 8601 timestamp when scores were submitted. */
  scoredAt: z.string().optional(),
});

export interface PrismRater {
  id: string;
  name: string;
  type: 'human' | 'ai-generated';
  /** ISO 8601 timestamp when scores were submitted. */
  scoredAt?: string;
}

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

export interface SubFactorScore {
  subFactorId: string;
  /** Raw score 0-10. Use discrete button input — no sliders. */
  score: number;
}

export interface CriterionScore {
  criterionId: string;
  subFactorScores: SubFactorScore[];
}

// ---------------------------------------------------------------------------
// Per-rater score set
// ---------------------------------------------------------------------------

export const PrismRaterScoresSchema = z.object({
  raterId: z.string(),
  criterionScores: z.array(CriterionScoreSchema),
});

export interface PrismRaterScores {
  raterId: string;
  criterionScores: CriterionScore[];
}

// ---------------------------------------------------------------------------
// PRISM Calculations (derived — do NOT store manually; always compute from scores)
// ---------------------------------------------------------------------------

/**
 * Derived calculations from a PRISM evaluation.
 *
 * CRITICAL: ps (overall probability of success) ≠ probabilityCommercialSuccess (Pc).
 * - ps = Pc × Pt = output of PRISM scoring (lives here).
 * - Pc = probability of commercial success given technical success (lives in ProjectFinancials).
 * Never plug prismCalculations.ps into an ECV formula slot that expects Pc.
 * That mistake causes a 2× ECV error.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */
export const PrismCalculationsSchema = z.object({
  /** Weighted average criterion score for each criterion (0-10 scale). Key = criterionId. */
  mainScores: z.record(z.string(), z.number()),
  /**
   * Total weighted PRISM score (0-100).
   * Formula: sum(criterionScore_i × criterionWeight_i) where criterionScore_i = sum(subScore_j × subWeight_j) / 10
   */
  totalScore: z.number().min(0).max(100),
  /**
   * Ps = overall probability of success (0-100%).
   * Derived from totalScore via the configured Ps model (lookup table default).
   *
   * WARNING: Ps ≠ Pc. This is the PRISM output. Do NOT pass this to ECV Pc slots.
   * UI must display: "Ps approximation based on published validation data (Cooper, 2025).
   *                   The exact algorithm was not disclosed."
   */
  ps: z.number().min(0).max(100),
  /** Which Ps model was used for this calculation. */
  psModel: PsModelTypeSchema,
  /** Group scoring stats (only present when mode === 'group' and 2+ raters scored). */
  groupStats: z
    .object({
      /** Per-criterion standard deviation across raters. Key = criterionId. */
      standardDeviations: z.record(z.string(), z.number()),
      /**
       * Criterion IDs where σ > 1.5 (PrismOS convention — debate zone threshold).
       * Cooper specifies "high standard deviation items" without a numeric threshold.
       * 1.5 is the PrismOS default; not a Cooper specification.
       */
      debateZones: z.array(z.string()),
    })
    .optional(),
});

export interface PrismCalculations {
  /** Weighted average criterion score for each criterion (0-10 scale). Key = criterionId. */
  mainScores: Record<string, number>;
  /**
   * Total weighted PRISM score (0-100).
   * Formula: sum(criterionScore_i × criterionWeight_i) where criterionScore_i = sum(subScore_j × subWeight_j) / 10
   */
  totalScore: number;
  /**
   * Ps = overall probability of success (0-100%).
   * Derived from totalScore via the configured Ps model (lookup table default).
   *
   * WARNING: Ps ≠ Pc. This is the PRISM output. Do NOT pass this to ECV Pc slots.
   * UI must display: "Ps approximation based on published validation data (Cooper, 2025).
   *                   The exact algorithm was not disclosed."
   */
  ps: number;
  /** Which Ps model was used for this calculation. */
  psModel: PsModelType;
  /** Group scoring stats (only present when mode === 'group' and 2+ raters scored). */
  groupStats?: {
    /** Per-criterion standard deviation across raters. Key = criterionId. */
    standardDeviations: Record<string, number>;
    /**
     * Criterion IDs where σ > 1.5 (PrismOS convention — debate zone threshold).
     * Cooper specifies "high standard deviation items" without a numeric threshold.
     * 1.5 is the PrismOS default; not a Cooper specification.
     */
    debateZones: string[];
  };
}

// ---------------------------------------------------------------------------
// PRISM Evaluation (a named scoring session)
// ---------------------------------------------------------------------------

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
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
});

export interface PrismEvaluationModel {
  id: string;
  projectId: string;
  /** Human-readable scenario name, e.g., "Gate 3 Review", "AI Run #3", "Post-Pivot Reeval". */
  name: string;
  mode: 'individual' | 'group';
  raters: PrismRater[];
  raterScores: PrismRaterScores[];
  calculations: PrismCalculations;
  createdAt: string;
  updatedAt: string;
}

export type PrismEvaluationModelInput = z.infer<typeof PrismEvaluationModelSchema>;

// ---------------------------------------------------------------------------
// AI Scores JSON (for parsing pasted AI output)
// ---------------------------------------------------------------------------

export const AiScoresJsonSchema = z.object({
  scores: z.record(z.string(), z.number().min(0).max(10)),
  reasoning: z.record(z.string(), z.string()).optional(),
});
export type AiScoresJson = z.infer<typeof AiScoresJsonSchema>;
