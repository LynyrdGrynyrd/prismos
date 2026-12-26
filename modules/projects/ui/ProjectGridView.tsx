'use client';

import { useMemo, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Bot, Info, TrendingDown } from 'lucide-react';
import { TERMS } from '@/shared/lib/terms';
import { cn } from '@/shared/lib/utils';
import { formatCurrencyShort, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui/tooltip';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { compareNullLast, piStanding, type NoRank } from '@/modules/projects/model/pi-ranking';
import { isProductProject } from '@/modules/projects/model/project-lifecycle';
import { getStageLabel } from '@/modules/projects/model/stage-gate-linker';
import { STAGES } from '@/modules/projects/model/stage-gate-map';
import { Badge } from '@/shared/ui/badge';
import { currentEvaluation, type PrismCalculations } from '@/modules/projects/model/prism-evaluation';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { ConditionsBadge } from '@/modules/gates/ui/GateConditions';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import type { SortDirection, SortField } from '@/modules/projects/ui/pipeline-view';
import { useTapTooltip } from '@/shared/hooks/use-tap-tooltip';

export interface ProjectGridViewProps {
  /** The projects to list, already filtered by the page. */
  projects: PrismProject[];
  sort: SortField;
  direction: SortDirection;
  onSort: (sort: SortField, direction: SortDirection) => void;
}

const COLUMN_TOOLTIPS: Partial<Record<SortField, string>> = {
  prismScore: TERMS.PRISM,
  ps: `${TERMS.Ps} ${PS_DISCLAIMER}`,
  ecv: TERMS.ECV,
  pi: TERMS.PI,
  trl: TERMS.TRL,
};

/**
 * A column's info button: a tap or a click opens its tooltip as well as hover and focus. Not a
 * `Term`, whose larger target would cover the label beside it, which sorts the column.
 */
function AboutColumn({ label, text }: { label: string; text: string }) {
  const tap = useTapTooltip();
  return (
    <Tooltip {...tap.root}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`About ${label}`}
          className="relative z-10 shrink-0 rounded-sm p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          {...tap.trigger}
        >
          <Info className="h-3 w-3 opacity-60" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The ECV to show: null at Gate 1 and for AI adoption, and while nothing is modelled (no costs and
 * no cash flows), when its $0 is not a value.
 */
function shownEcv({ financials: f }: PrismProject): number | null {
  const modelled = f.cashFlows.length > 0 || f.devCost + f.commercializationCost + f.validationCost + f.feasibilityCost > 0;
  return modelled ? f.ecv : null;
}

/** Null where the project has nothing to sort by, such as an incomplete PRISM evaluation; it sorts last either way. */
function getSortValue(
  project: PrismProject,
  field: SortField,
): string | number | null {
  switch (field) {
    case 'name':
      return project.name.toLowerCase();
    // In process order, not by the stored key's spelling.
    case 'stage':
      return STAGES.indexOf(project.stage);
    // An AI tool has no innovation type or TRL: it sorts last, as a missing score does.
    case 'innovationType':
      return isProductProject(project) ? project.innovationType : null;
    case 'status':
      return project.status;
    case 'trl':
      return isProductProject(project) ? (project.trl ?? null) : null;
    case 'prismScore':
      return currentEvaluation(project)?.calculations.totalScore ?? null;
    case 'ps':
      return currentEvaluation(project)?.calculations.ps ?? null;
    // No ECV (Gate 1, AI adoption) shows NO_VALUE and sorts last, as the PRISM columns do.
    case 'ecv':
      return shownEcv(project);
    // Last too without a rank: a PI per person-day never tops one per dollar.
    case 'pi':
      return piStanding(project).order;
  }
}

// By the table's own width in rem, so enlarged text counts as a narrower screen: a phone shows the
// name with its stage and status, the ECV and the PI; a tablet adds the scores; a laptop has it all.
const FROM_TABLET = 'hidden @min-[30rem]:table-cell';
const FROM_DESKTOP = 'hidden @min-[62.5rem]:table-cell';

const COLUMNS: { key: SortField; label: string; numeric?: true; className?: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'stage', label: 'Stage', className: FROM_DESKTOP },
  { key: 'innovationType', label: 'Innovation Type', className: FROM_DESKTOP },
  { key: 'status', label: 'Status', className: FROM_DESKTOP },
  { key: 'trl', label: 'TRL', numeric: true, className: FROM_DESKTOP },
  { key: 'prismScore', label: 'PRISM Score', numeric: true, className: FROM_TABLET },
  { key: 'ps', label: PS_PRISM_LABEL, numeric: true, className: FROM_TABLET },
  { key: 'ecv', label: 'ECV', numeric: true },
  { key: 'pi', label: 'PI', numeric: true },
];

/** A cell's classes: 6px at the sides, so nine columns fit a laptop; the first and last keep the card's 16px. */
const CELL = 'px-1.5 py-2 first:pl-4 last:pr-4';
const NUMBER = 'text-right tabular-nums whitespace-nowrap';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** The PRISM total, or how many of the 7 criteria are scored while it is incomplete. */
function prismScoreLabel(calc: PrismCalculations | undefined): string {
  if (!calc) return NO_VALUE;
  return calc.totalScore === null ? `${calc.scoredCriteria} of 7` : calc.totalScore.toFixed(1);
}

/** The ECV; one below $0 says so with an icon and a word. */
function EcvValue({ ecv }: { ecv: number }) {
  const value = <span className="tabular-nums">{formatCurrencyShort(ecv)}</span>;
  if (ecv >= 0) return value;
  return (
    <span className="inline-flex flex-col items-end text-destructive">
      <span className="inline-flex items-center gap-1">
        <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
        {value}
      </span>
      <span className="text-xs">Negative</span>
    </span>
  );
}

/** What a PI without a rank says under its number: its unit, or what it cannot be checked against. */
const PI_NOTES: Record<NoRank['kind'], string | null> = {
  'no-ecv': null,
  'person-days': 'per person-day',
  'no-costs': 'costs not entered',
  'over-estimate': 'over estimate',
  'chances-not-entered': 'chances not entered',
};

function PiValue({ project }: { project: PrismProject }) {
  const { pi, order, noRank } = piStanding(project);
  if (order === Infinity) return 'Fully paid';
  if (pi === null) return NO_VALUE;
  const note = noRank && PI_NOTES[noRank.kind];
  return (
    <>
      {pi.toFixed(2)}
      {note && <span className="ml-auto block w-max max-w-24 whitespace-normal text-xs text-muted-foreground">{note}</span>}
    </>
  );
}

export function ProjectGridView({ projects, sort, direction, onSort }: ProjectGridViewProps) {
  const router = useRouter();

  // A shortcut for the mouse: the name is the link, which a keyboard and a new tab use.
  const openRow = (event: MouseEvent, href: string) => {
    if (event.target instanceof Element && event.target.closest('a, button')) return;
    if (event.ctrlKey || event.metaKey) window.open(href, '_blank', 'noopener');
    else router.push(href);
  };

  const sorted = useMemo(() => {
    return projects.toSorted((a, b) => {
      const aVal = getSortValue(a, sort);
      const bVal = getSortValue(b, sort);

      if (typeof aVal !== 'string' && typeof bVal !== 'string') return compareNullLast(aVal, bVal, direction);
      if (aVal === null) return 1;
      if (bVal === null) return -1;

      const cmp = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return direction === 'asc' ? cmp : -cmp;
    });
  }, [projects, sort, direction]);

  const ActiveSortIcon = direction === 'asc' ? ArrowUp : ArrowDown;

  return (
    <TooltipProvider>
      {/* No scroll area of its own, so the header stays in view as the page scrolls. */}
      <Table wrapperClassName="@container overflow-visible rounded-xl border border-border/60 bg-card shadow-sm">
        <TableHeader className="sticky top-0 z-20 shadow-[0_2px_0_var(--color-border)] print:static">
          <TableRow className="border-0 hover:bg-transparent">
            {COLUMNS.map(({ key, label, numeric, className }) => {
              const isSorted = sort === key;
              const about = COLUMN_TOOLTIPS[key];
              return (
                <TableHead
                  key={key}
                  className={cn(CELL, 'relative select-none bg-card text-xs font-semibold first:rounded-tl-xl last:rounded-tr-xl', numeric && 'text-right', className)}
                  role="columnheader"
                  // Named by its label alone: from content, the info button's name would join it.
                  aria-label={label}
                  aria-sort={isSorted ? ARIA_SORT[direction] : 'none'}
                >
                  {/* On a number column the label comes last, so it ends where the numbers do. */}
                  <span className={cn('inline-flex items-center gap-1', numeric && 'flex-row-reverse')}>
                    <button
                      type="button"
                      onClick={() => onSort(key, isSorted && direction === 'asc' ? 'desc' : 'asc')}
                      // The ::before layer stretches the click target over the whole header cell.
                      className={cn(
                        "inline-flex min-h-6 min-w-6 items-center gap-1 rounded-sm text-left before:absolute before:inset-0 before:content-[''] hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        numeric && 'flex-row-reverse text-right',
                      )}
                    >
                      {label}
                      {isSorted && <ActiveSortIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                    {about && <AboutColumn label={label} text={about} />}
                  </span>
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((project) => {
            const calc = currentEvaluation(project)?.calculations;
            const ecv = shownEcv(project);
            const href = `/pipeline/${project.id}`;
            const stage = getStageLabel(project.stage, project.processVariant);

            return (
              <TableRow key={project.id} className="cursor-pointer even:bg-muted/30" onClick={(event) => openRow(event, href)}>
                {/* w-full: the name takes what the other columns leave. */}
                <TableCell className={cn(CELL, 'w-full')}>
                  <div className="flex flex-col items-start gap-1 @min-[62.5rem]:min-w-65">
                    <Link
                      href={href}
                      title={project.name}
                      className="line-clamp-2 rounded-sm font-medium [overflow-wrap:anywhere] hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {project.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground @min-[62.5rem]:hidden">
                      <span>{stage}</span>
                      <ProjectStatusBadge status={project.status} killReason={project.killReason} />
                    </div>
                    <MrlLagFlag project={project} />
                    <ConditionsBadge project={project} />
                    {project.processVariant === 'rapid' && (
                      <Badge variant="outline" className="flex w-fit items-center gap-1">
                        <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        RAPID
                      </Badge>
                    )}
                  </div>
                </TableCell>
                {/* "Business Case" on one line, and a RAPID stage's long name on three. */}
                <TableCell className={cn(CELL, FROM_DESKTOP)}>
                  <div className="min-w-[6.25rem]">{stage}</div>
                </TableCell>
                <TableCell className={cn(CELL, FROM_DESKTOP)}>{isProductProject(project) ? labelize(project.innovationType) : NO_VALUE}</TableCell>
                <TableCell className={cn(CELL, FROM_DESKTOP)}>
                  <ProjectStatusBadge status={project.status} killReason={project.killReason} className="whitespace-nowrap" />
                </TableCell>
                <TableCell className={cn(CELL, NUMBER, FROM_DESKTOP)}>{(isProductProject(project) ? project.trl : undefined) ?? NO_VALUE}</TableCell>
                <TableCell className={cn(CELL, NUMBER, FROM_TABLET)}>{prismScoreLabel(calc)}</TableCell>
                <TableCell className={cn(CELL, NUMBER, FROM_TABLET)}>{!calc || calc.ps === null ? NO_VALUE : formatPs(calc.ps)}</TableCell>
                <TableCell className={cn(CELL, 'whitespace-nowrap text-right')}>{ecv === null ? NO_VALUE : <EcvValue ecv={ecv} />}</TableCell>
                <TableCell className={cn(CELL, NUMBER)}>
                  <PiValue project={project} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TooltipProvider>
  );
}
