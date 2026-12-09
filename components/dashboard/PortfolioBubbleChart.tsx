'use client';

import { memo, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Cell,
  Customized,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { generateBubbleChartData } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';
import type { PrismProject } from '@/types/prism-project';

/**
 * Portfolio bubble chart — Recharts ScatterChart (Phase 1).
 *   X = PRISM total score (0-100)
 *   Y = ECV ($)
 *   Bubble size = resourcesRemaining
 *   Bubble color = innovationType
 *   Reference lines at Ps=50 and ECV=0
 *
 * @see Cooper, R.G. (2025). "Portfolio Bubble Charts." Research-Technology Management.
 * @see docs/research/06-dataviz-best-practices.md — Schwabish gray-first, direct labels
 */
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

  // Fixed status legend — shows all statuses with their signal colors
  const legendItems = [
    { type: 'Active', color: '#6B7280' },
    { type: 'On Hold', color: '#F59E0B' },
    { type: 'Red Flag', color: '#EF4444' },
    { type: 'Killed', color: '#9CA3AF' },
    { type: 'Completed', color: '#10B981' },
  ];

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
    let highScoreCount = 0;

    for (const d of bubbleData) {
      if (d.y < minY) minY = d.y;
      if (d.y > maxY) maxY = d.y;
      if (d.x >= 50) highScoreCount++;
    }

    return {
      headline: `${bubbleData.length} Projects — ${highScoreCount} Above Ps=50 Threshold`,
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
            name="PRISM Score"
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: tickColor }}
            label={{
              value: 'PRISM Score (0-100)',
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
              value: 'Ps=50',
              position: 'insideTopRight',
              style: { fontSize: 10, fill: gridColor },
            }}
          />
          <ReferenceLine
            y={0}
            stroke={gridColor}
            strokeDasharray="4 4"
          />

          {/* Cooper quadrant labels */}
          <Customized
            component={({
              xAxisMap,
              yAxisMap,
            }: {
              xAxisMap?: Record<string, { scale: (v: number) => number }>;
              yAxisMap?: Record<string, { scale: (v: number) => number }>;
            }) => {
              const xScale = xAxisMap?.[0]?.scale;
              const yScale = yAxisMap?.[0]?.scale;
              if (!xScale || !yScale) return null;

              const x50 = xScale(50);
              const xLeft = xScale(2);
              const yTop = yScale(yMax * 0.95);
              const yBottom = yScale(yMin * 0.95);

              const style = {
                fontSize: 11,
                fill: gridColor,
                fontStyle: 'italic' as const,
              };

              return (
                <g>
                  <text x={x50 + 8} y={yTop} textAnchor="start" {...style}>Pearls</text>
                  <text x={xLeft} y={yTop} textAnchor="start" {...style}>Bread &amp; Butter</text>
                  <text x={x50 + 8} y={yBottom} textAnchor="start" {...style}>Oysters</text>
                  <text x={xLeft} y={yBottom} textAnchor="start" {...style}>White Elephants</text>
                </g>
              );
            }}
          />

          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null;
              const d = payload[0].payload as (typeof bubbleData)[number];
              return (
                <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold">{d.name}</p>
                  <p>PRISM: {d.x.toFixed(1)}</p>
                  <p>ECV: {formatCurrencyShort(d.y)}</p>
                  <p>Resources: {formatCurrencyShort(d.size)}</p>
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
                className="inline-block h-3 w-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <span className="capitalize">{type}</span>
            </div>
          ))}
          <span className="text-muted-foreground">Bubble size: resources remaining</span>
        </div>
      )}
    </div>
  );
});
