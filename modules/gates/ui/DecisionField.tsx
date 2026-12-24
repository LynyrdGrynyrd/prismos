'use client';

import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import type { GateReviewDecision } from '@/modules/gates/model/gate-review';
import { GATE_REVIEW_DECISION_META, GATE_REVIEW_DECISION_ORDER } from './gate-review-meta';
import { RadioPills } from './RadioPills';

/** Go, Conditional Go, Kill, Hold or Recycle. `goBlocked` says why a plain Go is not on offer. */
export function DecisionField({
  value,
  onChange,
  goBlocked,
  error,
}: {
  value: GateReviewDecision | null;
  onChange: (decision: GateReviewDecision) => void;
  goBlocked: string | null;
  error: string | undefined;
}) {
  const { Icon, callout, text } = STATUS_TONE.warning;
  const described = [goBlocked && 'go-blocked', error && 'decision-error'].filter(Boolean).join(' ');
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">
        Decision <RequiredMark />
      </p>
      <RadioPills
        aria-label="Gate decision"
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
        className="gap-2"
        pillClass="border-2 px-3 py-2 text-sm font-semibold"
        options={GATE_REVIEW_DECISION_ORDER.map((decision) => {
          const { icon, label, buttonClass } = GATE_REVIEW_DECISION_META[decision];
          return {
            value: decision,
            label: (
              <>
                {icon()}
                {label}
              </>
            ),
            selectedClass: buttonClass,
            disabled: decision === 'go' && goBlocked !== null,
          };
        })}
        value={value}
        onChange={(decision) => decision && onChange(decision)}
      />
      {goBlocked && (
        <p id="go-blocked" role="status" className={cn('flex items-start gap-2 rounded-md border p-3 text-sm', callout)}>
          <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', text)} aria-hidden="true" />
          {goBlocked}
        </p>
      )}
      {error && <FieldError id="decision-error">{error}</FieldError>}
    </div>
  );
}
