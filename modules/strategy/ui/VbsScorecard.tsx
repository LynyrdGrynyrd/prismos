'use client';

import { useStore } from '@/composition/store';
import { AI_ADOPTION_NO_ECV, deriveFinancials, isActiveProject, isProductProject, reviewedGate, type PrismProject } from '@/modules/projects/model';
import { VBS_FACTORS, vbsBand, vbsFactorScore, vbsTotal, type VbsBand, type VbsItemId } from '@/modules/strategy/model';
import { CITATIONS } from '@/shared/components/CitationLink';
import type { StatusTone } from '@/shared/components/StatusBadge';
import { NO_VALUE, formatCurrencyShort } from '@/shared/lib/format-utils';
import { ScorecardPanel, type ScorecardDefinition } from './ScorecardPanel';
import { VBS_ANCHORS } from './vbs-anchors';

/** Each band as a status: a color, an icon and a word; the card states no go or kill. */
const BANDS: Record<VbsBand, { label: string; tone: StatusTone }> = {
  'below-60': { label: 'Below 60', tone: 'warning' },
  '60-65': { label: '60–65', tone: 'neutral' },
  '65-plus': { label: '65 or above', tone: 'success' },
};

const VBS: ScorecardDefinition = {
  kind: 'vbs-2023',
  title: 'Value-Based Scorecard',
  idPrefix: 'vbs',
  citations: CITATIONS.vbs,
  sections: VBS_FACTORS.map((factor) => ({
    id: factor.id,
    name: factor.name,
    items: factor.items.map((item) => ({ id: item.id, name: item.name, anchors: VBS_ANCHORS[item.id] })),
  })),
  total: vbsTotal,
  band: (total) => BANDS[vbsBand(total)],
  factors: (means) => VBS_FACTORS.map((factor) => ({ name: factor.name, value: vbsFactorScore(factor.id, means) })),
};

/** The ECV and PI at the gate under review, with the mean PI of active projects in the same resource unit, beside R1 and R2. */
function useReferenceFigures(project: PrismProject, gate: number): Partial<Record<VbsItemId, string>> {
  const projects = useStore((s) => s.prismProjects);
  const own = deriveFinancials(project, gate);
  // An AI-adoption peer has no PI, so the mean is of product projects (S-12).
  const peers = projects
    .filter(isActiveProject)
    .map((p) => deriveFinancials(p, reviewedGate(p)))
    .filter((f) => f.resourcesRemainingUnit === own.resourcesRemainingUnit && f.productivityIndex !== undefined);
  const meanPi = peers.length === 0 ? null : peers.reduce((sum, f) => sum + f.productivityIndex!, 0) / peers.length;
  if (!isProductProject(project)) return { R1: AI_ADOPTION_NO_ECV, R2: AI_ADOPTION_NO_ECV };
  return {
    R1: `Gate ${gate} ECV ${own.ecv === null ? NO_VALUE : formatCurrencyShort(own.ecv)}`,
    R2: `PI ${own.productivityIndex === undefined ? NO_VALUE : own.productivityIndex.toFixed(2)} · active mean ${meanPi === null ? NO_VALUE : meanPi.toFixed(2)}`,
  };
}

/**
 * The Value-Based Scorecard for the gate a project's review decides (S-09), the gate its one-pager
 * shows: raters score ten items 0-10, and the results read the gatekeepers' mean. Kept apart from
 * PRISM: it never feeds Ps, ECV or PI.
 *
 * @see Cooper & Sommer (2023), IEEE EMR 51(1), Table 2.
 */
export function VbsScorecard({ project }: { project: PrismProject }) {
  const references = useReferenceFigures(project, reviewedGate(project));
  return <ScorecardPanel project={project} definition={VBS} references={references} />;
}
