'use client';

import { useMemo } from 'react';
import { Columns3, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useLegacyProjects } from '@/store/legacy-hooks';
import { useStore } from '@/store';
import type { FilterKey } from '@/store/filter-slice';
import { labelize } from '@/lib/format-utils';

const FILTER_LABELS: Record<FilterKey, string> = {
  stage: 'Stage',
  sector: 'Sector',
  priority: 'Priority',
  fundingSource: 'Funding',
  status: 'Status',
  tier: 'Tier',
};

const SORT_OPTIONS = [
  { field: 'name', direction: 'asc' as const, label: 'Name (A-Z)' },
  { field: 'priority', direction: 'asc' as const, label: 'Priority' },
  { field: 'fundingAmount', direction: 'desc' as const, label: 'Funding (High-Low)' },
  { field: 'partnerName', direction: 'asc' as const, label: 'Partner' },
  { field: 'targetCompletionDate', direction: 'asc' as const, label: 'Target Date' },
];

function FilterDropdown({
  label,
  filterKey,
  options,
}: {
  label: string;
  filterKey: FilterKey;
  options: string[];
}) {
  const values = useStore((state) => state.filters[filterKey]);
  const toggleFilter = useStore((state) => state.toggleFilter);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-2 rounded-lg">
          <span>{label}</span>
          {values.length > 0 ? <Badge variant="secondary">{values.length}</Badge> : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option}
            checked={values.includes(option)}
            onCheckedChange={() => toggleFilter(filterKey, option)}
          >
            {labelize(option)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function FilterBar() {
  const projects = useLegacyProjects();
  const { search, setSearch, viewMode, setViewMode, clearFilters, activeFilterCount, sortField, sortDirection, setSort } = useStore(useShallow((state) => ({
    search: state.search,
    setSearch: state.setSearch,
    viewMode: state.viewMode,
    setViewMode: state.setViewMode,
    clearFilters: state.clearFilters,
    activeFilterCount: state.activeFilterCount,
    sortField: state.sortField,
    sortDirection: state.sortDirection,
    setSort: state.setSort,
  })));

  const filterCount = activeFilterCount();

  const filterOptions = useMemo(() => {
    const collect = (getter: (project: (typeof projects)[number]) => string | undefined) =>
      Array.from(new Set(projects.map(getter).filter((value): value is string => Boolean(value)))).sort();

    return {
      stage: collect((project) => project.stageId),
      sector: collect((project) => project.sector),
      priority: ['high', 'medium', 'low'],
      fundingSource: collect((project) => project.fundingSource),
      status: collect((project) => project.status),
      tier: collect((project) => project.tier),
    } satisfies Record<FilterKey, string[]>;
  }, [projects]);

  const selectedSort = `${sortField}:${sortDirection}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects, partners, leads..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
          </div>

          {(Object.keys(filterOptions) as FilterKey[]).map((filterKey) => (
            <FilterDropdown
              key={filterKey}
              label={FILTER_LABELS[filterKey]}
              filterKey={filterKey}
              options={filterOptions[filterKey]}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedSort}
            onValueChange={(value) => {
              const [field, direction] = value.split(':');
              setSort(field, direction as 'asc' | 'desc');
            }}
          >
            <SelectTrigger className="h-9 w-full sm:w-[180px]">
              <SelectValue placeholder="Sort projects" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={`${option.field}:${option.direction}`} value={`${option.field}:${option.direction}`}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            <Button
              variant={viewMode === 'kanban' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-md"
              onClick={() => setViewMode('kanban')}
            >
              <Columns3 className="h-4 w-4" />
              Kanban
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
              size="sm"
              className="rounded-md"
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid className="h-4 w-4" />
              Grid
            </Button>
          </div>

          {filterCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-4 w-4" />
              Clear ({filterCount})
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
