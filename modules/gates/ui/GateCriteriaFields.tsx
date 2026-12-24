'use client';

import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { Button } from '@/shared/ui/button';
import type { CriteriaAnswers, GateCriteria } from '@/modules/gates/model/gate-criteria';
import { RadioPills } from './RadioPills';

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/**
 * The gate's own criteria: each must-meet Yes or No, with one button for the usual case, and each
 * should-meet scored 1 to 10 or left blank (a click on the score takes it back).
 */
export function GateCriteriaFields({
  criteria,
  answers,
  required,
  error,
  onMustMeet,
  onShouldMeet,
}: {
  criteria: GateCriteria;
  answers: CriteriaAnswers;
  /** Whether the decision chosen needs every must-meet answered. */
  required: boolean;
  error: string | undefined;
  onMustMeet: (answers: CriteriaAnswers['mustMeet']) => void;
  onShouldMeet: (answers: CriteriaAnswers['shouldMeet']) => void;
}) {
  const { mustMeet, shouldMeet } = answers;
  return (
    <>
      {criteria.mustMeet.length > 0 && (
        <div role="group" aria-labelledby="must-meet-label" className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p id="must-meet-label" className="text-sm font-medium">
              Must meet {required && <RequiredMark />}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onMustMeet(Object.fromEntries(criteria.mustMeet.map((criterion) => [criterion, true])))}
            >
              All met
            </Button>
          </div>
          <ul className="flex flex-col divide-y divide-border">
            {criteria.mustMeet.map((criterion, index) => {
              const met = mustMeet[criterion];
              const missing = error !== undefined && met === undefined;
              return (
                <li key={criterion} className="flex items-center justify-between gap-3 py-1.5">
                  <span id={`must-meet-${index}`} className="text-sm">
                    {criterion}
                  </span>
                  <RadioPills
                    className="shrink-0 flex-nowrap"
                    aria-labelledby={`must-meet-${index}`}
                    aria-required={required}
                    aria-invalid={missing ? true : undefined}
                    aria-describedby={missing ? 'must-meet-error' : undefined}
                    options={YES_NO}
                    value={met === undefined ? null : met ? 'yes' : 'no'}
                    onChange={(answer) => onMustMeet({ ...mustMeet, [criterion]: answer === 'yes' })}
                  />
                </li>
              );
            })}
          </ul>
          {error && <FieldError id="must-meet-error">{error}</FieldError>}
        </div>
      )}

      {criteria.shouldMeet.length > 0 && (
        <div role="group" aria-labelledby="should-meet-label" className="flex flex-col gap-2">
          <p id="should-meet-label" className="text-sm font-medium">
            Should meet
          </p>
          {criteria.shouldMeet.map((criterion) => {
            const score = shouldMeet[criterion] ?? null;
            return (
              <div key={criterion} className="flex flex-col gap-1">
                <span className="text-sm">{criterion}</span>
                <ScoreButtonGroup
                  label={criterion}
                  value={score}
                  onChange={(next) => {
                    const { [criterion]: _previous, ...rest } = shouldMeet;
                    onShouldMeet(next === score ? rest : { ...rest, [criterion]: next });
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
