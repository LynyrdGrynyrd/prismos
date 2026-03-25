'use client';

import { memo, useCallback, useMemo } from 'react';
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
} from 'recharts';
import { useStore } from '@/store';
import { generateBubbleChartData } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';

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
export const PortfolioBubbleChart = memo(function PortfolioBubbleChart() {
  const prismProjects = useStore((s) => s.prismProjects);

  const bubbleData = useMemo(
    () => generateBubbleChartData(prismProjects),
    [prismProjects],
  );

  const handleClick = useCallback(
    (data: { id?: string; name?: string }) => {
      if (data?.id) {
        // Phase 1: log; Phase 2: navigate to project detail
        console.log(`[PortfolioBubbleChart] Clicked project: ${data.name} (${data.id})`);
      }
    },
    [],
  );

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
      <p className="mb-3 text-sm font-semibold">{headline}</p>
      <ResponsiveContainer width="100%" height={400}>
        <ScatterChart margin={{ top: 16, right: 24, bottom: 32, left: 16 }}>
          <XAxis
            type="number"
            dataKey="x"
            name="PRISM Score"
            domain={[0, 100]}
            tick={{ fontSize: 11 }}
            label={{
              value: 'PRISM Score (0-100)',
              position: 'insideBottom',
              offset: -20,
              style: { fontSize: 11 },
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name="ECV"
            domain={[yMin, yMax]}
            tick={{ fontSize: 11 }}
            tickFormatter={(v: number) => formatCurrencyShort(v)}
            label={{
              value: 'ECV ($)',
              angle: -90,
              position: 'insideLeft',
              offset: 0,
              style: { fontSize: 11 },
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
            stroke="#9CA3AF"
            strokeDasharray="4 4"
            label={{
              value: 'Ps=50',
              position: 'insideTopRight',
              style: { fontSize: 10, fill: '#9CA3AF' },
            }}
          />
          <ReferenceLine
            y={0}
            stroke="#9CA3AF"
            strokeDasharray="4 4"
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
  );
});
