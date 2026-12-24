'use client';

import { Fragment } from 'react';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { labelize } from '@/shared/lib/format-utils';
import { isActiveProject, openRisksAcross, riskBand, type PrismProject, type RiskLevel } from '@/modules/projects/model';

const LIKELIHOOD_ROWS: RiskLevel[] = ['high', 'medium', 'low']; // top → bottom
const IMPACT_COLS: RiskLevel[] = ['low', 'medium', 'high']; // left → right

// The band is ordered, so the cells take one ramp, a tint of the text color, as the newness
// matrix's do. Status colors stay reserved for status. Medium stays at 2% so a gray bubble keeps
// 3:1 on it in light mode; High holds only navy bubbles. Each cell names its band as well.
const BAND_SHADE: Record<RiskLevel, number> = { low: 0, medium: 2, high: 8 };

/** Bubble diameters as a share of the cell's width, %: area tracks the count, and the smallest stays visible. */
const MAX_D = 36;
const MIN_D = 12;

export const RISK_BAND_NOTE =
  "Open risks of active projects. Band: likelihood × impact, each low 1, medium 2, high 3; High from 6, Medium at 3 or 4. PrismOS's convention, not Cooper's.";

/** Where the open risks of the active projects sit on the 3 × 3 grid of likelihood by impact. */
export function RiskHeatMap({ projects }: { projects: PrismProject[] }) {
  const open = openRisksAcross(projects.filter(isActiveProject));
  if (open.length === 0) {
    return <ChartFrame title="No Open Risks" notes={RISK_BAND_NOTE}>{null}</ChartFrame>;
  }

  const cells = LIKELIHOOD_ROWS.flatMap((likelihood) =>
    IMPACT_COLS.map((impact) => ({
      likelihood,
      impact,
      band: riskBand({ likelihood, impact }),
      count: open.filter(({ risk }) => risk.likelihood === likelihood && risk.impact === impact).length,
    })),
  );
  const maxCount = Math.max(...cells.map((cell) => cell.count));
  const high = open.filter(({ risk }) => riskBand(risk) === 'high').length;
  const total = `${open.length} Open ${open.length === 1 ? 'Risk' : 'Risks'}`;
  const title = high === 0 ? `None of ${total} in the High Band` : `${high} of ${total} in the High Band`;

  return (
    <ChartFrame
      title={title}
      subtitle="Bubble area: open risks"
      notes={RISK_BAND_NOTE}
      table={{
        columns: [{ label: 'Likelihood' }, { label: 'Impact' }, { label: 'Band' }, { label: 'Open risks', numeric: true }],
        rows: cells.map((cell) => [labelize(cell.likelihood), labelize(cell.impact), labelize(cell.band), cell.count]),
      }}
    >
      <div role="img" aria-label={title} className="mx-auto w-full max-w-md">
        <div className="flex gap-2">
          <div
            className="flex shrink-0 items-center justify-center text-xs font-medium text-muted-foreground"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            aria-hidden="true"
          >
            Likelihood
          </div>
          <div className="grid flex-1 grid-cols-[auto_repeat(3,minmax(0,1fr))]">
            {LIKELIHOOD_ROWS.map((likelihood) => (
              <Fragment key={likelihood}>
                <div className="flex items-center pr-2 text-xs text-muted-foreground" aria-hidden="true">
                  {labelize(likelihood)}
                </div>
                {cells
                  .filter((cell) => cell.likelihood === likelihood)
                  .map((cell) => {
                    const diameter = Math.max(MIN_D, MAX_D * Math.sqrt(cell.count / maxCount));
                    return (
                      <div
                        key={cell.impact}
                        className="relative flex aspect-[4/3] items-center justify-center gap-1 border pt-5 [print-color-adjust:exact]"
                        style={{ backgroundColor: `color-mix(in oklab, var(--color-foreground) ${BAND_SHADE[cell.band]}%, transparent)` }}
                        title={`Likelihood ${labelize(cell.likelihood)}, impact ${labelize(cell.impact)}: ${cell.count} open ${cell.count === 1 ? 'risk' : 'risks'}`}
                      >
                        <span className="absolute left-1.5 top-0.5 text-xs text-muted-foreground" aria-hidden="true">
                          {labelize(cell.band)}
                        </span>
                        {cell.count > 0 && (
                          <>
                            <span
                              className="shrink-0 rounded-full [print-color-adjust:exact]"
                              style={{
                                width: `${diameter}%`,
                                aspectRatio: '1',
                                background: cell.band === 'high' ? 'var(--viz-emphasis)' : 'var(--viz-context)',
                              }}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-semibold tabular-nums" aria-hidden="true">
                              {cell.count}
                            </span>
                          </>
                        )}
                      </div>
                    );
                  })}
              </Fragment>
            ))}
            <div />
            {IMPACT_COLS.map((impact) => (
              <div key={impact} className="pt-1 text-center text-xs text-muted-foreground" aria-hidden="true">
                {labelize(impact)}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-1 pl-6 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
          Impact
        </p>
      </div>
    </ChartFrame>
  );
}
