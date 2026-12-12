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
import { useStore } from '@/composition/store';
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
import { Badge } from '@/shared/ui/badge';
import { currentEvaluation } from '@/modules/projects/model/prism-evaluation';
import { PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { ConditionsBadge } from '@/modules/gates/ui/GateConditions';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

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
  /** Pre-filtered projects from a route owner. */
  projects?: PrismProject[];
  /** Filters: stage values to include (empty = all). */
  stageFilter?: string[];
  /** Filters: innovationType values to include (empty = all). */
  innovationTypeFilter?: string[];
  /** Filters: status values to include (empty = all). */
  statusFilter?: string[];
  /** Text search query. */
  searchQuery?: string;
  /** Offered when the filters leave no project. */
  onClearFilters?: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const COLUMN_TOOLTIPS: Record<string, string> = {
  'PRISM Score': 'Weighted score from Cooper\'s 7-criterion PRISM model (0-100)',
  [PS_PRISM_LABEL]: 'Probability of Success — derived from PRISM score via lookup table',
  'ECV': 'Expected Commercial Value — probability-weighted project valuation',
  'PI': 'Productivity Index — ECV divided by resources remaining',
  'TRL': 'Technology Readiness Level (1-9)',
};

/** Null for a PRISM column the project has no complete evaluation for; it sorts last either way. */
function getSortValue(
  project: PrismProject,
  field: SortField,
): string | number | null {
  switch (field) {
    case 'name':
      return project.name.toLowerCase();
    case 'stage':
      return project.stage;
    // An AI tool has no innovation type or TRL (S-12): it sorts last, as a missing score does.
    case 'innovationType':
      return isProductProject(project) ? project.innovationType : null;
    case 'status':
      return project.status;
    case 'trl':
      return isProductProject(project) ? project.trl : null;
    // PRISM does not score an AI-adoption project (S-11).
    case 'prismScore':
      return isProductProject(project) ? (currentEvaluation(project)?.calculations.totalScore ?? null) : null;
    case 'ps':
      return isProductProject(project) ? (currentEvaluation(project)?.calculations.ps ?? null) : null;
    case 'ecv':
      return project.financials.ecv ?? -Infinity;
    case 'pi':
      return project.financials.productivityIndex ?? -Infinity;
  }
}

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProjectGridView({
  projects,
  stageFilter = [],
  innovationTypeFilter = [],
  statusFilter = [],
  searchQuery = '',
  onClearFilters,
}: ProjectGridViewProps) {
  const router = useRouter();
  const storeProjects = useStore((state) => state.prismProjects);
  const prismProjects = projects ?? storeProjects;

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

  const filtered = useMemo(() => {
    if (projects) {
      return projects;
    }

    let result = prismProjects;

    // Text search
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.lead.toLowerCase().includes(q) ||
          p.sponsor.toLowerCase().includes(q),
      );
    }

    // Multi-select filters
    if (stageFilter.length > 0) {
      result = result.filter((p) => stageFilter.includes(p.stage));
    }
    if (innovationTypeFilter.length > 0) {
      result = result.filter((p) =>
        isProductProject(p) && innovationTypeFilter.includes(p.innovationType),
      );
    }
    if (statusFilter.length > 0) {
      result = result.filter((p) => statusFilter.includes(p.status));
    }

    return result;
  }, [projects, prismProjects, searchQuery, stageFilter, innovationTypeFilter, statusFilter]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const aVal = getSortValue(a, sortField);
      const bVal = getSortValue(b, sortField);

      if (aVal === null || bVal === null) {
        return aVal === bVal ? 0 : aVal === null ? 1 : -1;
      }
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
      }

      const cmp = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortField, sortDirection]);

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

  return (
    <TooltipProvider>
      <div className="rounded-xl border border-border/60 bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {COLUMNS.map((col) => (
                <TableHead
                  key={col.key}
                  className={`relative select-none ${col.wrap ? '' : 'whitespace-nowrap'} border-b-2 border-border uppercase text-xs tracking-wide font-semibold ${col.align === 'right' ? 'text-right' : ''}`}
                  role="columnheader"
                  // Named by its label alone: from content, the info button's name would join it.
                  aria-label={col.label}
                  aria-sort={
                    sortField === col.key
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                >
                  <span className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      // The ::before layer stretches the click target over the whole header cell.
                      className="inline-flex items-center gap-1 rounded-sm uppercase tracking-wide before:absolute before:inset-0 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {col.label}
                      {sortField === col.key ? (
                        sortDirection === 'asc' ? (
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden="true" />
                      )}
                    </button>
                    {COLUMN_TOOLTIPS[col.label] && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={`About ${col.label}`}
                            className="relative z-10 rounded-sm p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Info className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{COLUMN_TOOLTIPS[col.label]}</TooltipContent>
                      </Tooltip>
                    )}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
        <TableBody>
          {sorted.map((project) => {
            const calc = isProductProject(project) ? currentEvaluation(project)?.calculations : undefined;
            const ecv = project.financials.ecv;
            const pi = project.financials.productivityIndex;

            return (
              <TableRow
                key={project.id}
                className="cursor-pointer even:bg-muted/30"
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
                <TableCell className="font-medium py-2">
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
                  {!calc ? NO_VALUE : calc.totalScore === null ? `${calc.scoredCriteria} of 7` : calc.totalScore.toFixed(1)}
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {!calc || calc.ps === null ? NO_VALUE : formatPs(calc.ps)}
                </TableCell>
                <TableCell className="text-right py-2 tabular-nums">
                  {ecv !== null ? (
                    <span
                      className={`inline-flex items-center gap-1 ${ecv >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
                    >
                      {ecv >= 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" aria-label="positive" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" aria-label="negative" />
                      )}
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
