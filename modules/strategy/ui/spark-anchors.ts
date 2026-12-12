import type { SparkCriterionId } from '@/modules/strategy/model';

/**
 * What 0, 5 and 10 mean on each SPARK criterion: PrismOS wording of the 2025 paper's Table 1
 * statements (scored for agreement, 10 = strongly agree), short enough to sit under the buttons.
 */
export const SPARK_ANCHORS: Record<SparkCriterionId, readonly [string, string, string]> = {
  alignment: ['Off our AI strategy', 'Some fit', 'Core to our AI strategy'],
  impact: ['Little value', 'Some gains', 'Large economic and productivity gains'],
  feasibility: ['Immature or unproven', 'Workable with effort', 'Mature, reliable, vetted vendor'],
  data: ['No usable data', 'Some data, with gaps', 'Ample high-quality data'],
  cost: ['Out of reach', 'Stretches the budget', 'Reasonable, people available'],
  implementation: ['Hard to integrate and learn', 'Some effort', 'Easy to integrate and learn'],
  ethics: ['Serious open issues', 'Some open questions', 'Clear and manageable'],
};
