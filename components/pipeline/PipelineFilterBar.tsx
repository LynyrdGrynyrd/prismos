'use client';

import { useMemo } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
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
import { useStore } from '@/store';
import { labelize } from '@/lib/format-utils';

export interface PipelineFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  stageFilter: string[];
  onStageFilterChange: (values: string[]) => void;
  innovationTypeFilter: string[];
  onInnovationTypeFilterChange: (values: string[]) => void;
  statusFilter: string[];
  onStatusFilterChange: (values: string[]) => void;
  onClearFilters: () => void;
}

function FilterDropdown({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 gap-2 rounded-lg">
          <span>{label}</span>
          {selected.length > 0 ? (
            <Badge variant="secondary">{selected.length}</Badge>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option}
            checked={selected.includes(option)}
            onCheckedChange={() => onToggle(option)}
          >
            {labelize(option)}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PipelineFilterBar({
  searchQuery,
  onSearchChange,
  stageFilter,
  onStageFilterChange,
  innovationTypeFilter,
  onInnovationTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
}: PipelineFilterBarProps) {
  const prismProjects = useStore((state) => state.prismProjects);

  const filterOptions = useMemo(() => {
    const stages = Array.from(new Set(prismProjects.map((p) => p.stage))).sort();
    const innovationTypes = Array.from(
      new Set(prismProjects.map((p) => p.innovationType)),
    ).sort();
    const statuses = Array.from(
      new Set(prismProjects.map((p) => p.status)),
    ).sort();
    return { stages, innovationTypes, statuses };
  }, [prismProjects]);

  const activeCount =
    stageFilter.length +
    innovationTypeFilter.length +
    statusFilter.length +
    (searchQuery.trim() ? 1 : 0);

  function toggleValue(current: string[], value: string, onChange: (v: string[]) => void) {
    if (current.includes(value)) {
      onChange(current.filter((item) => item !== value));
    } else {
      onChange([...current, value]);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[240px] flex-1 xl:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search projects..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
          </div>

          <FilterDropdown
            label="Stage"
            options={filterOptions.stages}
            selected={stageFilter}
            onToggle={(v) => toggleValue(stageFilter, v, onStageFilterChange)}
          />
          <FilterDropdown
            label="Innovation Type"
            options={filterOptions.innovationTypes}
            selected={innovationTypeFilter}
            onToggle={(v) =>
              toggleValue(innovationTypeFilter, v, onInnovationTypeFilterChange)
            }
          />
          <FilterDropdown
            label="Status"
            options={filterOptions.statuses}
            selected={statusFilter}
            onToggle={(v) => toggleValue(statusFilter, v, onStatusFilterChange)}
          />
        </div>

        <div className="flex items-center gap-2">
          {activeCount > 0 ? (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              <X className="h-4 w-4" />
              Clear ({activeCount})
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
