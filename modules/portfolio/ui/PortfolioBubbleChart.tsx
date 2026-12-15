'use client';

import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { generateBubbleChartData } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, formatCurrencyTick, formatResources, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { isActiveProject, isProductProject } from '@/modules/projects/model';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { linearScale, roundStep, ticksWithin } from '@/shared/components/charts/scale';
import type { PrismProject } from '@/modules/projects/model';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import { StatusBadge, type StatusTone } from '@/shared/components/StatusBadge';
import { LABEL_CHAR_PX, placeBubbleLabels } from './place-bubble-labels';

/**
 * Portfolio risk-reward bubble chart, drawn in SVG with the page (U-31).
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

const HEIGHT = 400;
/** Shorter on paper, so the dashboard prints on two pages; the svg's `print:h-[300px]` matches it. */
const PRINT_HEIGHT = 300;
/** Room for the ECV ticks and title on the left, the Ps ticks and title below. */
const MARGIN = { top: 16, right: 24, bottom: 48, left: 72 };
/** The width drawn before the first measure, and in tests, where nothing has a width. */
const FALLBACK_WIDTH = 640;
const PS_TICKS = [0, 25, 50, 75, 100];
const AXIS_TEXT = { fontSize: 11, fill: 'var(--color-muted-foreground)' };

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
  // The page sizes the chart by CSS; an image needs its size in pixels.
  const { width, height } = source.viewBox.baseVal;
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  return clone;
}

interface PortfolioBubbleChartProps {
  projects: PrismProject[];
}

export const PortfolioBubbleChart = memo(function PortfolioBubbleChart({
  projects,
}: PortfolioBubbleChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const [{ width, height }, setSize] = useState({ width: FALLBACK_WIDTH, height: HEIGHT });
  // The bubbles under the pointer and with keyboard focus, kept apart so a pointer leaving one
  // bubble never hides the focus on another. Focus wins the details.
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  // Draw at the container's width so text stays 11px. The first measure lands while the ref
  // attaches, before the browser paints; the observer follows later resizes.
  const measure = useCallback((el: HTMLDivElement | null) => {
    chartRef.current = el;
    if (!el) return;
    const print = matchMedia('print');
    const fit = () => {
      if (el.clientWidth > 0) setSize({ width: el.clientWidth, height: print.matches ? PRINT_HEIGHT : HEIGHT });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    // Print lays the page out at paper width with no resize event; redraw before it prints, and after.
    const refit = () => flushSync(fit);
    print.addEventListener('change', refit);
    return () => {
      observer.disconnect();
      print.removeEventListener('change', refit);
    };
  }, []);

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
    const points = generateBubbleChartData(projects);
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
  }, [projects]);

  // ECV runs over round ticks that always take in $0, so the reward line is on the chart.
  // Layout depends on the data and the size, not on hover or focus.
  const { plot, xAt, yAt, ecvTicks, bubbles, quadrantNames, labels } = useMemo(() => {
    const plot = { left: MARGIN.left, right: width - MARGIN.right, top: MARGIN.top, bottom: height - MARGIN.bottom };
    const lowest = Math.min(0, ...bubbleData.map((d) => d.y));
    const highest = Math.max(0, ...bubbleData.map((d) => d.y));
    // Every ECV at $0 still gets an axis one step tall.
    const top = highest > lowest ? highest : lowest + 1;
    const step = roundStep(lowest, top);
    const ecvDomain = [Math.floor(lowest / step) * step, Math.ceil(top / step) * step] as const;
    const xAt = linearScale([0, 100], [plot.left, plot.right]);
    const yAt = linearScale(ecvDomain, [plot.bottom, plot.top]);
    const bubbles = bubbleData.map((d) => ({ ...d, cx: xAt(d.x), cy: yAt(d.y) }));

    // Cooper's quadrant names, left-aligned just inside the plot's top and bottom edges. A name too
    // wide for its half of a narrow plot is left off; the details and the table still give the quadrant.
    const quadrantNames = [
      { text: 'Pearls', x: xAt(50) + 8, y: plot.top + 14, end: plot.right },
      { text: 'Oysters', x: plot.left + 8, y: plot.top + 14, end: xAt(50) },
      { text: 'Bread & Butter', x: xAt(50) + 8, y: plot.bottom - 6, end: plot.right },
      { text: 'White Elephants', x: plot.left + 8, y: plot.bottom - 6, end: xAt(50) },
    ].filter(({ text, x, end }) => x + text.length * LABEL_CHAR_PX <= end - 4);
    const labels = placeBubbleLabels(
      bubbles.map((b) => ({ id: b.id, cx: b.cx, cy: b.cy, r: b.r, text: b.name, ...(b.flag && { status: b.flag }) })),
      plot,
      quadrantNames.map(({ text, x, y }) => ({ left: x, right: x + text.length * LABEL_CHAR_PX, top: y - 11, bottom: y + 3 })),
    );
    return { plot, xAt, yAt, ecvTicks: ticksWithin(ecvDomain[0], ecvDomain[1], step), bubbles, quadrantNames, labels };
  }, [bubbleData, width, height]);
  const shown = bubbles.find((b) => b.id === (focused ?? hovered));

  // Legend lists only the statuses on the chart, in the order they first appear.
  const legendItems = useMemo(() => {
    const seen = new Map<PrismProject['status'], string>();
    for (const d of bubbleData) {
      if (!seen.has(d.status)) seen.set(d.status, d.fill);
    }
    return Array.from(seen, ([status, fill]) => ({ status, fill }));
  }, [bubbleData]);

  // Named, not only counted (UX review, 2026-12-15).
  const plotted = new Set(bubbleData.map((d) => d.id));
  const notPlotted = projects.filter((p) => isActiveProject(p) && isProductProject(p) && !plotted.has(p.id)).map((p) => p.name);
  const piOf = new Map(projects.map((p) => [p.id, p.financials.productivityIndex]));
  const aiNote = aiAdoptionNote(activeAiAdoptionCount(projects));
  const pearls = bubbleData.filter((d) => d.quadrant === 'Pearl').length;
  let title = `${pearls} of ${bubbleData.length} Projects ${pearls === 1 ? 'Is a Pearl' : 'Are Pearls'}`;
  if (bubbleData.length === 0) title = 'No Scored Projects to Map';
  // One project on the map: name it, not "1 of 1 Projects" (A-38).
  else if (bubbleData.length === 1) title = `${bubbleData[0]!.name} ${pearls === 1 ? 'Is a Pearl' : 'Is Not a Pearl'}`;
  const notes = (
    <>
      {notPlotted.length > 0 &&
        `${notPlotted.length} active ${notPlotted.length === 1 ? 'project' : 'projects'} without a PRISM score or ECV ${notPlotted.length === 1 ? 'is' : 'are'} not plotted: ${notPlotted.join(', ')}. `}
      {aiNote && `${aiNote} `}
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
          { label: 'PI', numeric: true },
          { label: 'Resources remaining', numeric: true },
          { label: 'Status' },
        ],
        rows: bubbleData.map((d) => [
          d.name,
          d.quadrant,
          formatPs(d.x),
          formatCurrencyShort(d.y),
          piOf.get(d.id)?.toFixed(2) ?? NO_VALUE,
          formatResources(d.size, d.resourcesUnit),
          labelize(d.status),
        ]),
      }}
      notes={notes}
    >
      <div ref={measure} className="relative">
        {/* The viewBox is the drawn size, so export scales the chart whole. Chrome counts printed pages
            before the print redraw runs, so the print height is CSS too. */}
        <svg role="group" aria-label={title} viewBox={`0 0 ${width} ${height}`} height={height} className="block w-full print:h-[300px]">
          {/* Ps axis: 0-100% below the plot, with its title. */}
          <line x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} stroke="var(--viz-axis)" />
          {PS_TICKS.map((tick) => (
            <text key={tick} x={xAt(tick)} y={plot.bottom + 8} textAnchor="middle" dominantBaseline="hanging" {...AXIS_TEXT}>
              {tick}%
            </text>
          ))}
          <text x={(plot.left + plot.right) / 2} y={height - 6} textAnchor="middle" {...AXIS_TEXT}>
            {PS_PRISM_LABEL}, %
          </text>

          {/* ECV axis: round dollar ticks left of the plot, with its title. */}
          <line x1={plot.left} x2={plot.left} y1={plot.top} y2={plot.bottom} stroke="var(--viz-axis)" />
          {ecvTicks.map((tick) => (
            <text key={tick} x={plot.left - 6} y={yAt(tick)} textAnchor="end" dominantBaseline="central" {...AXIS_TEXT}>
              {formatCurrencyTick(tick)}
            </text>
          ))}
          <text transform={`translate(14 ${(plot.top + plot.bottom) / 2}) rotate(-90)`} textAnchor="middle" {...AXIS_TEXT}>
            ECV ($)
          </text>

          {/* The quadrant lines: Ps 50% and ECV $0. */}
          <line x1={xAt(50)} x2={xAt(50)} y1={plot.top} y2={plot.bottom} stroke="var(--viz-axis)" strokeDasharray="4 4" />
          <line x1={plot.left} x2={plot.right} y1={yAt(0)} y2={yAt(0)} stroke="var(--viz-axis)" strokeDasharray="4 4" />

          <g className="pointer-events-none">
            {quadrantNames.map(({ text, x, y }) => (
              <text key={text} x={x} y={y} fontSize={11} fontStyle="italic" fill="var(--color-muted-foreground)">
                {text}
              </text>
            ))}
          </g>

          {/* Each bubble opens its project; hover or focus shows its details. */}
          {bubbles.map((b) => (
            <Link
              key={b.id}
              href={`/pipeline/${b.id}`}
              prefetch={false}
              aria-label={`${b.name}, ${b.quadrant}${b.flag ? `, ${b.flag}` : ''}: ${PS_PRISM_LABEL} ${formatPs(b.x)}, ECV ${formatCurrencyShort(b.y)}`}
              className="cursor-pointer outline-hidden"
              onMouseEnter={() => setHovered(b.id)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setFocused(b.id)}
              onBlur={() => setFocused(null)}
            >
              <circle
                cx={b.cx}
                cy={b.cy}
                r={b.r}
                fill={b.fill}
                stroke={b.id === focused || b.id === hovered ? 'var(--color-foreground)' : 'var(--color-card)'}
                strokeWidth={2}
              />
            </Link>
          ))}

          <g className="pointer-events-none">
            {labels.map(({ id, text, x, y, anchor }) => (
              <text key={id} x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={11} fontWeight={500} fill="var(--color-foreground)">
                {text}
              </text>
            ))}
          </g>
        </svg>

        {shown && (
          // Above the bubble, or below it near the top; kept inside the chart's width.
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 w-44 rounded-md border bg-background px-3 py-2 text-xs shadow-md print:hidden"
            style={{
              left: `${(Math.min(Math.max(shown.cx, 88), width - 88) / width) * 100}%`,
              top: `${((shown.cy < height / 2 ? shown.cy + shown.r + 8 : shown.cy - shown.r - 8) / height) * 100}%`,
              transform: `translate(-50%, ${shown.cy < height / 2 ? '0' : '-100%'})`,
            }}
          >
            <p className="font-semibold">{shown.name}</p>
            <p>{shown.quadrant}</p>
            <p>{PS_PRISM_LABEL}: {formatPs(shown.x)}</p>
            <p>PRISM score: {shown.prismScore.toFixed(1)}</p>
            <p>ECV: {formatCurrencyShort(shown.y)}</p>
            <p>Resources: {formatResources(shown.size, shown.resourcesUnit)}</p>
            <p>Status: {labelize(shown.status)}</p>
            <p className="capitalize">Type: {shown.innovationType}</p>
            <p className="capitalize">Stage: {shown.stage.replace('-', ' ')}</p>
          </div>
        )}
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
