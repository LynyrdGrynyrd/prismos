'use client';

import { ArrowUpDown, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { impactCategoryLabel, impactTargetLabel } from '@/lib/impact-utils';
import { formatCurrencyShort, formatDate } from '@/lib/format-utils';
import { useStore } from '@/store';
import type { ImpactCategory, ImpactEntry } from '@/types/impact';

const EMPTY: never[] = [];

const CURRENCY_CATEGORIES = new Set<ImpactCategory>(['research-funding-attracted', 'capital-invested', 'economic-impact']);

type SortField = 'date' | 'project' | 'category' | 'value';

function formatImpactValue(entry: ImpactEntry) {
  if (CURRENCY_CATEGORIES.has(entry.category)) {
    return formatCurrencyShort(entry.value);
  }

  return `${entry.value.toLocaleString()} ${entry.unit}`.trim();
}

export function ImpactLedger({
  entries,
  selectedCategory,
  selectedProjectId,
  onSort,
  sortField,
  sortDirection,
  onEdit,
  onDelete,
}: {
  entries: ImpactEntry[];
  selectedCategory: ImpactCategory | 'all';
  selectedProjectId: string | 'all';
  onSort: (field: SortField) => void;
  sortField: SortField;
  sortDirection: 'asc' | 'desc';
  onEdit?: (entry: ImpactEntry) => void;
  onDelete?: (id: string) => void;
}) {
  const projects = useStore((state) => state.projects);
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const fundingSources = portfolioConfig?.fundingSources ?? EMPTY;

  function projectName(projectId: string) {
    return projects.find((project) => project.id === projectId)?.name ?? projectId;
  }

  function fundingName(fundingSourceId?: string) {
    return fundingSourceId ? (fundingSources.find((source) => source.id === fundingSourceId)?.name ?? fundingSourceId) : '—';
  }

  function sortable(label: string, field: SortField) {
    const active = sortField === field;

    return (
      <Button variant="ghost" className="-ml-3 h-8 px-3" aria-label={`Sort by ${label}, currently ${active ? sortDirection : 'none'}`} onClick={() => onSort(field)}>
        {label}
        <ArrowUpDown className="h-4 w-4" />
        {active ? <span className="text-xs text-muted-foreground">{sortDirection}</span> : null}
      </Button>
    );
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card shadow-sm">
      <div className="flex flex-wrap gap-2 border-b px-4 py-3 text-xs text-muted-foreground">
        <span>Showing {entries.length} entries</span>
        <span>•</span>
        <span>{selectedCategory === 'all' ? 'All categories' : impactCategoryLabel(selectedCategory)}</span>
        <span>•</span>
        <span>{selectedProjectId === 'all' ? 'All projects' : projectName(selectedProjectId)}</span>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{sortable('Date', 'date')}</TableHead>
            <TableHead scope="col">{sortable('Project', 'project')}</TableHead>
            <TableHead scope="col">{sortable('Category', 'category')}</TableHead>
            <TableHead scope="col">{sortable('Value', 'value')}</TableHead>
            <TableHead scope="col">Funding Source</TableHead>
            <TableHead scope="col">Reported By</TableHead>
            <TableHead scope="col">Target</TableHead>
            <TableHead scope="col">Evidence</TableHead>
            {(onEdit || onDelete) && <TableHead scope="col">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.length > 0 ? entries.map((entry) => (
            <TableRow key={entry.id}>
              <TableCell>{formatDate(entry.date)}</TableCell>
              <TableCell className="font-medium">{projectName(entry.projectId)}</TableCell>
              <TableCell>{impactCategoryLabel(entry.category)}</TableCell>
              <TableCell>{formatImpactValue(entry)}</TableCell>
              <TableCell>{fundingName(entry.fundingSourceId)}</TableCell>
              <TableCell>{entry.reportedBy ?? '—'}</TableCell>
              <TableCell>{entry.federalTarget ? impactTargetLabel(entry.federalTarget) : '—'}</TableCell>
              <TableCell className="max-w-[260px] truncate">{entry.evidenceNote ?? '—'}</TableCell>
              {(onEdit || onDelete) && (
                <TableCell>
                  <div className="flex gap-1">
                    {onEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => onEdit(entry)}
                        aria-label="Edit entry"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {onDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => onDelete(entry.id)}
                        aria-label="Delete entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </TableCell>
              )}
            </TableRow>
          )) : (
            <TableRow>
              <TableCell colSpan={(onEdit || onDelete) ? 9 : 8} className="text-center text-sm text-muted-foreground">
                No impact entries match the current filters.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
