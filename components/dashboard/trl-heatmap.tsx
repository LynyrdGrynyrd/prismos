'use client';

import { Badge } from '@/components/ui/badge';
import { useStore } from '@/store';

function trlDescription(level?: number): string {
  if (!level) return 'Set a TRL in project detail';
  if (level <= 3) return 'Early-stage research';
  if (level <= 6) return 'Validation and pilot readiness';
  return 'Deployment and commercialization readiness';
}

function trlBlockTone(level?: number) {
  if (!level) return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  if (level <= 3) return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
  if (level <= 6) return 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200';
  return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
}

export function TrlHeatmap() {
  const projects = useStore((state) => state.projects);

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <div key={project.id} className={`rounded-xl border border-border/60 p-4 ${trlBlockTone(project.currentTRL)}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold leading-none">{project.name}</p>
              <p className="mt-2 text-xs opacity-80">{project.partnerName}</p>
            </div>
            <Badge variant="outline">{project.currentTRL ? `TRL ${project.currentTRL}` : 'Unset'}</Badge>
          </div>
          <p className="mt-3 text-xs opacity-80">{trlDescription(project.currentTRL)}</p>
        </div>
      ))}
    </div>
  );
}
