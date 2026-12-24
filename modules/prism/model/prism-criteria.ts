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

import * as z from '@/shared/lib/zod';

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
 * Sub-factor names are Cooper's wording (P-14), as listed in docs/research/wiki/prism-scoring.md
 * "Complete Sub-Factor Reference"; evaluations scored before it carry no `criteriaVersion`.
 *
 * @see Cooper, R.G. (2026). "Finding the CORE." PDMA kHUB, Table 1 (criteria, sub-criteria, weights).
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
        name: 'Unique features or functionality',
        weight: 4.0,
        lowGuidance: 'Me-too product; features match competitors',
        highGuidance: 'Features or functions customers cannot get elsewhere',
      },
      {
        id: 'PA2',
        name: 'Superior quality or performance vs. competitors',
        weight: 3.0,
        lowGuidance: 'Same or worse quality and performance than competitors',
        highGuidance: 'Measurably better quality or performance on what customers value',
      },
      {
        id: 'PA3',
        name: 'Better value proposition for customers',
        weight: 3.0,
        lowGuidance: 'No better value than the alternatives',
        highGuidance: 'Customers would clearly prefer it for the value it gives',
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
        name: 'Market size and potential',
        weight: 3.5,
        lowGuidance: 'Small niche; limited addressable market',
        highGuidance: 'Large market with substantial revenue potential',
      },
      {
        id: 'MA2',
        name: 'Market growth rate',
        weight: 3.5,
        lowGuidance: 'Declining or stagnant; mature category',
        highGuidance: 'High-growth market; expanding customer base and spend',
      },
      {
        id: 'MA3',
        name: 'Lack of intense competition, weak competitors',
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
        name: 'Fit with current distribution channels',
        weight: 4.0,
        lowGuidance: 'Entirely new distribution channels needed',
        highGuidance: 'Sells through existing channels with minimal change',
      },
      {
        id: 'LMS2',
        name: 'Leverages marketing strengths & competencies',
        weight: 3.0,
        lowGuidance: 'Needs selling, service or promotion skills the business lacks',
        highGuidance: "Draws directly on the business's sales, service and promotion strengths",
      },
      {
        id: 'LMS3',
        name: 'Compatibility with current marketing strategies',
        weight: 3.0,
        lowGuidance: 'Conflicts with the current marketing strategy or positioning',
        highGuidance: 'Fits the current marketing strategy and positioning',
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
        name: 'Compatibility with existing manufacturing facilities',
        weight: 4.0,
        lowGuidance: 'Needs new plant, lines or production processes',
        highGuidance: 'Runs on existing manufacturing facilities with minimal change',
      },
      {
        id: 'LTS2',
        name: 'Fit with current engineering and R&D resources',
        weight: 3.0,
        lowGuidance: 'Needs engineering or R&D skills and capacity the business lacks',
        highGuidance: 'Current engineering and R&D teams have the skills and capacity',
      },
      {
        id: 'LTS3',
        name: 'Alignment with technological know-how',
        weight: 3.0,
        lowGuidance: 'Technology is foreign to the organization',
        highGuidance: "Builds directly on the organization's technological know-how and IP",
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
        name: 'Importance and urgency of customer problem',
        weight: 4.0,
        lowGuidance: 'Minor problem; customers can wait or live with the status quo',
        highGuidance: 'Critical, urgent problem; customers are actively seeking a solution',
      },
      {
        id: 'CNL2',
        name: 'Clarity of need in the market',
        weight: 3.0,
        lowGuidance: 'Need is vague or unproven; customers cannot state it',
        highGuidance: 'Customers state the need clearly and it is well documented',
      },
      {
        id: 'CNL3',
        name: 'Size of customer base with this need',
        weight: 3.0,
        lowGuidance: 'Only a few customers have this need',
        highGuidance: 'Many customers across the market share this need',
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
        name: 'Size of the technical gap',
        weight: 4.0,
        lowGuidance: 'Large gap; major invention required',
        highGuidance: 'Small gap; an incremental step from technology in hand',
      },
      {
        id: 'TF2',
        name: 'No technical hurdles that cannot be overcome',
        weight: 3.0,
        lowGuidance: 'A hurdle with no known way past it',
        highGuidance: 'Every hurdle has a known solution path; proof of concept shown',
      },
      {
        id: 'TF3',
        name: 'Availability of necessary technical resources',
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
    subFactors: [
      {
        id: 'EF1',
        name: 'Minimal potential regulatory hurdles',
        weight: 5.0,
        lowGuidance: 'Complex multi-agency approval pathway; major compliance burden',
        highGuidance: 'No regulatory hurdles expected',
      },
      {
        id: 'EF2',
        name: 'Time and costs for approvals expected to be low',
        weight: 5.0,
        lowGuidance: 'Approvals take years and cost heavily (testing, certification, registration)',
        highGuidance: 'Approvals are quick and cheap, or none are needed',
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
