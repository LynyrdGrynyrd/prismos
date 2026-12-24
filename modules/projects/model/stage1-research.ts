import * as z from '@/shared/lib/zod';

/**
 * The Stage 1 tasks PrismOS prompts for (P-06), in the order the steps run, with Table 1's
 * description of each. The team picks which tasks to run and Table 1 sets no order; customer voice
 * comes second so the technical and supply steps can use the customers' needs.
 *
 * @see Cooper, R.G. & Brem, A.M. (2026). "Stage-Gate Agentic: Reinventing New Product Development
 * with Artificial Intelligence." Product Development Institute, Table 1.
 */
export const STAGE1_STEPS = [
  {
    id: 'market',
    label: 'Market',
    task: 3,
    taskName: 'Market Assessment',
    description: 'Analyzes market size, growth, segments, drivers, barriers, & long-term potential for the target category.',
  },
  {
    id: 'customerVoice',
    label: 'Customer voice',
    task: 7,
    taskName: 'Voice of the Customer',
    description:
      'Builds user personae and derives their problems, needs, preferences, & “ideal product” expectations, plus an integrated VoC summary.',
  },
  {
    id: 'technical',
    label: 'Technical',
    task: 5,
    taskName: 'Technical Assessment',
    description:
      'Outlines the likely technical solution, feasibility, key risks, & mitigation options versus industry practice & in-house capabilities.',
  },
  {
    id: 'supply',
    label: 'Supply',
    task: 6,
    taskName: 'Source of Supply Assessment',
    description: 'Evaluates manufacturability, component & material availability, sourcing options, and related risks & mitigations.',
  },
] as const;

export type Stage1Step = (typeof STAGE1_STEPS)[number];
export type Stage1StepId = Stage1Step['id'];

export const STAGE1_PASTED_MAX = 20_000;
/**
 * Reviewed findings go into the PRISM prompt, and a copied prompt is kept only up to 60,000
 * characters (P-05): four steps at 10,000 leave room for the longest project brief.
 */
export const STAGE1_REVIEWED_MAX = 10_000;

/** One step's AI answer as pasted, the team's edit of it, and when the team ticked it reviewed. */
export const Stage1FindingSchema = z.object({
  pasted: z.string().max(STAGE1_PASTED_MAX),
  reviewed: z.string().max(STAGE1_REVIEWED_MAX),
  /** ISO 8601, when the team ticked the reviewed findings; null until then. */
  reviewedAt: z.string().nullable(),
});

export type Stage1Finding = z.output<typeof Stage1FindingSchema>;

/** The Stage 1 research a PRISM evaluation holds, one finding per step run. */
export const Stage1ResearchSchema = z.object({
  market: Stage1FindingSchema.exactOptional(),
  customerVoice: Stage1FindingSchema.exactOptional(),
  technical: Stage1FindingSchema.exactOptional(),
  supply: Stage1FindingSchema.exactOptional(),
});

export type Stage1Research = z.output<typeof Stage1ResearchSchema>;
