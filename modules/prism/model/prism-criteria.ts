/**
 * PRISM criteria constants — 7 criteria, 20 sub-factors with weights.
 *
 * Source: Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).
 * Source: Cooper, R.G. (2025). "AI-PRISM." PDMA kHUB article.
 *
 * Weight notes:
 * - Criterion weights sum to 10.0 (verified).
 * - Sub-factor weights sum to 10.0 per criterion (verified).
 * - Criterion 3 (LMS) sub-weights use kHUB values (4.0, 3.0, 3.0) because RTM text shows
 *   weights summing to 12 — almost certainly a typographical error in the peer-reviewed paper.
 *
 * RUNTIME ASSERTION: sum(criterion.weight for all criteria) === 10.0
 * RUNTIME ASSERTION: sum(sf.weight for sf in criterion.subFactors) === 10.0 for every criterion
 */

import { z } from '@/shared/lib/zod';

// ---------------------------------------------------------------------------
// Sub-factor type
// ---------------------------------------------------------------------------

export const SubFactorDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Weight within this criterion. Sum across sibling sub-factors must equal 10.0. */
  weight: z.number(),
  /** Scoring guidance: what a low score (1-3) looks like. */
  lowGuidance: z.string(),
  /** Scoring guidance: what a high score (8-10) looks like. */
  highGuidance: z.string(),
});

export type SubFactorDefinition = z.output<typeof SubFactorDefinitionSchema>;

// ---------------------------------------------------------------------------
// Criterion type
// ---------------------------------------------------------------------------

export const CriterionDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Weight in overall PRISM score. Sum across all 7 criteria must equal 10.0. */
  weight: z.number(),
  subFactors: z.array(SubFactorDefinitionSchema),
});

export type CriterionDefinition = z.output<typeof CriterionDefinitionSchema>;

// ---------------------------------------------------------------------------
// PRISM_CRITERIA constant — 7 criteria, 20 sub-factors
// @see Cooper, R.G. (2025). Research-Technology Management, 68(4).
// ---------------------------------------------------------------------------

/**
 * Authoritative PRISM criteria array. Read-only constant — do NOT mutate.
 *
 * Criterion weights: PA(2.8) + MA(1.8) + LMS(1.4) + LTS(1.4) + CNL(1.4) + TF(0.8) + EF(0.4) = 10.0
 *
 * IMPORTANT: This codebase uses 20 sub-factors across 7 criteria.
 * The legacy AI-PRISM app used 18 sub-factors across 6 criteria (missing EF sub-breakdown).
 * Reconcile any imported data accordingly.
 */
export const PRISM_CRITERIA: readonly CriterionDefinition[] = [
  {
    id: 'PA',
    name: 'Product Advantage',
    weight: 2.8,
    subFactors: [
      {
        id: 'PA1',
        name: 'Unique superior product',
        weight: 4.0,
        lowGuidance: 'Me-too product; features match competitors',
        highGuidance: 'Clear unique capabilities customers cannot get elsewhere',
      },
      {
        id: 'PA2',
        name: 'Meets customer needs better',
        weight: 3.0,
        lowGuidance: 'Same or worse performance than alternatives',
        highGuidance: 'Measurably better on dimensions customers care about',
      },
      {
        id: 'PA3',
        name: 'Offers value for money',
        weight: 3.0,
        lowGuidance: 'No compelling value advantage over alternatives',
        highGuidance: 'Customers would clearly prefer this over alternatives',
      },
    ],
  },
  {
    id: 'MA',
    name: 'Market Attractiveness',
    weight: 1.8,
    subFactors: [
      {
        id: 'MA1',
        name: 'Large market potential',
        weight: 3.5,
        lowGuidance: 'Small niche; limited addressable market',
        highGuidance: 'Large market with substantial revenue potential',
      },
      {
        id: 'MA2',
        name: 'Growing market',
        weight: 3.5,
        lowGuidance: 'Declining or stagnant; mature category',
        highGuidance: 'High-growth market; expanding customer base and spend',
      },
      {
        id: 'MA3',
        name: 'Weak competition',
        weight: 3.0,
        lowGuidance: 'Highly competitive; entrenched dominant players',
        highGuidance: 'Few competitors; fragmented or weak opposition',
      },
    ],
  },
  {
    id: 'LMS',
    name: 'Leverages Marketing Strengths',
    weight: 1.4,
    // Sub-weights use kHUB values (4.0, 3.0, 3.0) — RTM text sums to 12, likely typo.
    subFactors: [
      {
        id: 'LMS1',
        name: 'Distribution & sales force fit',
        weight: 4.0,
        lowGuidance: 'Entirely new distribution channels needed',
        highGuidance: 'Uses existing channels with minimal changes',
      },
      {
        id: 'LMS2',
        name: 'Brand & reputation leverage',
        weight: 3.0,
        lowGuidance: 'No leverage from existing brand or reputation',
        highGuidance: 'Strong brand equity directly applicable to new product',
      },
      {
        id: 'LMS3',
        name: 'Customer relationship leverage',
        weight: 3.0,
        lowGuidance: 'Requires building entirely new customer relationships',
        highGuidance: 'Deep existing relationships directly applicable',
      },
    ],
  },
  {
    id: 'LTS',
    name: 'Leverages Technological Strengths',
    weight: 1.4,
    subFactors: [
      {
        id: 'LTS1',
        name: 'Technology & expertise fit',
        weight: 4.0,
        lowGuidance: 'Entirely new production process or technology required',
        highGuidance: 'Uses existing manufacturing lines with minimal modification',
      },
      {
        id: 'LTS2',
        name: 'Manufacturing/ops synergy',
        weight: 3.0,
        lowGuidance: 'Requires entirely new R&D or engineering competencies',
        highGuidance: 'Core team has deep relevant expertise in this technology',
      },
      {
        id: 'LTS3',
        name: 'IP & know-how leverage',
        weight: 3.0,
        lowGuidance: 'Technology is completely foreign to the organization',
        highGuidance: 'Builds directly on established IP platform and know-how',
      },
    ],
  },
  {
    id: 'CNL',
    name: 'Customer Need Level',
    weight: 1.4,
    subFactors: [
      {
        id: 'CNL1',
        name: 'Compelling unmet need',
        weight: 4.0,
        lowGuidance: 'Minor inconvenience; customers tolerate the status quo',
        highGuidance: 'Critical pain point; customers actively seeking solutions',
      },
      {
        id: 'CNL2',
        name: 'Customer willingness to pay',
        weight: 3.0,
        lowGuidance: 'Customers unlikely to pay a premium for this',
        highGuidance: 'Customers clearly willing to pay a premium; ROI obvious',
      },
      {
        id: 'CNL3',
        name: 'Urgency of need',
        weight: 3.0,
        lowGuidance: 'Customers can wait indefinitely for a solution',
        highGuidance: 'Customers need a solution now; significant cost of delay',
      },
    ],
  },
  {
    id: 'TF',
    name: 'Technical Feasibility',
    weight: 0.8,
    // Intentionally lower-weighted: technical feasibility is a threshold condition,
    // not a primary success driver beyond basic feasibility (Cooper, 2025).
    subFactors: [
      {
        id: 'TF1',
        name: 'Technical gap is small',
        weight: 4.0,
        lowGuidance: 'Major invention required; no clear technical path',
        highGuidance: 'Incremental extension of well-understood technology',
      },
      {
        id: 'TF2',
        name: 'Proof of concept exists',
        weight: 3.0,
        lowGuidance: 'Significant technical unknowns; no clear solution pathway',
        highGuidance: 'Proof of concept demonstrated; technical solution pathway clear',
      },
      {
        id: 'TF3',
        name: 'Resources available',
        weight: 3.0,
        lowGuidance: 'Required technical resources unavailable or must be acquired',
        highGuidance: 'All needed technical resources are in-house and available',
      },
    ],
  },
  {
    id: 'EF',
    name: 'Environmental Factors',
    weight: 0.4,
    // Cooper's published EF criterion (RTM 2025) names the two sub-factors
    // "Minimal regulatory hurdles" and "Time and costs for approvals" —
    // narrowly scoped to regulatory friction. PrismOS extends EF1 to include
    // sustainability fit (ESG) and reframes EF2 as macro-trend alignment so the
    // criterion captures the modern ESG + macro-trend context. Total weight
    // (0.4) and sub-weights (5.0 / 5.0) are unchanged from Cooper's source.
    // Flagged as an intentional PrismOS scope extension, not a Cooper claim.
    subFactors: [
      {
        id: 'EF1',
        name: 'Regulatory/sustainability fit',
        weight: 5.0,
        lowGuidance: 'Complex multi-agency regulatory pathway; major compliance burden',
        highGuidance: 'No regulatory barriers; meets all sustainability requirements',
      },
      {
        id: 'EF2',
        name: 'Macro trend alignment',
        weight: 5.0,
        lowGuidance: 'Works against major societal or industry trends',
        highGuidance: 'Directly aligned with strong and growing macro trends',
      },
    ],
  },
] as const;

// ---------------------------------------------------------------------------
// Weight validation helpers (used in runtime assertions)
// ---------------------------------------------------------------------------

/** Returns true if criterion weights sum to exactly 10.0. */
export function assertCriterionWeightSum(criteria: readonly CriterionDefinition[]): boolean {
  const sum = criteria.reduce((acc, c) => acc + c.weight, 0);
  return Math.abs(sum - 10.0) < 0.001;
}

/** Returns true if all criteria have sub-factor weights summing to 10.0. */
export function assertSubFactorWeightSums(criteria: readonly CriterionDefinition[]): boolean {
  return criteria.every((c) => {
    const sum = c.subFactors.reduce((acc, sf) => acc + sf.weight, 0);
    return Math.abs(sum - 10.0) < 0.001;
  });
}

/**
 * The PRISM total (out of 100) that gate meetings typically use as the cut-off. Charts
 * with a total-score axis draw it; the AI scoring prompt states it once, with no
 * score-to-decision bands.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE: How an AI Meta-Construct Sharpens
 *      New-Product Investment Decisions." Product Development Institute: "the
 *      65-out-of-100 cut-off typically used at the gate meetings".
 */
export const PRISM_GATE_CUTOFF = 65;
