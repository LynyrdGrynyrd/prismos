'use client';

import { IDEA_FILTER_TABS, type FilterTab } from './ideas-page-constants';

interface IdeasFilterTabsProps {
  activeTab: FilterTab;
  counts: Record<FilterTab, number>;
  onTabChange: (tab: FilterTab) => void;
}

export function IdeasFilterTabs({ activeTab, counts, onTabChange }: IdeasFilterTabsProps) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter ideas by status">
      {IDEA_FILTER_TABS.map(({ key, label }) => (
        <button
          key={key}
          role="tab"
          aria-selected={activeTab === key}
          onClick={() => onTabChange(key)}
          className={[
            'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors',
            activeTab === key
              ? 'bg-[#1e3a5f] text-white'
              : 'bg-muted text-muted-foreground hover:bg-muted/80',
          ].join(' ')}
        >
          {label}{' '}
          <span
            className={[
              'inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1 text-xs font-semibold',
              activeTab === key
                ? 'bg-white/20 text-white'
                : 'bg-background text-foreground',
            ].join(' ')}
          >
            {counts[key]}
          </span>
        </button>
      ))}
    </div>
  );
}
