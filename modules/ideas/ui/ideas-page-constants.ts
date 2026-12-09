'use client';

import type { IdeaStatus } from '@/modules/ideas/model/idea-model';

export type FilterTab = 'all' | IdeaStatus;

export const IDEA_FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under-review', label: 'Under Review' },
  { key: 'promoted', label: 'Promoted' },
  { key: 'declined', label: 'Declined' },
];
