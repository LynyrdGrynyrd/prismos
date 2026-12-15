'use client';

import { useMemo, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  TrendingUp,
  TrendingDown,
  Info,
  Bot,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { StatusBadge } from '@/shared/components/StatusBadge';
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
import { isProductProject } from '@/modules/projects/model/project-lifecycle';
import { getStageLabel } from '@/modules/projects/model/stage-gate-linker';
import { STAGES } from '@/modules/projects/model/stage-gate-map';
import { Badge } from '@/shared/ui/badge';
import { currentEvaluation, type PrismCalculations } from '@/modules/projects/model/prism-evaluation';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { ConditionsBadge } from '@/modules/gates/ui/GateConditions';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import { useTapTooltip } from '@/shared/hooks/use-tap-tooltip';

type SortField =
  | 'name'
  | 'stage'
  | 'innovationType'
  | 'status'
  | 'trl'
  | 'prismScore'
  | 'ps'
  | 'ecv'
  | 'pi';

type SortDirection = 'asc' | 'desc';

export interface ProjectGridViewProps {
  /** The projects to list, already filtered by the page. */
  projects: PrismProject[];
  /** Offered when the filters leave no project. */
  onClearFilters?: () => void;
}

const COLUMN_TOOLTIPS: Record<string, string> = {
  'PRISM Score': 'Weighted score from Cooper\'s 7-criterion PRISM model (0-100)',
  [PS_PRISM_LABEL]: `Probability of success, estimated from the PRISM score. ${PS_DISCLAIMER}`,
  'ECV': 'Expected Commercial Value — probability-weighted project valuation',
  'PI': 'Productivity Index — ECV divided by resources remaining',
  'TRL': 'Technology Readiness Level (1-9)',
};

// The Name column stays put while the table scrolls on a narrow screen (UX review, 2026-12-15). A
// pinned cell needs an opaque fill: the card, mixed with the muted tint an even or hovered row adds.
const STICKY_NAME_HEAD = 'sticky left-0 z-20 bg-card shadow-[1px_0_0_var(--color-border)]';
const STICKY_NAME_CELL =
  'sticky left-0 z-10 bg-card shadow-[1px_0_0_var(--color-border)] group-even:bg-[color-mix(in_oklab,var(--color-muted)_30%,var(--color-card))] group-hover:bg-[color-mix(in_oklab,var(--color-muted)_50%,var(--color-card))]';

/** A column's info button: a tap or a click opens its tooltip as well as hover and focus (U-09). */
function AboutColumn({ label, text }: { label: string; text: string }) {
  const tap = useTapTooltip();
  return (
    <Tooltip {...tap.root}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`About ${label}`}
          className="relative z-10 rounded-sm p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
 * no cash flows), when its $0 is not a value (B-25).
 */
function shownEcv({ financials: f }: PrismProject): number | null {
  const modelled = f.cashFlows.length > 0 || f.devCost + f.commercializationCost + f.validationCost + f.feasibilityCost > 0;
  return modelled ? f.ecv : null;
}

/** Null for a PRISM column the project has no complete evaluation for; it sorts last either way. */
function getSortValue(
  project: PrismProject,
  field: SortField,
): string | number | null {
  switch (field) {
    case 'name':
      return project.name.toLowerCase();
    // In process order, not by the stored key's spelling (B-15).
    case 'stage':
      return STAGES.indexOf(project.stage);
    // An AI tool has no innovation type or TRL (S-12): it sorts last, as a missing score does.
    case 'innovationType':
      return isProductProject(project) ? project.innovationType : null;
    case 'status':
      return project.status;
    case 'trl':
      return isProductProject(project) ? project.trl : null;
    case 'prismScore':
      return currentEvaluation(project)?.calculations.totalScore ?? null;
    case 'ps':
      return currentEvaluation(project)?.calculations.ps ?? null;
    // No ECV (Gate 1, AI adoption) or PI shows NO_VALUE and sorts last, as the PRISM columns do (B-15).
    case 'ecv':
      return shownEcv(project);
    case 'pi':
      return project.financials.productivityIndex ?? null;
  }
}

// `wrap` lets a long label take two lines rather than push PI off the card.
const COLUMNS: { key: SortField; label: string; align?: 'right'; wrap?: true }[] = [
  { key: 'name', label: 'Name' },
  { key: 'stage', label: 'Stage' },
  { key: 'innovationType', label: 'Innovation Type' },
  { key: 'status', label: 'Status' },
  { key: 'trl', label: 'TRL', align: 'right' },
  { key: 'prismScore', label: 'PRISM Score', align: 'right' },
  { key: 'ps', label: PS_PRISM_LABEL, align: 'right', wrap: true },
  { key: 'ecv', label: 'ECV', align: 'right' },
  { key: 'pi', label: 'PI', align: 'right' },
];

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

/** The PRISM total, or how many of the 7 criteria are scored while it is incomplete. */
function prismScoreLabel(calc: PrismCalculations | undefined): string {
  if (!calc) return NO_VALUE;
  return calc.totalScore === null ? `${calc.scoredCriteria} of 7` : calc.totalScore.toFixed(1);
}

export function ProjectGridView({ projects, onClearFilters }: ProjectGridViewProps) {
  const router = useRouter();

  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = useCallback(
    (field: SortField) => {
      if (sortField === field) {
        setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDirection('asc');
      }
    },
    [sortField],
  );

  const sorted = useMemo(() => {
    return projects.toSorted((a, b) => {
      const aVal = getSortValue(a, sortField);
      const bVal = getSortValue(b, sortField);

      if (aVal === null) return bVal === null ? 0 : 1;
      if (bVal === null) return -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const cmp = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [projects, sortField, sortDirection]);

  if (sorted.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
        <Search className="h-10 w-10 mb-3" />
        <p className="text-sm font-medium">No projects match your filters</p>
        {onClearFilters && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onClearFilters}>
            Clear filters
          </Button>
        )}
      </div>
    );
  }

  const ActiveSortIcon = sortDirection === 'asc' ? ArrowUp : ArrowDown;

  return (
    <TooltipProvider>
      <div className="rounded-xl border border-border/60 bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((col) => {
                const isSorted = sortField === col.key;
                const about = COLUMN_TOOLTIPS[col.label];
                return (
                  <TableHead
                    key={col.key}
                    className={`${col.key === 'name' ? STICKY_NAME_HEAD : 'relative'} select-none ${col.wrap ? '' : 'whitespace-nowrap'} border-b-2 border-border uppercase text-xs tracking-wide font-semibold ${col.align === 'right' ? 'text-right' : ''}`}
                    role="columnheader"
                    // Named by its label alone: from content, the info button's name would join it.
                    aria-label={col.label}
                    aria-sort={isSorted ? ARIA_SORT[sortDirection] : 'none'}
                  >
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        // The ::before layer stretches the click target over the whole header cell.
                        className="inline-flex items-center gap-1 rounded-sm uppercase tracking-wide before:absolute before:inset-0 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {col.label}
                        {isSorted ? (
                          <ActiveSortIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          // shrink-0: in the one header that wraps (Ps) the icon was squeezed to 9px (B-33).
                          <ArrowUpDown className="h-3.5 w-3.5 shrink-0 opacity-40" aria-hidden="true" />
                        )}
                      </button>
                      {about && <AboutColumn label={col.label} text={about} />}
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
            const pi = project.financials.productivityIndex;

            return (
              <TableRow
                key={project.id}
                className="group cursor-pointer even:bg-muted/30"
                onClick={() => router.push(`/pipeline/${project.id}`)}
                role="row"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    router.push(`/pipeline/${project.id}`);
                  }
                }}
              >
                <TableCell className={`${STICKY_NAME_CELL} font-medium py-2`}>
                  {project.name}
                  <MrlLagFlag project={project} className="mt-0.5" />
                  <ConditionsBadge project={project} className="mt-0.5" />
                  {project.processVariant === 'rapid' && (
                    <Badge variant="outline" className="mt-0.5 flex w-fit items-center gap-1">
                      <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      RAPID
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="py-2">{getStageLabel(project.stage, project.processVariant)}</TableCell>
                <TableCell className="py-2">{isProductProject(project) ? labelize(project.innovationType) : NO_VALUE}</TableCell>
                <TableCell className="py-2">
                  <StatusBadge tone={PROJECT_STATUS_TONE[project.status]}>
                    {labelize(project.status)}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">{isProductProject(project) ? project.trl : NO_VALUE}</TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {prismScoreLabel(calc)}
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {!calc || calc.ps === null ? NO_VALUE : formatPs(calc.ps)}
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {ecv !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 ${ecv > 0 ? 'text-emerald-700 dark:text-emerald-400' : ecv < 0 ? 'text-rose-700 dark:text-rose-400' : ''}`}
                    >
                      {/* An ECV of exactly 0 is neither: no trend icon or color (B-25). */}
                      {ecv > 0 && <TrendingUp className="h-3.5 w-3.5" aria-label="positive" />}
                      {ecv < 0 && <TrendingDown className="h-3.5 w-3.5" aria-label="negative" />}
                      {formatCurrencyShort(ecv)}
                    </span>
                  ) : (
                    NO_VALUE
                  )}
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {pi != null ? pi.toFixed(2) : NO_VALUE}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      </div>
    </TooltipProvider>
  );
}
