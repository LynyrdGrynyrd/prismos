import type { PrismProject } from './prism-project';
import { gatesAhead, gatesFor } from './stage-gate-map';

type PlannedGateDates = NonNullable<PrismProject['projectedGateDates']>;

/**
 * The planned gate dates to store after an edit: each gate ahead takes the date entered for it, and an
 * emptied one goes. A passed gate keeps its plan, which the on-time rate compares with the day it was
 * reached. A date for a gate the process does not hold goes too: no review could ever meet it.
 */
export function plannedGateDates(
  stored: PlannedGateDates | undefined,
  entered: Readonly<Partial<Record<number, string>>>,
  { processVariant, stage }: Pick<PrismProject, 'processVariant' | 'stage'>,
): PlannedGateDates | undefined {
  const ahead = gatesAhead(processVariant, stage);
  const dates = gatesFor(processVariant).flatMap((gate) => {
    const date = ahead.includes(gate) ? entered[gate] : stored?.[String(gate)];
    return date ? [[String(gate), date] as const] : [];
  });
  return dates.length > 0 ? Object.fromEntries(dates) : undefined;
}
