'use client';

import { cn } from '@/lib/utils';
import { useStore } from '@/store';

const EMPTY: never[] = [];

function densityOpacity(count: number): string {
  if (count >= 3) return 'opacity-100';
  if (count === 2) return 'opacity-80';
  if (count === 1) return 'opacity-65';
  return 'opacity-40';
}

export type RiskCellSelection = {
  likelihood: number;
  impact: number;
};

function getSeverityTone(score: number) {
  if (score >= 16) {
    return {
      cell: 'bg-red-500/18 dark:bg-red-500/20',
      dot: 'bg-red-500',
    };
  }

  if (score >= 10) {
    return {
      cell: 'bg-orange-500/18 dark:bg-orange-500/20',
      dot: 'bg-orange-500',
    };
  }

  if (score >= 5) {
    return {
      cell: 'bg-amber-500/18 dark:bg-amber-500/20',
      dot: 'bg-amber-500',
    };
  }

  return {
    cell: 'bg-emerald-500/18 dark:bg-emerald-500/20',
    dot: 'bg-emerald-500',
  };
}

export function RiskMatrix({
  selectedCell,
  onSelectCell,
}: {
  selectedCell: RiskCellSelection | null;
  onSelectCell: (cell: RiskCellSelection | null) => void;
}) {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const risks = portfolioConfig?.riskRegister ?? EMPTY;
  const likelihoodLevels = [5, 4, 3, 2, 1];
  const impactLevels = [1, 2, 3, 4, 5];

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm">
      <div className="mb-4">
        <h2 className="text-xl font-semibold">Portfolio Risk Matrix</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Select a cell to filter the risk register below.
        </p>
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-4">
        <div className="flex flex-col items-center justify-between py-4 text-xs font-semibold text-muted-foreground">
          <span className="-rotate-90 whitespace-nowrap">Likelihood</span>
          {likelihoodLevels.map((level) => (
            <span key={level}>{level}</span>
          ))}
        </div>

        <div>
          <div className="grid aspect-square grid-cols-5 grid-rows-5 gap-1 rounded-xl border border-border/60 bg-background p-1">
            {likelihoodLevels.flatMap((likelihood) =>
              impactLevels.map((impact) => {
                const score = likelihood * impact;
                const tone = getSeverityTone(score);
                const cellRisks = risks.filter(
                  (risk) => risk.likelihood === likelihood && risk.impact === impact,
                );
                const isSelected =
                  selectedCell?.likelihood === likelihood && selectedCell?.impact === impact;
                const densityClass = densityOpacity(cellRisks.length);

                return (
                  <button
                    key={`${likelihood}-${impact}`}
                    type="button"
                    onClick={() =>
                      onSelectCell(isSelected ? null : { likelihood, impact })
                    }
                    className={cn(
                      'relative flex min-h-0 flex-col rounded-lg border border-border/40 p-2 text-left transition-transform hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      tone.cell,
                      densityClass,
                      isSelected && 'ring-2 ring-primary ring-offset-2 opacity-100',
                    )}
                  >
                    <span className="text-[10px] font-semibold text-muted-foreground">
                      {likelihood}×{impact}
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {cellRisks.map((risk) => (
                        <span
                          key={risk.id}
                          className={cn('h-3.5 w-3.5 rounded-full', tone.dot)}
                          title={`${risk.description} (${risk.owner})`}
                        />
                      ))}
                    </div>
                    <span className="mt-auto pt-2 text-[11px] font-medium text-foreground/80">
                      {cellRisks.length} risk{cellRisks.length === 1 ? '' : 's'}
                    </span>
                  </button>
                );
              }),
            )}
          </div>

          <div className="mt-3 grid grid-cols-5 text-center text-xs font-semibold text-muted-foreground">
            {impactLevels.map((level) => (
              <span key={level}>{level}</span>
            ))}
          </div>
          <p className="mt-1 text-center text-sm font-medium">Impact</p>
        </div>
      </div>
    </div>
  );
}
