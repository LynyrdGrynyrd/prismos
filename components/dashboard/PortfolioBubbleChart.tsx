'use client';

import { memo, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  useXAxisScale,
  useYAxisScale,
} from 'recharts';
import { generateBubbleChartData } from '@/lib/portfolio-analytics';
import { formatCurrencyShort, labelize } from '@/lib/format-utils';
import { isActiveProject } from '@/lib/project-lifecycle';
import { PS_DISCLAIMER } from '@/lib/prompt-generator';
import type { PrismProject } from '@/types/prism-project';

/**
 * Portfolio risk-reward bubble chart — Recharts ScatterChart.
 *   X = Ps (%), from the latest PRISM evaluation
 *   Y = ECV ($)
 *   Bubble size = resourcesRemaining
 *   Bubble color = status
 *   Reference lines at Ps 50% and ECV 0
 *
 * Quadrants (Cooper, Edgett & Kleinschmidt): Pearls = high Ps, high ECV;
 * Oysters = low Ps, high ECV; Bread & Butter = high Ps, low ECV;
 * White Elephants = low Ps, low ECV.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (risk-reward bubble diagram)
 * @see docs/research/06-dataviz-best-practices.md — Schwabish gray-first, direct labels
 */
/**
 * Cooper's quadrant names, drawn inside the plot. A chart child reads the axis
 * scales through hooks (Recharts 3); the old `Customized` wrapper no longer
 * passes axis maps, so the labels never rendered.
 */
function QuadrantLabels({ yMin, yMax, color }: { yMin: number; yMax: number; color: string }) {
  const xScale = useXAxisScale();
  const yScale = useYAxisScale();
  if (!xScale || !yScale) return null;

  const xRight = Number(xScale(50)) + 8;
  const xLeft = Number(xScale(2));
  const yTop = Number(yScale(yMax * 0.95));
  const yBottom = Number(yScale(yMin * 0.95));
  const style = { fontSize: 11, fill: color, fontStyle: 'italic' as const };

  return (
    <g>
      <text x={xRight} y={yTop} textAnchor="start" {...style}>Pearls</text>
      <text x={xLeft} y={yTop} textAnchor="start" {...style}>Oysters</text>
      <text x={xRight} y={yBottom} textAnchor="start" {...style}>Bread &amp; Butter</text>
      <text x={xLeft} y={yBottom} textAnchor="start" {...style}>White Elephants</text>
    </g>
  );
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
  const { resolvedTheme } = useTheme();
  const chartRef = useRef<HTMLDivElement>(null);
  const tickColor = resolvedTheme === 'dark' ? '#94a3b8' : '#374151';
  const gridColor = resolvedTheme === 'dark' ? '#334155' : '#9CA3AF';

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
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const link = document.createElement('a');
      link.download = 'prismos-portfolio-chart.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  }, []);

  const bubbleData = useMemo(
    () => generateBubbleChartData(filteredProjects),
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
      if (!seen.has(d.status)) seen.set(d.status, d.color);
    }
    return Array.from(seen, ([status, color]) => ({
      type: labelize(status),
      color,
    }));
  }, [bubbleData]);

  const notPlotted = filteredProjects.filter(isActiveProject).length - bubbleData.length;

  // Headline and Y-domain derived together to avoid three separate passes over bubbleData
  const { headline, yMin, yMax } = useMemo(() => {
    if (bubbleData.length === 0) {
      return {
        headline: 'No Active Projects to Chart',
        yMin: -500,
        yMax: 5000,
      };
    }

    let minY = Infinity;
    let maxY = -Infinity;
    let likelyCount = 0;

    for (const d of bubbleData) {
      if (d.y < minY) minY = d.y;
      if (d.y > maxY) maxY = d.y;
      if (d.x >= 50) likelyCount++;
    }

    return {
      headline: `${bubbleData.length} Projects — ${likelyCount} at Ps ≥ 50%`,
      yMin: Math.min(minY * 1.1, -200),
      yMax: maxY * 1.15,
    };
  }, [bubbleData]);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold">{headline}</p>
        <Button variant="ghost" size="sm" onClick={handleExportPng}>
          <Download className="mr-1.5 h-4 w-4" />
          Export PNG
        </Button>
      </div>
      <div ref={chartRef}>
      <ResponsiveContainer width="100%" height={400}>
        <ScatterChart margin={{ top: 16, right: 24, bottom: 32, left: 16 }}>
          <XAxis
            type="number"
            dataKey="x"
            name="Ps"
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: tickColor }}
            tickFormatter={(v: number) => `${v}%`}
            label={{
              value: 'Probability of success, Ps (%)',
              position: 'insideBottom',
              offset: -20,
              style: { fontSize: 11, fill: tickColor },
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="ECV"
            domain={[yMin, yMax]}
            tick={{ fontSize: 11, fill: tickColor }}
            tickFormatter={(v: number) => formatCurrencyShort(v)}
            label={{
              value: 'ECV ($)',
              angle: -90,
              position: 'insideLeft',
              offset: 0,
              style: { fontSize: 11, fill: tickColor },
            }}
          />
          <ZAxis
            type="number"
            dataKey="size"
            range={[60, 600]}
            name="Resources Remaining"
          />

          {/* Reference lines */}
          <ReferenceLine
            x={50}
            stroke={gridColor}
            strokeDasharray="4 4"
            label={{
              value: 'Ps 50%',
              position: 'insideTopRight',
              style: { fontSize: 10, fill: gridColor },
            }}
          />
          <ReferenceLine
            y={0}
            stroke={gridColor}
            strokeDasharray="4 4"
          />

          <QuadrantLabels yMin={yMin} yMax={yMax} color={gridColor} />

          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload as (typeof bubbleData)[number];
              return (
                <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold">{d.name}</p>
                  <p>Ps: {d.x.toFixed(0)}%</p>
                  <p>PRISM score: {d.prismScore.toFixed(1)}</p>
                  <p>ECV: {formatCurrencyShort(d.y)}</p>
                  <p>
                    Resources:{' '}
                    {d.resourcesUnit === 'person-days'
                      ? `${d.size.toLocaleString()} person-days`
                      : formatCurrencyShort(d.size)}
                  </p>
                  <p className="capitalize">Type: {d.innovationType}</p>
                  <p className="capitalize">Stage: {d.stage.replace('-', ' ')}</p>
                </div>
              );
            }}
          />

          <Scatter
            data={bubbleData}
            onClick={(entry) => handleClick(entry as { id?: string; name?: string })}
            style={{ cursor: 'pointer' }}
          >
            {bubbleData.map((d) => (
              <Cell key={d.id} fill={d.color} fillOpacity={0.75} />
            ))}
            <LabelList
              dataKey="name"
              position="top"
              style={{ fontSize: 10, fontWeight: 500 }}
              offset={8}
            />
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      </div>

      {/* Color legend */}
      {legendItems.length > 0 && (
        <div className="flex flex-wrap gap-4 mt-3 text-xs">
          {legendItems.map(({ type, color }) => (
            <div key={type} className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-full shrink-0"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span>{type}</span>
            </div>
          ))}
          <span className="text-muted-foreground">Bubble size: resources remaining</span>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {notPlotted > 0 &&
          `${notPlotted} active ${notPlotted === 1 ? 'project' : 'projects'} without a PRISM score or ECV ${notPlotted === 1 ? 'is' : 'are'} not plotted. `}
        {PS_DISCLAIMER}
      </p>
    </div>
  );
});
