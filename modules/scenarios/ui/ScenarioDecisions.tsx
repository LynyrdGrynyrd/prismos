'use client';

import Link from 'next/link';
import { CircleDashed, CirclePause, CirclePlay } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrencyShort, formatResources, labelize } from '@/shared/lib/format-utils';
import { cn } from '@/shared/lib/utils';
import { closingGate, type PrismProject } from '@/modules/projects/model';
import { scenarioDecisions } from '@/modules/scenarios/model/scenario-engine';
import type { ScenarioDecision } from '@/modules/scenarios/model/scenario';

/** Where the project stands now, against what the scenario asks of it. */
function standing({ project, decision, changes }: ScenarioDecision): string {
  if (decision === 'fund' && !changes) return 'Runs already';
  if (decision === 'hold' && !changes) return 'On hold already';
  return `${labelize(project.status)} now`;
}

function DecisionRow({ row }: { row: ScenarioDecision }) {
  const { project } = row;
  const gate = closingGate(project.processVariant, project.stage);
  const label = gate === null ? 'Open project' : `Gate ${gate} review`;
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-sm font-medium">{project.name}</p>
        <p className="text-xs text-muted-foreground">
          {standing(row)} · {row.notValued ?? `ECV ${formatCurrencyShort(project.financials.ecv ?? 0)}`} ·{' '}
          {formatResources(project.financials.resourcesRemaining, project.financials.resourcesRemainingUnit)} still ahead
        </p>
      </div>
      {/* A decision is recorded in the project's gate review, which its page opens from the top. */}
      <Link
        href={`/pipeline/${project.id}`}
        aria-label={`${label}: ${project.name}`}
        className="shrink-0 rounded-sm text-sm underline underline-offset-4 hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
      </Link>
    </li>
  );
}

/** What the selection asks the gatekeepers to decide, each with the gate review that records it. */
export function ScenarioDecisions({ projects, includedIds }: { projects: PrismProject[]; includedIds: string[] }) {
  const rows = scenarioDecisions(projects, includedIds);
  if (rows.length === 0) return null;
  const notValued = rows.filter((row) => row.decision === 'not-valued');
  const columns = [
    { title: 'Fund', Icon: CirclePlay, rows: rows.filter((row) => row.decision === 'fund') },
    { title: 'Hold', Icon: CirclePause, rows: rows.filter((row) => row.decision === 'hold') },
    ...(notValued.length > 0 ? [{ title: 'Not valued yet', Icon: CircleDashed, rows: notValued }] : []),
  ];
  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-2">
        <SectionHeader title="Decisions" className="mb-0" />
      </CardHeader>
      <CardContent className={cn('grid gap-x-8 gap-y-4 md:grid-cols-2', columns.length === 3 && 'xl:grid-cols-3')}>
        {columns.map(({ title, Icon, rows: decisions }) => (
          <div key={title}>
            <h3 className="flex items-center gap-1.5 text-base font-semibold">
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              {title} {decisions.length}
            </h3>
            <ul aria-label={title} className="divide-y">
              {decisions.map((row) => (
                <DecisionRow key={row.project.id} row={row} />
              ))}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
