import { AlertTriangle } from 'lucide-react';
import { mrlLag, type PrismProject } from '@/modules/projects/model';

/** "MRL lags TRL by N" with a warning icon, when MRL trails TRL by 2 or more; nothing otherwise. */
export function MrlLagFlag({ project, className = '' }: { project: Pick<PrismProject, 'trl' | 'mrl'>; className?: string }) {
  const lag = mrlLag(project);
  if (lag === null) return null;

  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${className}`}>
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--viz-warning)' }} aria-hidden="true" />
      MRL lags TRL by {lag}
    </span>
  );
}
