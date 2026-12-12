import type { z } from '@/shared/lib/zod';
import { checklistSchema, type ChecklistItem } from './checklist';

/** Where an eco-design check is answered: at a gate, or in the post-launch review. */
export type EcoCheckPoint = 1 | 2 | 3 | 4 | 5 | 'post-launch';

/**
 * The eco-design questions (G-13). Each gate checks the stage just finished, and the post-launch
 * review checks the launch and after (PrismOS convention). The questions are PrismOS's wording of
 * Cooper's stage items, with no score; an answer informs the decision without blocking it. The UI
 * says "Eco-design", never "Eco-Stage-Gate".
 *
 * @see Cooper, R.G. (2024, Oct). "Eco-Stage-Gate: Building Sustainability Into Product Innovation."
 *   Product Development Institute: Figures 1a and 1b, and the stage lists on pp. 3-6. Published as
 *   IEEE Engineering Management Review 53(5), 2025, doi 10.1109/EMR.2024.3493492.
 */
const ECO_CHECK_SETS: Record<EcoCheckPoint, readonly ChecklistItem[]> = {
  /** Idea generation: "Screening ideas (Gate 1)" and strategic analysis (p. 3). */
  1: [
    { id: 'ecological-benefits', label: 'Ecological benefits assessed' },
    { id: 'green-demand', label: 'Market demand for green products assessed' },
    { id: 'sustainability-trends', label: 'Sustainability trends, needs and regulations reviewed' },
  ],
  /** Stage 1, Concept & Scoping: environmental assessment and eco-risk identification (p. 3). */
  2: [
    { id: 'environmental-screening', label: 'Environmental impacts screened' },
    { id: 'eco-materials', label: 'Eco-friendly materials or processes identified' },
    { id: 'preliminary-lca', label: 'Potential footprint assessed with a life cycle assessment' },
    { id: 'sustainability-targets', label: 'Sustainability goals and targets set' },
    { id: 'eco-risks', label: 'Environmental risks and opportunities identified' },
  ],
  /** Stage 2, Build Business Case & Feasibility (pp. 3-4). */
  3: [
    { id: 'green-feasibility', label: 'Eco-friendly materials, processes and supply chain in the feasibility studies' },
    { id: 'impact-baseline', label: 'Baseline of environmental impact across the life cycle set' },
    { id: 'competitor-eco-design', label: "Competitors' sustainable design efforts assessed" },
    { id: 'sustainability-metrics', label: 'Sustainability metrics in the feasibility analysis' },
    { id: 'regulations', label: 'Current and anticipated environmental regulations met' },
    { id: 'eco-certification-potential', label: 'Potential for eco-certification or green marketing assessed' },
    { id: 'eco-cost-benefit', label: 'Cost-benefit of eco-design choices analyzed' },
  ],
  /** Stage 3, Development (p. 4). */
  4: [
    { id: 'criteria-in-specs', label: 'Environmental criteria in the product specifications' },
    { id: 'eco-design-tools', label: 'Eco-design tools and methods used' },
    { id: 'expert-input', label: 'Suppliers, sustainability experts or academics consulted' },
    { id: 'lower-impact-materials', label: 'Lower-impact materials chosen' },
    { id: 'efficient-manufacturing', label: 'Manufacturing optimized for energy and resource efficiency' },
    { id: 'disassembly-recycling', label: 'Designed for disassembly, reuse and recycling' },
    { id: 'full-lca', label: 'Life cycle assessment done' },
  ],
  /** Stage 4, Testing & Validation (pp. 4-5). */
  5: [
    { id: 'environmental-testing', label: 'Prototypes tested for environmental impact' },
    { id: 'real-world-testing', label: 'Environmental performance tested in real-world conditions' },
    { id: 'sustainability-feedback', label: 'Feedback on sustainability features gathered' },
    { id: 'impact-assessment', label: 'Environmental impact assessed' },
    { id: 'certification', label: 'Third-party certification considered' },
  ],
  /** Stage 5, Launch, and the Post-Launch Review (pp. 5-6). */
  'post-launch': [
    { id: 'green-marketing', label: 'Environmental benefits communicated at launch' },
    { id: 'sustainable-packaging', label: 'Eco-friendly packaging, with packaging waste minimized' },
    { id: 'sustainable-distribution', label: 'Distribution planned for sustainability' },
    { id: 'end-of-life', label: 'Recycling, disposal or take-back planned' },
    { id: 'actual-impact', label: 'Actual environmental impact compared with expectations' },
    { id: 'impact-tracking', label: 'Environmental impact tracked' },
    { id: 'eco-lessons', label: 'Lessons fed back into eco-design' },
  ],
};

/** Every eco-design question, in order. */
export const ECO_CHECK_ITEMS: readonly ChecklistItem[] = Object.values(ECO_CHECK_SETS).flat();

/** The questions asked at a gate, or in the post-launch review. */
export function ecoCheckItems(at: EcoCheckPoint): readonly ChecklistItem[] {
  return ECO_CHECK_SETS[at];
}

/** A record's eco-design answers, read leniently (`checklistSchema`). */
export const EcoCheckSchema = checklistSchema(ECO_CHECK_ITEMS.map((item) => item.id));
export type EcoCheckEntry = z.output<typeof EcoCheckSchema>[number];
