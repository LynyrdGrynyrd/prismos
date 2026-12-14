/**
 * PrismOS Portfolio types — top-level portfolio container and settings.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */

import { z } from '@/shared/lib/zod';
import { PsModelConfigSchema } from '@/modules/prism/model';
import { OkrSchema, StrategicBucketSchema } from '@/modules/strategy/model';

// ---------------------------------------------------------------------------
// Portfolio Settings
// ---------------------------------------------------------------------------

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
  okrs: z.array(OkrSchema).exactOptional(),
  /** Annual portfolio revenue in $, for R&D intensity and NPVI; absent reads as 0, none entered (D-20). */
  portfolioRevenue: z.number().min(0).exactOptional(),
  /** Active projects past which the dashboard warns of gridlock; absent reads as 10 (D-20). */
  gridlockThreshold: z.number().int().min(1).exactOptional(),
});

export type PortfolioSettings = z.output<typeof PortfolioSettingsSchema>;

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

export type Portfolio = z.output<typeof PortfolioSchema>;

/** The portfolio record to save when none exists yet. */
export function makeEmptyPortfolio(settings: Portfolio['settings']): Portfolio {
  const now = new Date().toISOString();

  return {
    id: 'portfolio-default',
    name: 'PrismOS Portfolio',
    description: '',
    createdAt: now,
    updatedAt: now,
    strategicBuckets: settings.strategicBuckets,
    settings,
  };
}

/** The Cooper sample portfolio's id; a project made from an idea outside any portfolio gets it. */
export const DEMO_PORTFOLIO_ID = 'demo-portfolio-cooper-2025';
