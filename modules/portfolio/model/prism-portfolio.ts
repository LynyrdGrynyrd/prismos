/**
 * PrismOS Portfolio types — top-level portfolio container and settings.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Strategic Bucket
// ---------------------------------------------------------------------------

/**
 * Strategic bucket for portfolio allocation (e.g., Incremental / Adjacent / Transformational).
 * @see Cooper, R.G. (2024). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const StrategicBucketSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Target allocation as a percentage of total portfolio investment (e.g., 70 = 70%) */
  targetAllocationPercent: z.number().min(0).max(100),
  /** Tailwind / hex color used in charts. Must meet WCAG AA on white background. */
  color: z.string(),
});

export interface StrategicBucket {
  id: string;
  name: string;
  /** Target allocation as a percentage of total portfolio investment (e.g., 70 = 70%) */
  targetAllocationPercent: number;
  /** Tailwind / hex color used in charts. Must meet WCAG AA on white background. */
  color: string;
}

// ---------------------------------------------------------------------------
// Ps Model Configuration
// ---------------------------------------------------------------------------

/**
 * Which algorithm converts a PRISM total score (0-100) into Ps (probability of success, 0-100%).
 *
 * - 'lookup' (DEFAULT): piecewise linear interpolation from 11 published calibration points.
 *   Most faithful to Cooper's published examples. See DEFAULT_PS_MODEL in data/constants.ts.
 * - 'linear': Ps = clamp(0,100, slope × score + intercept).
 *   OLS-fitted linear fallback: slope=1.2255, intercept=-22.56 (R²=0.9969).
 *   NEVER use deprecated coefficients (1.29, -27.61).
 * - 'logistic': Ps = 100 / (1 + e^(-k × (score - midpoint))).
 *
 * @see docs/research/14-ps-reconstruction.md for full reconstruction analysis.
 */
export const PsModelTypeSchema = z.enum(['linear', 'logistic', 'lookup']);
export type PsModelType = z.infer<typeof PsModelTypeSchema>;

export const PsModelConfigSchema = z.object({
  type: PsModelTypeSchema,
  /** Linear model: Ps = clamp(0,100, slope × score + intercept). OLS fallback: slope=1.2255, intercept=-22.56. */
  linear: z
    .object({
      slope: z.number(),
      intercept: z.number(),
    })
    .optional(),
  /** Logistic model: Ps = 100 / (1 + exp(-k × (score - midpoint))) */
  logistic: z
    .object({
      k: z.number(),
      midpoint: z.number(),
    })
    .optional(),
  /** Lookup table: piecewise linear interpolation. Must include at least 2 anchors sorted by score ascending. */
  lookup: z
    .array(z.object({ score: z.number(), ps: z.number() }))
    .optional(),
});

export interface PsModelConfig {
  type: PsModelType;
  /** Linear model: Ps = clamp(0,100, slope × score + intercept). OLS fallback: slope=1.2255, intercept=-22.56. */
  linear?: { slope: number; intercept: number };
  /** Logistic model: Ps = 100 / (1 + exp(-k × (score - midpoint))) */
  logistic?: { k: number; midpoint: number };
  /** Lookup table: piecewise linear interpolation. Must include at least 2 anchors sorted by score ascending. */
  lookup?: { score: number; ps: number }[];
}

// ---------------------------------------------------------------------------
// Portfolio Settings
// ---------------------------------------------------------------------------

/** An objective and its key results (OKR). */
export const OkrSchema = z.object({
  id: z.string(),
  objective: z.string(),
  keyResults: z.array(z.string()),
});

export interface Okr {
  id: string;
  objective: string;
  keyResults: string[];
}

export const PortfolioSettingsSchema = z.object({
  /**
   * Risk-free discount rate for PV calculations (not WACC — Cooper specifies probabilities carry risk).
   * Expressed as decimal: 0.05 = 5%.
   */
  defaultDiscountRate: z.number().min(0).max(1),
  /** Number of years to look back for NPVI calculation. Default 5. */
  npviLookbackYears: z.number().int().min(1).max(20).default(5),
  /** Ps conversion model. Default: lookup table. */
  psModel: PsModelConfigSchema,
  /** Strategic buckets for portfolio allocation. */
  strategicBuckets: z.array(StrategicBucketSchema),
  /**
   * Per-gate must-meet and should-meet criteria templates.
   * Key is gate number (1-5).
   */
  gateTemplates: z.record(
    z.string(),
    z.object({
      mustMeet: z.array(z.string()),
      shouldMeet: z.array(z.string()),
    }),
  ),
  /** Business objectives that projects link to through `okrIds`. */
  okrs: z.array(OkrSchema).optional(),
});

export interface PortfolioSettings {
  /**
   * Risk-free discount rate for PV calculations (not WACC — Cooper specifies probabilities carry risk).
   * Expressed as decimal: 0.05 = 5%.
   */
  defaultDiscountRate: number;
  /** Number of years to look back for NPVI calculation. Default 5. */
  npviLookbackYears: number;
  /** Ps conversion model. Default: lookup table. */
  psModel: PsModelConfig;
  /** Strategic buckets for portfolio allocation. */
  strategicBuckets: StrategicBucket[];
  /**
   * Per-gate must-meet and should-meet criteria templates.
   * Key is gate number (1-5).
   */
  gateTemplates: Record<string, { mustMeet: string[]; shouldMeet: string[] }>;
  /** Business objectives that projects link to through `okrIds`. */
  okrs?: Okr[];
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

export const PortfolioSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
  strategicBuckets: z.array(StrategicBucketSchema),
  settings: PortfolioSettingsSchema,
});

export interface Portfolio {
  id: string;
  name: string;
  description: string;
  createdAt: string; // ISO 8601
  updatedAt: string;
  strategicBuckets: StrategicBucket[];
  settings: PortfolioSettings;
}

export type PortfolioInput = z.infer<typeof PortfolioSchema>;
