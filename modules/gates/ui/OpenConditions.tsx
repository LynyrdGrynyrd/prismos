'use client';

import { useStore } from '@/composition/store';
import { linkedCustomer, type HeldCondition } from '@/modules/gates/model/gate-conditions';
import type { PrismProject } from '@/modules/projects/model';
import { FieldError } from '@/shared/components/FieldError';
import { Button } from '@/shared/ui/button';
import { ConditionStatusLabel, ConditionText } from './GateConditions';

/** Conditions set at earlier gates: a Go has each marked met or, under a Conditional Go, restated. */
export function OpenConditions({
  carried,
  project,
  restatedIds,
  canRestate,
  onRestate,
  error,
}: {
  carried: HeldCondition[];
  project: PrismProject;
  restatedIds: ReadonlySet<string>;
  canRestate: boolean;
  onRestate: (condition: HeldCondition['condition']) => void;
  error: string | undefined;
}) {
  const markGateConditionMet = useStore((s) => s.markGateConditionMet);
  return (
    <fieldset data-invalid={error ? true : undefined} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Open Conditions</legend>
      <ul aria-label="Open conditions" className="flex flex-col gap-1.5">
        {carried.map(({ condition, review, status }) => {
          const isRestated = status !== 'met' && restatedIds.has(condition.id);
          const stillOpen = status !== 'met' && !isRestated;
          return (
            <li key={condition.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <ConditionStatusLabel status={status} />
              <ConditionText condition={condition} project={project} />
              {isRestated && <span className="text-xs font-medium text-muted-foreground">Restated</span>}
              {stillOpen && !linkedCustomer(condition, project) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-xs"
                  aria-label={`Mark met: ${condition.text}`}
                  onClick={() => markGateConditionMet(review.id, condition.id)}
                >
                  Mark met
                </Button>
              )}
              {stillOpen && canRestate && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 px-2 text-xs"
                  aria-label={`Restate: ${condition.text}`}
                  onClick={() => onRestate(condition)}
                >
                  Restate
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <FieldError>{error}</FieldError>}
    </fieldset>
  );
}
