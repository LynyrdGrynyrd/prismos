'use client';

import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { Button } from '@/shared/ui/button';
import { isThreshold, type CriteriaAnswers, type GateCriteria } from '@/modules/gates/model/gate-criteria';
import type { MeasuredAnswer } from '@/modules/gates/model/gate-numbers';
import { ChecklistAnswerLabel } from './Checklist';
import { RadioPills } from './RadioPills';

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/** A criterion the project's own number answers. */
function Measured({ criterion, answer: { met, value } }: { criterion: string; answer: MeasuredAnswer }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
      <span>{criterion}</span>
      <span className="flex shrink-0 items-center gap-3 font-medium tabular-nums">
        {value}
        <ChecklistAnswerLabel answer={met ? 'yes' : 'no'} />
      </span>
    </div>
  );
}

/**
 * The gate's own criteria: each must-meet Yes or No, with one button for the usual case, and each
 * should-meet scored 1 to 10, or Yes or No when it states a threshold, or left blank (a click on the
 * answer takes it back). One the project's own numbers answer shows the number and the answer instead.
 */
export function GateCriteriaFields({
  criteria,
  answers,
  measured,
  required,
  error,
  onMustMeet,
  onShouldMeet,
}: {
  criteria: GateCriteria;
  answers: CriteriaAnswers;
  measured: Partial<Record<string, MeasuredAnswer>>;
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
              onClick={() => onMustMeet(Object.fromEntries(criteria.mustMeet.map((criterion) => [criterion, measured[criterion]?.met ?? true])))}
            >
              All met
            </Button>
          </div>
          <ul className="flex flex-col divide-y divide-border">
            {criteria.mustMeet.map((criterion, index) => {
              const met = mustMeet[criterion];
              const missing = error !== undefined && met === undefined;
              const known = measured[criterion];
              if (known) {
                return (
                  <li key={criterion} className="py-1.5">
                    <Measured criterion={criterion} answer={known} />
                  </li>
                );
              }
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
          {criteria.shouldMeet.map((criterion, index) => {
            const { [criterion]: answer, ...others } = shouldMeet;
            const id = `should-meet-${index}`;
            const known = measured[criterion];
            if (known) return <Measured key={criterion} criterion={criterion} answer={known} />;
            if (isThreshold(criterion)) {
              return (
                <div key={criterion} className="flex items-center justify-between gap-3">
                  <span id={id} className="text-sm">{criterion}</span>
                  <RadioPills
                    clearable
                    className="shrink-0 flex-nowrap"
                    aria-labelledby={id}
                    options={YES_NO}
                    value={typeof answer !== 'boolean' ? null : answer ? 'yes' : 'no'}
                    onChange={(next) => onShouldMeet(next === null ? others : { ...others, [criterion]: next === 'yes' })}
                  />
                </div>
              );
            }
            return (
              <div key={criterion} className="flex flex-col gap-1">
                <span className="text-sm">{criterion}</span>
                <ScoreButtonGroup
                  label={criterion}
                  value={typeof answer === 'number' ? answer : null}
                  onChange={(next) => onShouldMeet(next === answer ? others : { ...others, [criterion]: next })}
                />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
