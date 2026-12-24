'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { buildNewnessMatrixPoints, classifyProjectRisk, summarizeRiskDistribution } from '@/modules/portfolio/model/newness-matrix';
import type { NewnessMatrixPoint } from '@/modules/portfolio/model/newness-matrix';
import { isActiveProject, isProductProject, NEWNESS_LABELS } from '@/modules/projects/model';
import { editHref } from '@/modules/projects/ui/edit-link';
import { activeAiAdoptionCount, aiAdoptionNote } from '@/modules/projects/ui/product-scope';
import { formatResources } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { RiskZone } from '@/modules/portfolio/model/newness-matrix-schema';
import type { PrismProject, TechnologyNewness, MarketNewness } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TECH_ROWS: TechnologyNewness[] = ['new', 'familiar', 'base']; // top → bottom
const MARKET_COLS: MarketNewness[] = ['base', 'familiar', 'new']; // left → right

// Risk is ordered, so the cells take one ramp, a tint of the text color, as the risk heat map's do.
// Status colors stay reserved for status. Medium stays at 2% so a gray bubble keeps 3:1 on it in both
// themes; the darker cells hold only emphasis bubbles.
export const RISK_ZONE_SHADE: Record<RiskZone, number> = {
  low: 0,
  medium: 2,
  high: 8,
  'very-high': 13,
};

/** The zones the title counts; only their bubbles leave gray. */
const HIGH_RISK: ReadonlySet<RiskZone> = new Set(['high', 'very-high']);

/** Bubble diameters, px: area tracks resources remaining, and the smallest stays visible. */
const MIN_D = 8;
const MAX_D = 28;

function diameter(resourcesRemaining: number, points: readonly NewnessMatrixPoint[]): number {
  const max = Math.max(0, ...points.map((p) => p.resourcesRemaining));
  return max === 0 ? MIN_D : Math.max(MIN_D, MAX_D * Math.sqrt(Math.max(0, resourcesRemaining) / max));
}

/** How many unrated projects the note names; rating one brings the next. */
const UNRATED_NAMED = 5;

/** The projects left off for want of a rating, each a link to the field that takes it. */
function UnratedProjects({ projects }: { projects: PrismProject[] }) {
  const named = projects.slice(0, UNRATED_NAMED);
  const more = projects.length - named.length;
  return (
    <>
      {`${projects.length} active ${projects.length === 1 ? 'project' : 'projects'} without both newness ratings ${projects.length === 1 ? 'is' : 'are'} not plotted. Rate `}
      {named.map((project, i) => (
        <Fragment key={project.id}>
          {i > 0 && ', '}
          <Link
            href={editHref(project.id, project.technologyNewness === undefined ? 'technology-newness' : 'market-newness')}
            className="underline underline-offset-2 hover:text-foreground"
          >
            {project.name}
          </Link>
        </Fragment>
      ))}
      {more > 0 && ` and ${more} more`}.
    </>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface NewnessRiskMatrixProps {
  projects: PrismProject[];
}

export function NewnessRiskMatrix({ projects }: NewnessRiskMatrixProps) {
  // Killed and completed projects no longer carry portfolio risk; an AI tool carries no product newness.
  const prismProjects = projects.filter(p => isActiveProject(p) && isProductProject(p));

  const allPoints = buildNewnessMatrixPoints(prismProjects);
  const distribution = summarizeRiskDistribution(prismProjects);

  // Empty state: fewer than 2 projects with both newness fields set
  const rated = (p: PrismProject) => p.technologyNewness !== undefined && p.marketNewness !== undefined;
  const classified = prismProjects.filter(rated);
  const unrated = prismProjects.filter((p) => !rated(p));
  const aiNote = aiAdoptionNote(activeAiAdoptionCount(projects));
  const notes =
    unrated.length > 0 || aiNote ? (
      <>
        {unrated.length > 0 && <UnratedProjects projects={unrated} />}
        {unrated.length > 0 && aiNote && ' '}
        {aiNote}
      </>
    ) : undefined;

  // Too few to map: the frame and its title say so, with no empty grid or table.
  if (classified.length < 2) {
    const title =
      classified.length === 0 ? 'No Project Has Both Newness Ratings' : 'Only 1 Project Has Both Newness Ratings';
    return <ChartFrame title={title} notes={notes}>{null}</ChartFrame>;
  }

  const highRisk = distribution.high + distribution['very-high'];
  const title =
    highRisk === 0
      ? 'No Project Is High Risk by Newness'
      : `${highRisk} of ${allPoints.length} Projects ${highRisk === 1 ? 'Is' : 'Are'} High Risk by Newness`;
  const unit = new Map(prismProjects.map(p => [p.id, p.financials.resourcesRemainingUnit]));

  return (
    <ChartFrame
      title={title}
      subtitle="Bubble area: resources remaining"
      notes={notes}
      table={{
        columns: [
          { label: 'Project' },
          { label: 'Technology' },
          { label: 'Market' },
          { label: 'Risk zone' },
          { label: 'Resources remaining', numeric: true },
        ],
        rows: allPoints.map(p => [
          p.projectName,
          NEWNESS_LABELS[p.technologyNewness],
          NEWNESS_LABELS[p.marketNewness],
          p.label,
          formatResources(p.resourcesRemaining, unit.get(p.projectId) ?? 'dollars'),
        ]),
      }}
    >
      <div role="group" aria-label={title} className="flex gap-1 sm:gap-2">
        <div
          className="flex shrink-0 items-center justify-center text-xs font-medium text-muted-foreground"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          aria-hidden="true"
        >
          Technology Newness
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-[auto_repeat(3,minmax(0,1fr))]">
          {TECH_ROWS.map((tech) => (
            <Fragment key={tech}>
              {/* On its side on a phone, which leaves each cell room for a whole word of a name. */}
              <div
                className="flex items-center text-xs text-muted-foreground max-sm:rotate-180 max-sm:justify-center max-sm:[writing-mode:vertical-rl] sm:pr-2"
                aria-hidden="true"
              >
                {NEWNESS_LABELS[tech]}
              </div>
              {MARKET_COLS.map((market) => {
                // The model's matrix has a cell for every pair of ratings.
                const cell = classifyProjectRisk(tech, market)!;
                const points = allPoints.filter((p) => p.technologyNewness === tech && p.marketNewness === market);
                return (
                  <div
                    key={market}
                    className="flex min-h-24 min-w-0 flex-col gap-1.5 border p-1 [print-color-adjust:exact] sm:p-2"
                    style={{ backgroundColor: `color-mix(in oklab, var(--color-foreground) ${RISK_ZONE_SHADE[cell.riskZone]}%, transparent)` }}
                  >
                    {/* The text color itself: muted falls under 4.5:1 on the darkest cell. */}
                    <p className="text-xs">{cell.label}</p>
                    {points.length > 0 && (
                      <ul
                        aria-label={`${cell.label}: ${NEWNESS_LABELS[tech].toLowerCase()} technology, ${NEWNESS_LABELS[market].toLowerCase()} market`}
                        className="flex flex-col gap-1"
                      >
                        {points.map((point) => {
                          const size = diameter(point.resourcesRemaining, allPoints);
                          return (
                            // The name wraps beside its bubble, so every bubble is named at any width.
                            <li key={point.projectId}>
                              <Link
                                href={`/pipeline/${point.projectId}`}
                                prefetch={false}
                                className="flex flex-wrap items-center gap-x-2 rounded-sm text-xs font-medium hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:flex-nowrap"
                              >
                                {/* One column of bubbles, so the names line up. */}
                                <span className="flex shrink-0 items-center justify-center sm:w-7">
                                  <span
                                    aria-hidden="true"
                                    className="rounded-full [print-color-adjust:exact]"
                                    style={{ width: size, height: size, background: HIGH_RISK.has(point.riskZone) ? 'var(--viz-emphasis)' : 'var(--viz-context)' }}
                                  />
                                </span>
                                <span className="min-w-0 break-words">{point.projectName}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </Fragment>
          ))}
          <div />
          {MARKET_COLS.map((market) => (
            <div key={market} className="pt-1 text-center text-xs text-muted-foreground" aria-hidden="true">
              {NEWNESS_LABELS[market]}
            </div>
          ))}
          <div />
          <p className="col-span-3 pt-1 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
            Market Newness
          </p>
        </div>
      </div>
    </ChartFrame>
  );
}
