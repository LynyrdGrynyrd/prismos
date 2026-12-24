'use client';

import { Fragment, memo, useCallback, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { generateBubbleChartData, quadrantOf, rewardLine } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort, formatCurrencyTick, formatResources, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { currentEvaluation, isActiveProject, isPrismComplete, isProductProject, LIKELY_PS, stageChanceAgainstPrism } from '@/modules/projects/model';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { linearScale, roundStep, ticksWithin } from '@/shared/components/charts/scale';
import type { PrismProject } from '@/modules/projects/model';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import type { StatusTone } from '@/shared/components/StatusBadge';
import { hitsCircle, LABEL_CHAR_PX, placeBubbleLabels } from './place-bubble-labels';
import { PAPER_WIDTH, usePrinting } from './use-printing';

/**
 * Portfolio risk-reward bubble chart, drawn in SVG with the page.
 *   X = Ps (%), from the latest PRISM evaluation
 *   Y = what the project is worth if it succeeds: its payoff less the costs still ahead, not weighed by risk
 *   Bubble area = resourcesRemaining
 *   Bubble color = gray, unless the status needs attention
 *   Lines at Ps 50% and at the portfolio's median reward (`rewardLine`)
 *
 * Quadrants (Cooper, Edgett & Kleinschmidt), from `quadrantOf`: Pearls = likely, high reward;
 * Oysters = unlikely, high reward; Bread & Butter = likely, low reward; White Elephants = unlikely,
 * low reward. A project with a negative ECV has none of the four names.
 *
 * @see Cooper, R.G., Edgett, S.J., Kleinschmidt, E.J. (2001). "Portfolio Management for New Products." Basic Books, 2nd ed. (risk-reward bubble diagram)
 * @see docs/research/06-dataviz-best-practices.md — Schwabish gray-first, direct labels
 */

/** Said in place of a quadrant for a project that loses value on average. */
const LOSES_VALUE = 'Negative ECV';

/** Gray first: only the tones that need attention take a color, the badge's tone for the status. */
const TONE_FILL: Partial<Record<StatusTone, string>> = {
  warning: 'var(--viz-warning)',
  danger: 'var(--viz-critical)',
};

/** Bubble area runs from 60 to 600 px² as resources remaining run from 0 to the largest. */
const MIN_AREA = 60;
const MAX_AREA = 600;

const HEIGHT = 400;
/** Shorter on paper; the svg's `print:h-[300px]` matches it. */
const PRINT_HEIGHT = 300;
/** Room for the reward ticks and title on the left, the Ps ticks and title below. */
const MARGIN = { top: 16, right: 24, bottom: 48, left: 72 };
/** The width drawn before the first measure, and in tests, where nothing has a width. */
const FALLBACK_WIDTH = 640;
const PS_TICKS = [0, 25, 50, 75, 100];
const AXIS_TEXT = { fontSize: 11, fill: 'var(--color-muted-foreground)' };
/** The exported picture's name key: a line per name under the plot. */
const KEY_LINE = 16;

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

const REWARD_LABEL = 'Value if it succeeds';

/** What the reward line says of itself on the chart. */
function lineLabel(line: number): string {
  return `Median ${formatCurrencyShort(line)}`;
}

/** How many missing projects are named; mapping one brings the next. */
const NAMED = 5;

/** The first projects the map is missing, each a link to the page that takes what it lacks. */
function NotPlotted({ projects }: { projects: PrismProject[] }) {
  const more = projects.length - NAMED;
  return (
    <>
      {projects.slice(0, NAMED).map((project, i) => {
        const calculations = currentEvaluation(project)?.calculations;
        const lacks = calculations && isPrismComplete(calculations) ? 'financials' : 'prism';
        return (
          <Fragment key={project.id}>
            {i > 0 && ', '}
            <Link href={`/pipeline/${project.id}/${lacks}`} className="underline underline-offset-2 hover:text-foreground">
              {project.name}
            </Link>
          </Fragment>
        );
      })}
      {more > 0 && ` and ${more} more`}
    </>
  );
}

interface PortfolioBubbleChartProps {
  projects: PrismProject[];
}

export const PortfolioBubbleChart = memo(function PortfolioBubbleChart({
  projects,
}: PortfolioBubbleChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(FALLBACK_WIDTH);
  const printing = usePrinting();
  const width = printing ? PAPER_WIDTH : boxWidth;
  const height = printing ? PRINT_HEIGHT : HEIGHT;
  // The bubbles under the pointer and with keyboard focus, kept apart so a pointer leaving one
  // bubble never hides the focus on another. Focus wins the details.
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  // Draw at the container's width so text stays 11px. The first measure lands while the ref
  // attaches, before the browser paints; the observer follows later resizes.
  const measure = useCallback((el: HTMLDivElement | null) => {
    chartRef.current = el;
    if (!el) return;
    const fit = () => {
      if (el.clientWidth > 0) setBoxWidth(el.clientWidth);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleExportPng = (nameKey: readonly string[]) => {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(inlinePaint(svg));
    const theme = getComputedStyle(document.documentElement);
    const background = theme.getPropertyValue('--color-card');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height + (nameKey.length > 0 ? (nameKey.length + 1) * KEY_LINE : 0);
      if (ctx) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        // The key is HTML under the chart, so the picture writes it out.
        ctx.font = `12px ${getComputedStyle(svg).fontFamily}`;
        ctx.fillStyle = theme.getPropertyValue('--color-foreground');
        nameKey.forEach((line, i) => ctx.fillText(line, MARGIN.left, img.height + (i + 1) * KEY_LINE));
      }
      const link = document.createElement('a');
      link.download = 'prismos-portfolio-chart.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const { bubbleData, line } = useMemo(() => {
    const points = generateBubbleChartData(projects);
    const line = rewardLine(points.map((d) => d.y));
    const maxSize = Math.max(0, ...points.map((d) => d.size));
    const bubbleData = points.map((d) => {
      // A colored bubble names its status too, so color is never the only cue.
      const toneFill = TONE_FILL[PROJECT_STATUS_TONE[d.status]];
      // One project alone has nothing to be high or low against, so no quadrant either.
      const standing = d.ecv < 0 ? LOSES_VALUE : line === null ? null : quadrantOf(d, line);
      const flags = [toneFill && labelize(d.status), d.ecv < 0 && LOSES_VALUE].filter((flag) => typeof flag === 'string');
      return {
        ...d,
        fill: toneFill ?? 'var(--viz-context)',
        flagged: flags.length > 0,
        label: [d.name, ...flags].join(' · '),
        r: Math.sqrt((MIN_AREA + (MAX_AREA - MIN_AREA) * (maxSize > 0 ? d.size / maxSize : 0)) / Math.PI),
        standing,
      };
    });
    return { bubbleData, line };
  }, [projects]);

  // The reward runs over round ticks that always take in $0.
  // Layout depends on the data and the size, not on hover or focus.
  const { plot, xAt, yAt, rewardTicks, bubbles, quadrantNames, labels, nameKey } = useMemo(() => {
    const plot = { left: MARGIN.left, right: width - MARGIN.right, top: MARGIN.top, bottom: height - MARGIN.bottom };
    const lowest = Math.min(0, ...bubbleData.map((d) => d.y));
    const highest = Math.max(0, ...bubbleData.map((d) => d.y));
    // Every reward at $0 still gets an axis one step tall.
    const top = highest > lowest ? highest : lowest + 1;
    const step = roundStep(lowest, top);
    const rewardDomain = [Math.floor(lowest / step) * step, Math.ceil(top / step) * step] as const;
    const xAt = linearScale([0, 100], [plot.left, plot.right]);
    const yAt = linearScale(rewardDomain, [plot.bottom, plot.top]);
    const bubbles = bubbleData.map((d) => ({ ...d, cx: xAt(d.x), cy: yAt(d.y) }));

    // Cooper's quadrant names, just inside the plot's top and bottom edges: at the left of their half,
    // or at its right when a bubble sits there. A name too wide for its half of a narrow plot is left
    // off; the details and the table still give the quadrant. One project alone has no quadrants.
    const middle = xAt(LIKELY_PS);
    const quadrantNames = (line === null ? [] : [
      { text: 'Pearls', from: middle, to: plot.right, y: plot.top + 14 },
      { text: 'Oysters', from: plot.left, to: middle, y: plot.top + 14 },
      { text: 'Bread & Butter', from: middle, to: plot.right, y: plot.bottom - 6 },
      { text: 'White Elephants', from: plot.left, to: middle, y: plot.bottom - 6 },
    ]).flatMap(({ text, from, to, y }) => {
      const textWidth = text.length * LABEL_CHAR_PX;
      if (from + 8 + textWidth > to - 4) return [];
      const boxAt = (left: number) => ({ left, right: left + textWidth, top: y - 11, bottom: y + 3 });
      const [atLeft, atRight] = [boxAt(from + 8), boxAt(to - 8 - textWidth)];
      const covered = (box: typeof atLeft) => bubbles.some((b) => hitsCircle(box, b));
      const box = covered(atLeft) && !covered(atRight) ? atRight : atLeft;
      return [{ text, x: box.left, y, box }];
    });
    const obstacles = quadrantNames.map(({ box }) => box);
    if (line !== null) {
      // The reward line's own label, above it at the right edge.
      obstacles.push({ left: plot.right - lineLabel(line).length * LABEL_CHAR_PX, right: plot.right, top: yAt(line) - 16, bottom: yAt(line) - 2 });
    }
    const { placed, key } = placeBubbleLabels(
      bubbles.map((b) => ({ id: b.id, cx: b.cx, cy: b.cy, r: b.r, text: b.label, flagged: b.flagged })),
      plot,
      obstacles,
    );
    return { plot, xAt, yAt, rewardTicks: ticksWithin(rewardDomain[0], rewardDomain[1], step), bubbles, quadrantNames, labels: placed, nameKey: key };
  }, [bubbleData, line, width, height]);
  const shown = bubbles.find((b) => b.id === (focused ?? hovered));

  // Legend lists only the statuses on the chart, in the order they first appear.
  const legendItems = useMemo(() => {
    const seen = new Map<PrismProject['status'], string>();
    for (const d of bubbleData) {
      if (!seen.has(d.status)) seen.set(d.status, d.fill);
    }
    return Array.from(seen, ([status, fill]) => ({ status, fill }));
  }, [bubbleData]);

  const plotted = new Set(bubbleData.map((d) => d.id));
  const notPlotted = projects.filter((p) => isActiveProject(p) && isProductProject(p) && !plotted.has(p.id));
  const piOf = new Map(projects.map((p) => [p.id, p.financials.productivityIndex]));
  const aiNote = aiAdoptionNote(activeAiAdoptionCount(projects));
  const doubted = projects.flatMap((project) => {
    const own = plotted.has(project.id) ? stageChanceAgainstPrism(project) : null;
    return own === null ? [] : [{ project, own }];
  });

  // Nothing to plot: the title says so and the text what to do, with no empty axes, table or export.
  if (bubbleData.length === 0) {
    return (
      <ChartFrame title="No Scored Projects to Map" notes={aiNote ?? undefined}>
        <p className="text-sm">
          {notPlotted.length > 0 ? (
            <>
              A project needs a PRISM score and an ECV. Start with <NotPlotted projects={notPlotted} />.
            </>
          ) : (
            <>
              Add a project on the{' '}
              <Link href="/pipeline" className="underline underline-offset-2 hover:text-primary">
                Pipeline
              </Link>
              .
            </>
          )}
        </p>
      </ChartFrame>
    );
  }

  const pearls = bubbleData.filter((d) => d.standing === 'Pearl').length;
  const [only] = bubbleData;
  const title =
    line === null && only
      ? `${only.name}: ${formatCurrencyShort(only.y)} if It Succeeds, a ${formatPs(only.x)} Chance`
      : `${pearls} of ${bubbleData.length} Projects ${pearls === 1 ? 'Is a Pearl' : 'Are Pearls'}`;
  const notes = (
    <>
      Value if it succeeds: payoff less the costs still ahead.{' '}
      {line !== null &&
        `High reward starts at the portfolio’s median, ${formatCurrencyShort(line)}, and high probability at ${LIKELY_PS}% (PrismOS conventions; Cooper prints no lines). `}
      {bubbleData.some((d) => d.standing === LOSES_VALUE) && 'A project with a negative ECV has no quadrant: weighed by its chance, it loses value. '}
      {doubted.length > 0 && (
        <>
          On the stage chances behind the ECV, not PRISM’s, these cross the {LIKELY_PS}% line:{' '}
          {doubted.map(({ project, own }, i) => (
            <Fragment key={project.id}>
              {i > 0 && ', '}
              <Link href={`/pipeline/${project.id}/financials`} className="underline underline-offset-2 hover:text-foreground">
                {project.name}
              </Link>{' '}
              ({own}%)
            </Fragment>
          ))}
          .{' '}
        </>
      )}
      {notPlotted.length > 0 && (
        <>
          Not plotted, without a PRISM score or ECV: <NotPlotted projects={notPlotted} />.{' '}
        </>
      )}
      {aiNote && `${aiNote} `}
      {PS_DISCLAIMER}
    </>
  );

  return (
    <ChartFrame
      title={title}
      subtitle="Bubble area: resources remaining"
      actions={
        <Button variant="ghost" size="sm" onClick={() => handleExportPng(nameKey.map(({ text }, i) => `${i + 1}  ${text}`))}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Export PNG
        </Button>
      }
      table={{
        columns: [
          { label: 'Project' },
          { label: 'Quadrant' },
          { label: PS_PRISM_LABEL, numeric: true },
          { label: REWARD_LABEL, numeric: true },
          { label: 'ECV', numeric: true },
          { label: 'PI', numeric: true },
          { label: 'Resources remaining', numeric: true },
          { label: 'Status' },
        ],
        rows: bubbleData.map((d) => [
          d.name,
          d.standing ?? NO_VALUE,
          formatPs(d.x),
          formatCurrencyShort(d.y),
          formatCurrencyShort(d.ecv),
          piOf.get(d.id)?.toFixed(2) ?? NO_VALUE,
          formatResources(d.size, d.resourcesUnit),
          labelize(d.status),
        ]),
      }}
      notes={notes}
    >
      <div ref={measure} className="relative">
        {/* The viewBox is the drawn size, so export scales the chart whole. The height is CSS in print, or
            paper wider than PAPER_WIDTH would stretch it. */}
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

          {/* Reward axis: round dollar ticks left of the plot, with its title. */}
          <line x1={plot.left} x2={plot.left} y1={plot.top} y2={plot.bottom} stroke="var(--viz-axis)" />
          {rewardTicks.map((tick) => (
            <text key={tick} x={plot.left - 6} y={yAt(tick)} textAnchor="end" dominantBaseline="central" {...AXIS_TEXT}>
              {formatCurrencyTick(tick)}
            </text>
          ))}
          <text transform={`translate(14 ${(plot.top + plot.bottom) / 2}) rotate(-90)`} textAnchor="middle" {...AXIS_TEXT}>
            {REWARD_LABEL} ($)
          </text>

          {/* The quadrant lines: Ps 50% and the median reward, which names itself. $0 gets a plain line when values go below it. */}
          {(rewardTicks[0] ?? 0) < 0 && <line x1={plot.left} x2={plot.right} y1={yAt(0)} y2={yAt(0)} stroke="var(--viz-grid)" />}
          {line !== null && (
            <>
              <line x1={xAt(LIKELY_PS)} x2={xAt(LIKELY_PS)} y1={plot.top} y2={plot.bottom} stroke="var(--viz-axis)" strokeDasharray="4 4" />
              <line x1={plot.left} x2={plot.right} y1={yAt(line)} y2={yAt(line)} stroke="var(--viz-axis)" strokeDasharray="4 4" />
              <text x={plot.right} y={yAt(line) - 5} textAnchor="end" {...AXIS_TEXT}>
                {lineLabel(line)}
              </text>
            </>
          )}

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
              aria-label={`${[b.name, b.standing, b.status === 'active' ? null : labelize(b.status)].filter(Boolean).join(', ')}: ${PS_PRISM_LABEL} ${formatPs(b.x)}, ${REWARD_LABEL.toLowerCase()} ${formatCurrencyShort(b.y)}`}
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
              // The halo keeps a number readable where the crowd leaves it on a bubble.
              <text key={id} x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={11} fontWeight={500} fill="var(--color-foreground)" stroke="var(--color-card)" strokeWidth={3} paintOrder="stroke">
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
            {shown.standing && <p>{shown.standing}</p>}
            <p>{PS_PRISM_LABEL}: {formatPs(shown.x)}</p>
            <p>PRISM score: {shown.prismScore.toFixed(1)}</p>
            <p>{REWARD_LABEL}: {formatCurrencyShort(shown.y)}</p>
            <p>ECV: {formatCurrencyShort(shown.ecv)}</p>
            <p>Resources: {formatResources(shown.size, shown.resourcesUnit)}</p>
            <p>Status: {labelize(shown.status)}</p>
            <p className="capitalize">Type: {shown.innovationType}</p>
            <p className="capitalize">Stage: {shown.stage.replace('-', ' ')}</p>
          </div>
        )}
      </div>

      {/* The names the map had no room for, by the number beside their bubble. */}
      {nameKey.length > 0 && (
        <ol aria-label="Names by number" className="columns-1 gap-x-6 text-xs sm:columns-2 lg:columns-3">
          {nameKey.map(({ id, text }, i) => (
            <li key={id} className="flex gap-1.5 break-inside-avoid py-0.5">
              <span className="w-5 shrink-0 text-right font-medium tabular-nums">{i + 1}</span>
              <Link href={`/pipeline/${id}`} prefetch={false} className="hover:underline">
                {text}
              </Link>
            </li>
          ))}
        </ol>
      )}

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
              <ProjectStatusBadge status={status} />
            </li>
          ))}
        </ul>
      )}
    </ChartFrame>
  );
});
