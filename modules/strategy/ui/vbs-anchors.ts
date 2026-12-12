import type { VbsItemId } from '@/modules/strategy/model';

/**
 * What 0, 5 and 10 mean on each VBS item: PrismOS wording of the 2023 paper's Table 2, short enough
 * to sit under the buttons.
 */
export const VBS_ANCHORS: Record<VbsItemId, readonly [string, string, string]> = {
  S1: ['Off our strategy', 'Some strategic fit', 'Core to our strategy'],
  S2: ['No mission benefit', 'Some benefit, such as ESG', 'Central to our mission'],
  R1: ['Negative or zero', 'Modestly positive', 'Very positive'],
  R2: ['Below the portfolio average', 'About average', 'Above average'],
  W1: ['Me-too product', 'Some advantages', 'Unique and clearly superior'],
  W2: ['Small, shrinking or price-driven', 'Moderate', 'Large, growing, strong need'],
  W3: ['New to us', 'Some fit', 'Uses our skills and resources'],
  W4: ['No economic benefit', 'Some savings', 'Large savings for customers'],
  W5: ['New market and technology', 'One of them familiar', 'Familiar market and technology'],
  W6: ['Large technical gap', 'Moderate gap', 'Small gap, well within reach'],
};
