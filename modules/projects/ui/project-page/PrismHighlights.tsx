import { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import { calculateAiJury, rankCriteriaByImpact, type CriterionImpact, type PsModelConfig } from '@/modules/prism/model';
import { currentEvaluation, isPrismComplete, type PrismProject } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatSigned } from '@/shared/lib/format-utils';
import { Card, CardContent } from '@/shared/ui/card';

function Impacts({ title, rows }: { title: string; rows: readonly CriterionImpact[] }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-1 text-xs text-muted-foreground">{title}</p>
      {rows.length === 0 ? (
        <p>None</p>
      ) : (
        <ul aria-labelledby={id} className="flex flex-col gap-1">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3">
              <span>{row.name}</span>
              <span className="font-semibold tabular-nums">{formatSigned(row.impact)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * What lifts and what lowers the PRISM score, and the AI raters' consensus beside it. Nothing before
 * all 7 criteria are scored or an AI run is in, nor for an AI-adoption project (`currentEvaluation`).
 */
export function PrismHighlights({ project, psModel }: { project: PrismProject; psModel: PsModelConfig }) {
  const evaluation = currentEvaluation(project);
  if (!evaluation) return null;
  const jury = calculateAiJury(evaluation, psModel);
  const impact = isPrismComplete(evaluation.calculations) ? rankCriteriaByImpact(evaluation.calculations.mainScores) : null;
  if (impact === null && jury.median === null) return null;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 text-sm">
        <SectionHeader title="PRISM Profile" className="mb-0" />
        {impact && (
          <>
            <Impacts title="Top strengths" rows={impact.rows.filter((row) => row.impact > 0).slice(0, 3)} />
            <Impacts title="Biggest weakness" rows={impact.weaknesses} />
          </>
        )}
        {jury.median !== null && (
          <p className="flex items-center justify-between">
            <span className="text-muted-foreground">AI consensus</span>
            {jury.consensus === null ? (
              <span className="inline-flex items-center gap-1">
                <AlertTriangle role="img" aria-label="Warning" className="h-3.5 w-3.5 text-warning" />
                No consensus
              </span>
            ) : (
              <span className="font-semibold tabular-nums">{jury.consensus.toFixed(1)}</span>
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
