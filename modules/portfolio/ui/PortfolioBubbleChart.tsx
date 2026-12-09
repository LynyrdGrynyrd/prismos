'use client';

import { memo, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Download } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
  usePlotArea,
  useXAxisScale,
} from 'recharts';
import { generateBubbleChartData } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, formatCurrencyTick, formatResources, labelize } from '@/shared/lib/format-utils';
import { isActiveProject } from '@/modules/projects/model';
import { PS_DISCLAIMER, PS_PRISM_LABEL } from '@/modules/prism/model';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import type { StatusTone } from '@/shared/components/StatusBadge';

/**
 * Portfolio risk-reward bubble chart — Recharts ScatterChart.
 *   X = Ps (%), from the latest PRISM evaluation
 *   Y = ECV ($)
 *   Bubble area = resourcesRemaining
 *   Bubble color = gray, unless the status needs attention
 *   Reference lines at Ps 50% and ECV 0
 *
 * Quadrants (Cooper, Edgett & Kleinschmidt): Pearls = high Ps, high ECV;
 * Oysters = low Ps, high ECV; Bread & Butter = high Ps, low ECV;
 * White Elephants = low Ps, low ECV.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (risk-reward bubble diagram)
 * @see docs/research/06-dataviz-best-practices.md — Schwabish gray-first, direct labels
 */

type Quadrant = 'Pearl' | 'Oyster' | 'Bread & Butter' | 'White Elephant';

/** High probability is Ps ≥ 50%; high reward is a positive ECV, the lines the chart draws. */
function quadrantOf(ps: number, ecv: number): Quadrant {
  if (ps >= 50) return ecv > 0 ? 'Pearl' : 'Bread & Butter';
  return ecv > 0 ? 'Oyster' : 'White Elephant';
}

/** Gray first: only the tones that need attention take a color, the badge's tone for the status. */
const TONE_FILL: Partial<Record<StatusTone, string>> = {
  warning: 'var(--viz-warning)',
  danger: 'var(--viz-critical)',
};

function statusFill(status: PrismProject['status']): string {
  return TONE_FILL[PROJECT_STATUS_TONE[status]] ?? 'var(--viz-context)';
}

/** Average glyph width of 11px Inter at weight 500, to tell whether a name fits. */
const NAME_CHAR_PX = 6.3;

/**
 * One line beside a bubble: right of it if the name fits in the plot, else left,
 * else cut to the wider side with an ellipsis (the table and the hover title keep
 * the full name). Needs the plot area, so it renders inside the chart.
 */
function BubbleName({ x, y, width, name }: { x: number; y: number; width: number; name: string }) {
  const plot = usePlotArea();
  const r = width / 2;
  const cx = x + r;
  const rightRoom = plot ? plot.x + plot.width - (cx + r + 4) : Number.POSITIVE_INFINITY;
  const leftRoom = plot ? cx - r - 4 - plot.x : 0;
  const needed = name.length * NAME_CHAR_PX;
  const left = needed > rightRoom && leftRoom > rightRoom;
  const room = left ? leftRoom : rightRoom;
  const fits = Math.floor(room / NAME_CHAR_PX);
  const text = needed <= room ? name : fits >= 6 ? `${name.slice(0, fits - 1).trimEnd()}…` : null;
  if (!text) return null;
  return (
    <text
      x={left ? cx - r - 4 : cx + r + 4}
      y={y + r}
      textAnchor={left ? 'end' : 'start'}
      dominantBaseline="central"
      fontSize={11}
      fontWeight={500}
      fill="var(--color-foreground)"
    >
      {text !== name && <title>{name}</title>}
      {text}
    </text>
  );
}

/**
 * Cooper's quadrant names, just inside the plot's top and bottom edges so they
 * clear the ECV 0 line. A chart child reads the plot through hooks (Recharts 3);
 * the old `Customized` wrapper no longer passes axis maps. The plot area, not
 * the Y domain hook, gives the edges: that hook returns the domain before
 * Recharts rounds it out to nice ticks.
 */
function QuadrantLabels() {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot) return null;

  const xRight = Number(xScale(50)) + 8;
  const xLeft = plot.x + 8;
  const yTop = plot.y + 14;
  const yBottom = plot.y + plot.height - 6;
  const style = { fontSize: 11, fill: 'var(--color-muted-foreground)', fontStyle: 'italic' as const };

  return (
    <g>
      <text x={xRight} y={yTop} textAnchor="start" {...style}>Pearls</text>
      <text x={xLeft} y={yTop} textAnchor="start" {...style}>Oysters</text>
      <text x={xRight} y={yBottom} textAnchor="start" {...style}>Bread &amp; Butter</text>
      <text x={xLeft} y={yBottom} textAnchor="start" {...style}>White Elephants</text>
    </g>
  );
}

/**
 * The chart paints with CSS variables, which an SVG drawn as an image cannot
 * resolve. Copy each element's computed paint onto the clone before export.
 */
function inlinePaint(source: SVGSVGElement): SVGSVGElement {
  const clone = source.cloneNode(true) as SVGSVGElement;
  const from = [source, ...source.querySelectorAll('*')];
  const to = [clone, ...clone.querySelectorAll('*')];
  from.forEach((el, i) => {
    const target = to[i];
    if (!(target instanceof SVGElement)) return;
    const computed = getComputedStyle(el);
    target.style.fill = computed.fill;
    target.style.stroke = computed.stroke;
    target.style.fontFamily = computed.fontFamily;
  });
  return clone;
}

interface PortfolioBubbleChartProps {
  filterType?: string | null;
  projects: PrismProject[];
}

export const PortfolioBubbleChart = memo(function PortfolioBubbleChart({
  filterType,
  projects,
}: PortfolioBubbleChartProps) {
  const router = useRouter();
  const chartRef = useRef<HTMLDivElement>(null);

  const filteredProjects = useMemo(
    () =>
      filterType
        ? projects.filter(
            (p) => p.innovationType.toLowerCase() === filterType.toLowerCase(),
          )
        : projects,
    [projects, filterType],
  );

  const handleExportPng = useCallback(() => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(inlinePaint(svg));
    const background = getComputedStyle(document.documentElement).getPropertyValue('--color-card');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      if (ctx) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      }
      const link = document.createElement('a');
      link.download = 'prismos-portfolio-chart.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  }, []);

  const bubbleData = useMemo(
    () =>
      generateBubbleChartData(filteredProjects).map((d) => ({
        ...d,
        fill: statusFill(d.status),
        quadrant: quadrantOf(d.x, d.y),
      })),
    [filteredProjects],
  );

  const handleClick = useCallback(
    (data: { id?: string; name?: string }) => {
      if (data?.id) {
        router.push(`/pipeline?project=${data.id}`);
      }
    },
    [router],
  );

  // Legend lists only the statuses on the chart, in the order they first appear.
  const legendItems = useMemo(() => {
    const seen = new Map<string, string>();
    for (const d of bubbleData) {
      if (!seen.has(d.status)) seen.set(d.status, d.fill);
    }
    return Array.from(seen, ([status, fill]) => ({ label: labelize(status), fill }));
  }, [bubbleData]);

  const notPlotted = filteredProjects.filter(isActiveProject).length - bubbleData.length;
  const pearls = bubbleData.filter((d) => d.quadrant === 'Pearl').length;
  const title =
    bubbleData.length === 0
      ? 'No Scored Projects to Map'
      : `${pearls} of ${bubbleData.length} Projects ${pearls === 1 ? 'Is a Pearl' : 'Are Pearls'}`;

  return (
    <ChartFrame
      title={title}
      subtitle="Bubble area: resources remaining"
      actions={
        <Button variant="ghost" size="sm" onClick={handleExportPng}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Export PNG
        </Button>
      }
      table={{
        columns: [
          { label: 'Project' },
          { label: 'Quadrant' },
          { label: PS_PRISM_LABEL, numeric: true },
          { label: 'ECV', numeric: true },
          { label: 'Resources remaining', numeric: true },
          { label: 'Status' },
        ],
        rows: bubbleData.map((d) => [
          d.name,
          d.quadrant,
          `${d.x.toFixed(0)}%`,
          formatCurrencyShort(d.y),
          formatResources(d.size, d.resourcesUnit),
          labelize(d.status),
        ]),
      }}
      notes={
        <>
          {notPlotted > 0 &&
            `${notPlotted} active ${notPlotted === 1 ? 'project' : 'projects'} without a PRISM score or ECV ${notPlotted === 1 ? 'is' : 'are'} not plotted. `}
          {PS_DISCLAIMER}
        </>
      }
    >
      <div ref={chartRef}>
        <ResponsiveContainer width="100%" height={400}>
          <ScatterChart margin={{ top: 16, right: 24, bottom: 32, left: 16 }}>
            <XAxis
              type="number"
              dataKey="x"
              name={PS_PRISM_LABEL}
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              stroke="var(--viz-axis)"
              tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
              tickFormatter={(v: number) => `${v}%`}
              label={{
                value: `${PS_PRISM_LABEL}, %`,
                position: 'insideBottom',
                offset: -20,
                style: { fontSize: 11, fill: 'var(--color-muted-foreground)' },
              }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="ECV"
              domain={['auto', 'auto']}
              stroke="var(--viz-axis)"
              tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
              tickFormatter={formatCurrencyTick}
              label={{
                value: 'ECV ($)',
                angle: -90,
                position: 'insideLeft',
                offset: 0,
                style: { fontSize: 11, fill: 'var(--color-muted-foreground)' },
              }}
            />
            <ZAxis
              type="number"
              dataKey="size"
              range={[60, 600]}
              name="Resources Remaining"
            />

            <ReferenceLine
              x={50}
              stroke="var(--viz-axis)"
              strokeDasharray="4 4"
            />
            {/* extendDomain keeps ECV 0 on the chart when every ECV is positive. */}
            <ReferenceLine
              y={0}
              stroke="var(--viz-axis)"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
            />

            <QuadrantLabels />

            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.[0]) return null;
                const d = payload[0].payload as (typeof bubbleData)[number];
                return (
                  <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
                    <p className="font-semibold">{d.name}</p>
                    <p>{d.quadrant}</p>
                    <p>{PS_PRISM_LABEL}: {d.x.toFixed(0)}%</p>
                    <p>PRISM score: {d.prismScore.toFixed(1)}</p>
                    <p>ECV: {formatCurrencyShort(d.y)}</p>
                    <p>Resources: {formatResources(d.size, d.resourcesUnit)}</p>
                    <p>Status: {labelize(d.status)}</p>
                    <p className="capitalize">Type: {d.innovationType}</p>
                    <p className="capitalize">Stage: {d.stage.replace('-', ' ')}</p>
                  </div>
                );
              }}
            />

            {/* No entry animation: labels and the PNG export appear with the bubbles. */}
            <Scatter
              data={bubbleData}
              isAnimationActive={false}
              onClick={(entry) => handleClick(entry as { id?: string; name?: string })}
              style={{ cursor: 'pointer' }}
            >
              {bubbleData.map((d) => (
                <Cell
                  key={d.id}
                  fill={d.fill}
                  fillOpacity={0.8}
                  stroke="var(--color-card)"
                  strokeWidth={2}
                />
              ))}
              <LabelList
                dataKey="name"
                content={({ x, y, width, value }) => (
                  <BubbleName x={Number(x)} y={Number(y)} width={Number(width)} name={String(value)} />
                )}
              />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* One status needs no legend: every bubble is the same gray. */}
      {legendItems.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-xs" aria-label="Status">
          {legendItems.map(({ label, fill }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: fill }}
                aria-hidden="true"
              />
              {label}
            </li>
          ))}
        </ul>
      )}
    </ChartFrame>
  );
});
