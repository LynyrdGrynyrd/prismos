import { TrendingDown, TrendingUp } from 'lucide-react';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { getStageLabel, type PrismProject } from '@/modules/projects/model';
import { calculateBudgetVariance } from '@/modules/projects/model/budget-variance';

/** What the finished stages cost against their plan. Shows nothing until a stage has both numbers. */
export function BudgetVarianceCard({ project }: { project: PrismProject }) {
  const { stages, status, totalPlanned, totalActual, varianceAbsolute, variancePercent } = calculateBudgetVariance(project);
  if (totalPlanned === null || totalActual === null || varianceAbsolute === null || variancePercent === null) return null;

  const percent = `${Math.abs(variancePercent).toFixed(1)}%`;
  const rows = [
    { term: 'Planned', value: formatCurrencyShort(totalPlanned) },
    { term: 'Spent', value: formatCurrencyShort(totalActual) },
    { term: varianceAbsolute < 0 ? 'Left over' : 'Over', value: formatCurrencyShort(Math.abs(varianceAbsolute)) },
  ];
  return (
    <Card>
      <CardHeader className="pb-2">
        <SectionHeader title="Budget Status" className="mb-0" />
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3">
        {status === 'over-budget' ? (
          <StatusBadge tone="danger" icon={TrendingUp}>{percent} over plan</StatusBadge>
        ) : status === 'under-budget' ? (
          <StatusBadge tone="neutral" icon={TrendingDown}>{percent} under plan</StatusBadge>
        ) : (
          <StatusBadge tone="success">On plan</StatusBadge>
        )}
        <p className="text-sm font-medium">{stages.map((stage) => getStageLabel(stage, project.processVariant)).join(', ')}</p>
        <dl className="w-full space-y-1 text-sm">
          {rows.map(({ term, value }) => (
            <div key={term} className="flex justify-between">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
