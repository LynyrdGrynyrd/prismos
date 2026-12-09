import type { TechnologyNewness, MarketNewness } from '@/modules/projects/model';

export type RiskZone = 'low' | 'medium' | 'high' | 'very-high';

export interface NewnessMatrixCell {
  technologyNewness: TechnologyNewness;
  marketNewness: MarketNewness;
  riskZone: RiskZone;
  label: string;
}

export const NEWNESS_MATRIX: NewnessMatrixCell[] = [
  { technologyNewness: 'base', marketNewness: 'base', riskZone: 'low', label: 'Low Risk' },
  { technologyNewness: 'base', marketNewness: 'familiar', riskZone: 'low', label: 'Low Risk' },
  { technologyNewness: 'base', marketNewness: 'new', riskZone: 'medium', label: 'Medium Risk' },
  { technologyNewness: 'familiar', marketNewness: 'base', riskZone: 'low', label: 'Low Risk' },
  { technologyNewness: 'familiar', marketNewness: 'familiar', riskZone: 'medium', label: 'Medium Risk' },
  { technologyNewness: 'familiar', marketNewness: 'new', riskZone: 'high', label: 'High Risk' },
  { technologyNewness: 'new', marketNewness: 'base', riskZone: 'medium', label: 'Medium Risk' },
  { technologyNewness: 'new', marketNewness: 'familiar', riskZone: 'high', label: 'High Risk' },
  { technologyNewness: 'new', marketNewness: 'new', riskZone: 'very-high', label: 'Very High Risk' },
];

export function classifyRisk(tech: TechnologyNewness, market: MarketNewness): NewnessMatrixCell {
  return NEWNESS_MATRIX.find(c => c.technologyNewness === tech && c.marketNewness === market)!;
}
