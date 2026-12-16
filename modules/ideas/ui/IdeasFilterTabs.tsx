'use client';

import { FilterChip } from '@/shared/components/FilterChip';
import { IDEA_FILTER_TABS, type FilterTab } from './ideas-page-constants';

interface IdeasFilterTabsProps {
  activeTab: FilterTab;
  counts: Record<FilterTab, number>;
  onTabChange: (tab: FilterTab) => void;
}

export function IdeasFilterTabs({ activeTab, counts, onTabChange }: IdeasFilterTabsProps) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter ideas by status">
      {IDEA_FILTER_TABS.map(({ key, label }) => (
        <FilterChip key={key} active={activeTab === key} onClick={() => onTabChange(key)} count={counts[key]}>
          {label}
        </FilterChip>
      ))}
    </div>
  );
}
