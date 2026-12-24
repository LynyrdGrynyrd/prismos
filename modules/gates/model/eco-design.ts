import type * as z from '@/shared/lib/zod';
import { closingGate, stagesFor, type ProcessVariant } from '@/modules/projects/model';
import { checklistSchema, type ChecklistItem } from './checklist';

/**
 * The eco-design questions (G-13), by the stage whose work they check; 'post-launch' covers the
 * launch and after. A gate asks the questions of every stage it closes, and the post-launch review
 * asks the 'post-launch' set (PrismOS convention). The questions are PrismOS's wording of Cooper's
 * stage items, with no score; an answer informs the decision without blocking it. The UI says
 * "Eco-design", never "Eco-Stage-Gate".
 *
 * @see Cooper, R.G. (2024, Oct). "Eco-Stage-Gate: Building Sustainability Into Product Innovation."
 *   Product Development Institute: Figures 1a and 1b, and the stage lists on pp. 3-6. Published as
 *   IEEE Engineering Management Review 53(5), 2025, doi 10.1109/EMR.2024.3493492.
 */
const ECO_CHECK_SETS = {
  /** Idea generation: "Screening ideas (Gate 1)" and strategic analysis (p. 3). */
  discovery: [
    { id: 'ecological-benefits', label: 'Ecological benefits assessed' },
    { id: 'green-demand', label: 'Market demand for green products assessed' },
    { id: 'sustainability-trends', label: 'Sustainability trends, needs and regulations reviewed' },
  ],
  /** Stage 1, Concept & Scoping: environmental assessment and eco-risk identification (p. 3). */
  scoping: [
    { id: 'environmental-screening', label: 'Environmental impacts screened' },
    { id: 'eco-materials', label: 'Eco-friendly materials or processes identified' },
    { id: 'preliminary-lca', label: 'Potential footprint assessed with a life cycle assessment' },
    { id: 'sustainability-targets', label: 'Sustainability goals and targets set' },
    { id: 'eco-risks', label: 'Environmental risks and opportunities identified' },
  ],
  /** Stage 2, Build Business Case & Feasibility (pp. 3-4). */
  'business-case': [
    { id: 'green-feasibility', label: 'Eco-friendly materials, processes and supply chain in the feasibility studies' },
    { id: 'impact-baseline', label: 'Baseline of environmental impact across the life cycle set' },
    { id: 'competitor-eco-design', label: "Competitors' sustainable design efforts assessed" },
    { id: 'sustainability-metrics', label: 'Sustainability metrics in the feasibility analysis' },
    { id: 'regulations', label: 'Current and anticipated environmental regulations met' },
    { id: 'eco-certification-potential', label: 'Potential for eco-certification or green marketing assessed' },
    { id: 'eco-cost-benefit', label: 'Cost-benefit of eco-design choices analyzed' },
  ],
  /** Stage 3, Development (p. 4). */
  development: [
    { id: 'criteria-in-specs', label: 'Environmental criteria in the product specifications' },
    { id: 'eco-design-tools', label: 'Eco-design tools and methods used' },
    { id: 'expert-input', label: 'Suppliers, sustainability experts or academics consulted' },
    { id: 'lower-impact-materials', label: 'Lower-impact materials chosen' },
    { id: 'efficient-manufacturing', label: 'Manufacturing optimized for energy and resource efficiency' },
    { id: 'disassembly-recycling', label: 'Designed for disassembly, reuse and recycling' },
    { id: 'full-lca', label: 'Life cycle assessment done' },
  ],
  /** Stage 4, Testing & Validation (pp. 4-5). */
  testing: [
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
} as const satisfies Record<'discovery' | 'scoping' | 'business-case' | 'development' | 'testing' | 'post-launch', readonly ChecklistItem[]>;

/** Every eco-design question, in order. */
export const ECO_CHECK_ITEMS = Object.values(ECO_CHECK_SETS).flat();
export type EcoCheckItem = (typeof ECO_CHECK_ITEMS)[number];

/** The questions the post-launch review asks: the launch and after. */
export const POST_LAUNCH_ECO_CHECK_ITEMS: readonly EcoCheckItem[] = ECO_CHECK_SETS['post-launch'];

/**
 * The questions a review at this gate asks: those of every stage the gate closes since the gate
 * before it. In the full process that is one stage; Lite's Gate 3 closes Scoping and Business Case,
 * its Gate 5 Development and Testing. A stage no gate closes (XPress development and testing) is
 * asked nowhere. RAPID asks nothing: its stages adopt an AI tool, not design a product (S-12).
 */
export function ecoCheckItems(variant: ProcessVariant, gate: number): readonly EcoCheckItem[] {
  if (variant === 'rapid') return [];
  let since: (keyof typeof ECO_CHECK_SETS)[] = [];
  for (const stage of stagesFor(variant)) {
    if (stage === 'launch' || stage === 'post-launch') break;
    since.push(stage);
    const closes = closingGate(variant, stage);
    if (closes === gate) return since.flatMap((s): readonly EcoCheckItem[] => ECO_CHECK_SETS[s]);
    if (closes !== null) since = [];
  }
  return [];
}

/** A record's eco-design answers, read leniently (`checklistSchema`). */
export const EcoCheckSchema = checklistSchema(ECO_CHECK_ITEMS.map((item) => item.id));
export type EcoCheckEntry = z.output<typeof EcoCheckSchema>[number];
