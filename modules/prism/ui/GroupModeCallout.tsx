'use client';

import { Info, X } from 'lucide-react';
import { useState } from 'react';

const GROUP_CALLOUT_KEY = 'prismos-group-mode-callout-dismissed';

export function GroupModeCallout() {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(GROUP_CALLOUT_KEY) === 'true';
  });

  if (dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(GROUP_CALLOUT_KEY, 'true');
  };

  return (
    <div
      role="status"
      className="mt-4 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="flex-1">
        <strong>Group Mode</strong> enables multi-rater PRISM evaluation. The score comes from team raters only.
        Add AI raters by pasting AI-generated JSON scores: the AI jury compares the models&apos; consensus with
        the team. Criteria where the team&apos;s raters (σ) or the team and the AI consensus differ by more than 1.5
        surface for facilitated discussion.
      </p>
      <button
        type="button"
        onClick={handleDismiss}
        className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
        aria-label="Dismiss group mode callout"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
