import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { labelize } from '@/shared/lib/format-utils';
import { riskBand, type ProjectRisk, type RiskLevel } from '@/modules/projects/model';

/** The status a risk's band reads as, with its icon. */
export const RISK_BAND_TONE: Record<RiskLevel, StatusTone> = { high: 'danger', medium: 'warning', low: 'neutral' };

/** A risk's band (likelihood × impact) as a badge: High, Medium or Low. */
export function RiskBandBadge({ risk }: { risk: Pick<ProjectRisk, 'likelihood' | 'impact'> }) {
  const band = riskBand(risk);
  return <StatusBadge tone={RISK_BAND_TONE[band]}>{labelize(band)}</StatusBadge>;
}
