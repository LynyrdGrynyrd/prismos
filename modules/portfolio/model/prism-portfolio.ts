/**
 * Pippin Portfolio types — top-level portfolio container and settings.
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management.
 */

import { PortfolioSnapshotSchema, type SnapshotSummary } from './snapshot-schema';
import { CapacityPlanSchema } from './capacity';
import * as z from '@/shared/lib/zod';
import { DEFAULT_PS_MODEL, PsModelConfigSchema } from '@/modules/prism/model';
import { OkrSchema, StrategicBucketSchema } from '@/modules/strategy/model';

// ---------------------------------------------------------------------------
// Portfolio Settings
// ---------------------------------------------------------------------------

export const PORTFOLIO_NAME_MAX = 120;

export const IndustryPresetSchema = z.enum(['specialty-materials', 'industrial-hardware', 'general-digital']);
export type IndustryPreset = z.output<typeof IndustryPresetSchema>;

export const DEFAULT_INDUSTRY_PRESET: IndustryPreset = 'specialty-materials';

export const INDUSTRY_PRESET_LABELS: Record<IndustryPreset, string> = {
  'specialty-materials': 'Specialty materials & chemicals',
  'industrial-hardware': 'Industrial & physical hardware',
  'general-digital': 'General / software & digital',
};

export interface IndustryFeatures {
  customerQualification: boolean;
  scaleUp: boolean;
  mrl: boolean;
  materialsSustainability: boolean;
}

export function effectiveIndustryPreset(settings?: Pick<PortfolioSettings, 'industryPreset'>): IndustryPreset {
  return settings?.industryPreset ?? DEFAULT_INDUSTRY_PRESET;
}

export function industryFeatures(preset: IndustryPreset): IndustryFeatures {
  switch (preset) {
    case 'specialty-materials':
      return { customerQualification: true, scaleUp: true, mrl: true, materialsSustainability: true };
    case 'industrial-hardware':
      return { customerQualification: false, scaleUp: true, mrl: true, materialsSustainability: false };
    case 'general-digital':
      return { customerQualification: false, scaleUp: false, mrl: false, materialsSustainability: false };
  }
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
  okrs: z.array(OkrSchema).exactOptional(),
  /** Annual portfolio revenue in $, for R&D intensity and NPVI; absent reads as 0, none entered. */
  portfolioRevenue: z.number().min(0).exactOptional(),
  /** Open projects past which the dashboard warns of gridlock; absent reads as 10. */
  gridlockThreshold: z.number().int().min(1).exactOptional(),
  capacityPlan: CapacityPlanSchema.exactOptional(),
  /** Industry preset controlling which specialty-materials UI sections are shown; absent defaults to specialty-materials. */
  industryPreset: IndustryPresetSchema.exactOptional(),
});

export type PortfolioSettings = z.output<typeof PortfolioSettingsSchema>;

/** The settings a portfolio holds until someone changes them, and when no record is stored. */
export const DEFAULT_PORTFOLIO_SETTINGS: PortfolioSettings = {
  defaultDiscountRate: 0.05,
  npviLookbackYears: 5,
  psModel: DEFAULT_PS_MODEL,
  strategicBuckets: [
    {
      id: 'bucket-incremental',
      name: 'Incremental',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-adjacent',
      name: 'Adjacent',
      targetAllocationPercent: 30,
    },
    {
      id: 'bucket-transformational',
      name: 'Transformational',
      targetAllocationPercent: 40,
    },
    // A target of none, so a Radical project shows on the chart instead of falling outside it.
    {
      id: 'bucket-radical',
      name: 'Radical',
      targetAllocationPercent: 0,
    },
  ],
  // Each gate asks for the work of the stage it closes: no prototype before Development, no field test before Testing.
  gateTemplates: {
    '1': {
      mustMeet: ['Strategic alignment confirmed', 'No regulatory barriers identified'],
      shouldMeet: ['Market size adequate', 'Technical feasibility plausible', 'Team available'],
    },
    '2': {
      mustMeet: ['Still fits the strategy after scoping', 'No showstopper found', 'A technical route identified'],
      shouldMeet: ['ECV > $0', 'PRISM score ≥ 65', 'Market attractive on first research'],
    },
    '3': {
      mustMeet: [
        'Business case completed',
        'VoC research conducted (≥10 customers)',
        'IP freedom-to-operate confirmed',
        'Development plan approved',
      ],
      shouldMeet: ['PI ranks well against the other projects', 'PRISM score ≥ 65', 'Resource plan realistic'],
    },
    '4': {
      mustMeet: ['Prototype meets spec', 'Test plan ready', 'Launch plan drafted'],
      shouldMeet: ['ECV comfortably above $0', 'Customers like the prototype', 'Margin target met'],
    },
    '5': {
      mustMeet: [
        'Beta testing complete',
        'Manufacturing process validated',
        'Regulatory/compliance confirmed',
        'Launch supply chain secured',
        'Sales force trained',
      ],
      shouldMeet: ['Customer satisfaction ≥8/10', 'Revenue forecast validated', 'Launch budget approved'],
    },
  },
};

/** Revenue and the gridlock threshold the settings hold: none entered reads as $0 and 10 projects. */
export function portfolioAnalytics(settings: PortfolioSettings): { portfolioRevenue: number; gridlockThreshold: number } {
  return { portfolioRevenue: settings.portfolioRevenue ?? 0, gridlockThreshold: settings.gridlockThreshold ?? 10 };
}

// ---------------------------------------------------------------------------
// Portfolio
// ---------------------------------------------------------------------------

/** The name a portfolio starts with; one that started under the app's first name reads as this. */
export const DEFAULT_PORTFOLIO_NAME = 'Pippin Portfolio';

export const PortfolioSchema = z.object({
  id: z.string(),
  name: z.string().transform((name) => (name === 'PrismOS Portfolio' ? DEFAULT_PORTFOLIO_NAME : name)),
  description: z.string(),
  createdAt: z.string(), // ISO 8601
  updatedAt: z.string(),
  strategicBuckets: z.array(StrategicBucketSchema),
  settings: PortfolioSettingsSchema,
  snapshots: z.array(PortfolioSnapshotSchema)
    .refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length, 'Duplicate portfolio snapshot')
    .exactOptional(),
});

export type Portfolio = z.output<typeof PortfolioSchema>;

/** In team mode the store holds an index. Full histories travel only in backups. */
export type PortfolioView = Portfolio & { snapshotIndex?: SnapshotSummary[] };

/** The portfolio a first settings save creates, and the one a project made before it belongs to. */
export const DEFAULT_PORTFOLIO_ID = 'portfolio-default';

/** The portfolio record to save when none exists yet. */
export function makeEmptyPortfolio(settings: Portfolio['settings']): Portfolio {
  const now = new Date().toISOString();

  return {
    id: DEFAULT_PORTFOLIO_ID,
    name: DEFAULT_PORTFOLIO_NAME,
    description: '',
    createdAt: now,
    updatedAt: now,
    strategicBuckets: settings.strategicBuckets,
    settings,
  };
}

/** Revenue and the gridlock threshold as they were once kept beside the portfolio. */
export interface LegacyAnalytics {
  portfolioRevenue: number;
  gridlockThreshold: number;
}

/**
 * Settings that hold neither revenue nor the gridlock threshold take the values kept beside them
 * once: a browser's own key, or an older export file's `analytics`. Settings that hold
 * either keep their own; the portfolio comes back as it is when nothing changes.
 */
export function withLegacyAnalytics(portfolio: Portfolio, legacy: LegacyAnalytics | undefined): Portfolio {
  const { settings } = portfolio;
  if (!legacy || settings.portfolioRevenue !== undefined || settings.gridlockThreshold !== undefined) return portfolio;
  return { ...portfolio, settings: { ...settings, ...legacy } };
}

/** The Cooper sample portfolio's id; a project made from an idea outside any portfolio gets it. */
export const DEMO_PORTFOLIO_ID = 'demo-portfolio-cooper-2025';
