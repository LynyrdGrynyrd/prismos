'use client';

import { memo, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Download } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  DefaultZIndexes,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZIndexLayer,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  type PlotArea,
  type ScaleFunction,
} from 'recharts';
import { generateBubbleChartData } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, formatCurrencyTick, formatResources, labelize } from '@/shared/lib/format-utils';
import { isActiveProject } from '@/modules/projects/model';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { LABEL_CHAR_PX, placeBubbleLabels } from './place-bubble-labels';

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

/** Bubble area runs from 60 to 600 px² as resources remaining run from 0 to the largest. */
const MIN_AREA = 60;
const MAX_AREA = 600;

/**
 * Cooper's quadrant names (left-aligned, y is the baseline), just inside the
 * plot's top and bottom edges so they clear the ECV 0 line. The plot area, not
 * the Y domain hook, gives the edges: that hook returns the domain before
 * Recharts rounds it out to nice ticks.
 */
function quadrantNames(xScale: ScaleFunction, plot: PlotArea) {
  const xRight = Number(xScale(50)) + 8;
  const xLeft = plot.x + 8;
  const yTop = plot.y + 14;
  const yBottom = plot.y + plot.height - 6;
  return [
    { text: 'Pearls', x: xRight, y: yTop },
    { text: 'Oysters', x: xLeft, y: yTop },
    { text: 'Bread & Butter', x: xRight, y: yBottom },
    { text: 'White Elephants', x: xLeft, y: yBottom },
  ];
}

/** A chart child reads the plot through hooks (Recharts 3); `Customized` no longer passes axis maps. */
function QuadrantLabels() {
  const xScale = useXAxisScale();
  const plot = usePlotArea();
  if (!xScale || !plot) return null;
  return (
    <g>
      {quadrantNames(xScale, plot).map(({ text, x, y }) => (
        <text key={text} x={x} y={y} textAnchor="start" fontSize={11} fontStyle="italic" fill="var(--color-muted-foreground)">
          {text}
        </text>
      ))}
    </g>
  );
}

/** Bubble names where `placeBubbleLabels` finds room, drawn above the bubbles. */
function BubbleLabels({ bubbles }: { bubbles: ReadonlyArray<{ id: string; x: number; y: number; r: number; name: string; flag: string | null }> }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  const plot = usePlotArea();
  if (!xScale || !yScale || !plot) return null;
  const labels = placeBubbleLabels(
    bubbles.map((b) => ({ id: b.id, cx: Number(xScale(b.x)), cy: Number(yScale(b.y)), r: b.r, text: b.name, ...(b.flag && { status: b.flag }) })),
    { left: plot.x, top: plot.y, right: plot.x + plot.width, bottom: plot.y + plot.height },
    quadrantNames(xScale, plot).map(({ text, x, y }) => ({ left: x, right: x + text.length * LABEL_CHAR_PX, top: y - 11, bottom: y + 3 })),
  );
  return (
    <ZIndexLayer zIndex={DefaultZIndexes.label}>
      {labels.map(({ id, text, x, y, anchor }) => (
        <text key={id} x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={11} fontWeight={500} fill="var(--color-foreground)">
          {text}
        </text>
      ))}
    </ZIndexLayer>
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

  const bubbleData = useMemo(() => {
    const points = generateBubbleChartData(filteredProjects);
    const maxSize = Math.max(0, ...points.map((d) => d.size));
    return points.map((d) => {
      // A colored bubble names its status too, so color is never the only cue.
      const toneFill = TONE_FILL[PROJECT_STATUS_TONE[d.status]];
      return {
        ...d,
        fill: toneFill ?? 'var(--viz-context)',
        flag: toneFill ? labelize(d.status) : null,
        r: Math.sqrt((MIN_AREA + (MAX_AREA - MIN_AREA) * (maxSize > 0 ? d.size / maxSize : 0)) / Math.PI),
        quadrant: quadrantOf(d.x, d.y),
      };
    });
  }, [filteredProjects]);

  const handleClick = useCallback(
    (data: { id?: string }) => {
      if (data?.id) router.push(`/pipeline/${data.id}`);
    },
    [router],
  );

  // Legend lists only the statuses on the chart, in the order they first appear.
  const legendItems = useMemo(() => {
    const seen = new Map<PrismProject['status'], string>();
    for (const d of bubbleData) {
      if (!seen.has(d.status)) seen.set(d.status, d.fill);
    }
    return Array.from(seen, ([status, fill]) => ({ status, fill }));
  }, [bubbleData]);

  const notPlotted = filteredProjects.filter(isActiveProject).length - bubbleData.length;
  const pearls = bubbleData.filter((d) => d.quadrant === 'Pearl').length;
  const title =
    bubbleData.length === 0
      ? 'No Scored Projects to Map'
      : `${pearls} of ${bubbleData.length} Projects ${pearls === 1 ? 'Is a Pearl' : 'Are Pearls'}`;
  const notes = (
    <>
      {notPlotted > 0 &&
        `${notPlotted} active ${notPlotted === 1 ? 'project' : 'projects'} without a PRISM score or ECV ${notPlotted === 1 ? 'is' : 'are'} not plotted. `}
      {PS_DISCLAIMER}
    </>
  );

  // Nothing to plot: the title and notes say why, with no empty axes, table or export.
  if (bubbleData.length === 0) return <ChartFrame title={title} notes={notes}>{null}</ChartFrame>;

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
          formatPs(d.x),
          formatCurrencyShort(d.y),
          formatResources(d.size, d.resourcesUnit),
          labelize(d.status),
        ]),
      }}
      notes={notes}
    >
      <div ref={chartRef}>
        <ResponsiveContainer width="100%" height={400}>
          <ScatterChart margin={{ top: 16, right: 24, bottom: 32, left: 16 }} aria-label={title}>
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
                    <p>{PS_PRISM_LABEL}: {formatPs(d.x)}</p>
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

            {/* No entry animation: labels and the PNG export appear with the bubbles. Each
                bubble draws its own radius, so the labels know where every bubble is. */}
            <Scatter
              data={bubbleData}
              isAnimationActive={false}
              onClick={(entry) => handleClick(entry as { id?: string })}
              style={{ cursor: 'pointer' }}
              shape={({ cx, cy, payload }: { cx: number | undefined; cy: number | undefined; payload?: (typeof bubbleData)[number] }) => (
                <circle cx={cx} cy={cy} r={payload?.r} fill={payload?.fill} fillOpacity={0.8} stroke="var(--color-card)" strokeWidth={2} />
              )}
            />
            <BubbleLabels bubbles={bubbleData} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* One status needs no legend: every bubble is the same gray. */}
      {legendItems.length > 1 && (
        <ul className="flex flex-wrap gap-4 text-xs" aria-label="Status">
          {legendItems.map(({ status, fill }) => (
            <li key={status} className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-full [print-color-adjust:exact]"
                style={{ backgroundColor: fill }}
                aria-hidden="true"
              />
              <StatusBadge tone={PROJECT_STATUS_TONE[status]}>{labelize(status)}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </ChartFrame>
  );
});
