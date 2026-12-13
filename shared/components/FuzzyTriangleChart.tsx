import { formatCurrency, formatCurrencyCompact } from '@/shared/lib/format-utils';
import { ChartFrame } from './ChartFrame';

const W = 300;
const H = 100;
const PAD = 20;
const APEX_Y = 12;
const BASE_Y = H - 10;
const LABEL_ROOM = 36;

type Point = [number, number];
const toPolyStr = (pts: Point[]) => pts.map(([x, y]) => `${x},${y}`).join(' ');

export interface FuzzyTriangleChartProps {
  pessimistic: number;
  mostLikely: number;
  optimistic: number;
  /** Share of the triangle's area above $0: calculateFuzzyPayoff's positiveAreaFraction. */
  share: number;
}

/** The chart's finding: the share of the pay-off area above $0, held to 1-99% unless the whole range sits on one side. */
function shareTitle(share: number): string {
  if (share >= 1) return 'The Whole Pay-Off Range Is Above $0';
  if (share <= 0) return 'The Whole Pay-Off Range Is at or Below $0';
  return `${Math.min(99, Math.max(1, Math.round(share * 100)))}% of the Pay-Off Area Is Above $0`;
}

/**
 * The fuzzy pay-off triangle: pessimistic, most-likely and optimistic NPV,
 * split at $0. The area above $0 carries the color; the title states its share.
 * Callers render it only for valid inputs (pessimistic ≤ most likely ≤ optimistic,
 * pessimistic < optimistic).
 *
 * @see Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." JAMS Article 238196.
 */
export function FuzzyTriangleChart({ pessimistic, mostLikely, optimistic, share }: FuzzyTriangleChartProps) {
  const range = optimistic - pessimistic || 1;
  const toX = (v: number) => PAD + ((v - pessimistic) / range) * (W - 2 * PAD);
  const peakX = toX(mostLikely);
  const leftX = PAD;
  const rightX = W - PAD;
  const zeroX = Math.max(leftX, Math.min(rightX, toX(0)));

  const positive: Point[] = [];
  if (zeroX < rightX) {
    if (zeroX <= leftX) {
      positive.push([leftX, BASE_Y], [peakX, APEX_Y], [rightX, BASE_Y]);
    } else if (zeroX <= peakX) {
      const t = (zeroX - leftX) / (peakX - leftX);
      positive.push([zeroX, BASE_Y - t * (BASE_Y - APEX_Y)], [peakX, APEX_Y], [rightX, BASE_Y], [zeroX, BASE_Y]);
    } else {
      const t = (zeroX - peakX) / (rightX - peakX);
      positive.push([zeroX, APEX_Y + t * (BASE_Y - APEX_Y)], [rightX, BASE_Y], [zeroX, BASE_Y]);
    }
  }

  const negative: Point[] = [];
  if (zeroX > leftX) {
    if (zeroX >= rightX) {
      negative.push([leftX, BASE_Y], [peakX, APEX_Y], [rightX, BASE_Y]);
    } else if (zeroX <= peakX) {
      const t = (zeroX - leftX) / (peakX - leftX);
      negative.push([leftX, BASE_Y], [zeroX, BASE_Y - t * (BASE_Y - APEX_Y)], [zeroX, BASE_Y]);
    } else {
      const t = (zeroX - peakX) / (rightX - peakX);
      negative.push([leftX, BASE_Y], [peakX, APEX_Y], [zeroX, APEX_Y + t * (BASE_Y - APEX_Y)], [zeroX, BASE_Y]);
    }
  }

  // "$0" goes under the base, or above the line when an end label is too close.
  const zeroInside = zeroX > leftX && zeroX < rightX;
  const zeroLabelBelow = zeroX - leftX > LABEL_ROOM && rightX - zeroX > LABEL_ROOM;
  const zeroLabelAbove = !zeroLabelBelow && Math.abs(zeroX - peakX) > LABEL_ROOM;

  return (
    <ChartFrame
      title={shareTitle(share)}
      subtitle="NPV pay-off, pessimistic to optimistic ($)"
      table={{
        columns: [{ label: 'Scenario' }, { label: 'NPV', numeric: true }],
        rows: [
          ['Pessimistic', formatCurrency(pessimistic)],
          ['Most likely', formatCurrency(mostLikely)],
          ['Optimistic', formatCurrency(optimistic)],
        ],
      }}
    >
      <svg viewBox={`-20 -10 ${W + 40} ${H + 24}`} className="mx-auto w-full max-w-lg" aria-hidden="true">
        {negative.length > 0 && <polygon points={toPolyStr(negative)} fill="var(--viz-context)" />}
        {positive.length > 0 && <polygon points={toPolyStr(positive)} fill="var(--viz-emphasis)" />}
        <line x1={leftX} y1={BASE_Y} x2={rightX} y2={BASE_Y} stroke="var(--viz-axis)" strokeWidth={1} />
        {zeroInside && (
          <line
            x1={zeroX}
            y1={APEX_Y - 4}
            x2={zeroX}
            y2={BASE_Y + 2}
            stroke="var(--color-foreground)"
            strokeDasharray="3 2"
            strokeWidth={1}
          />
        )}
        {zeroInside && (zeroLabelBelow || zeroLabelAbove) && (
          <text
            x={zeroX}
            y={zeroLabelBelow ? BASE_Y + 14 : APEX_Y - 6}
            fontSize={10}
            textAnchor="middle"
            fill="var(--color-foreground)"
          >
            $0
          </text>
        )}
        <text x={leftX} y={BASE_Y + 14} fontSize={10} textAnchor="middle" fill="var(--color-foreground)">
          {formatCurrencyCompact(pessimistic)}
        </text>
        <text x={peakX} y={APEX_Y - 4} fontSize={10} textAnchor="middle" fill="var(--color-foreground)">
          {formatCurrencyCompact(mostLikely)}
        </text>
        <text x={rightX} y={BASE_Y + 14} fontSize={10} textAnchor="middle" fill="var(--color-foreground)">
          {formatCurrencyCompact(optimistic)}
        </text>
      </svg>
    </ChartFrame>
  );
}
