'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Project } from '@/types/project';
import { formatCurrency, formatDate } from '@/lib/format-utils';

export function EvaluationsTab({
  project,
  onRunEvaluation,
}: {
  project: Project;
  onRunEvaluation?: () => void;
}) {
  const evaluations = project.evaluations
    .slice()
    .sort((left, right) => Date.parse(right.evaluationDate) - Date.parse(left.evaluationDate));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>PRISM Evaluations</CardTitle>
        <Button onClick={onRunEvaluation} disabled={!onRunEvaluation}>Run New Evaluation</Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {evaluations.length > 0 ? evaluations.map((evaluation) => {
          const activeScenario = evaluation.scenarios.find(
            (scenario) => scenario.scenarioId === evaluation.activeScenarioId,
          );

          return (
            <div key={evaluation.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{formatDate(evaluation.evaluationDate)}</p>
                  <p className="text-sm text-muted-foreground">Triggered by {evaluation.triggeredBy}</p>
                </div>
                {activeScenario ? (
                  <div className="text-right text-sm">
                    <p className="font-semibold">ECV {formatCurrency(activeScenario.calculations.ecv)}</p>
                    <p className="text-muted-foreground">Ps {activeScenario.calculations.ps.toFixed(1)}%</p>
                  </div>
                ) : null}
              </div>
            </div>
          );
        }) : <p className="text-sm text-muted-foreground">No PRISM evaluations saved yet.</p>}
      </CardContent>
    </Card>
  );
}
