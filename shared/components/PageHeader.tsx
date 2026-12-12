import type { ReactNode } from 'react';

/**
 * The one page header (U-22): the page's h1, a `label` beside it that describes it (outside the
 * heading), and the page's actions in a row that wraps under it when narrow.
 */
export function PageHeader({ title, label, actions }: { title: string; label?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {label}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
