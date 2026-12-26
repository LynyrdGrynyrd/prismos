import { useId } from 'react';
import { RadioPills } from '@/modules/gates/ui/RadioPills';
import { KILL_REASON_LABELS, KillReasonSchema, type KillReason } from '@/modules/projects/model';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';

const OPTIONS = KillReasonSchema.options.map((value) => ({ value, label: KILL_REASON_LABELS[value] }));

/** Why a project was killed. A Kill needs it (`required`); a project killed before it was asked may have none. */
export function KillReasonField({
  value,
  onChange,
  required = false,
  error,
  labelClass = 'text-sm font-medium',
}: {
  value: KillReason | null;
  onChange: (reason: KillReason) => void;
  required?: boolean;
  error?: string | undefined;
  labelClass?: string;
}) {
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2">
      <p className={labelClass}>Reason {required && <RequiredMark />}</p>
      <RadioPills
        aria-label="Reason"
        aria-required={required}
        {...(error && { 'aria-invalid': true, 'aria-describedby': errorId })}
        options={OPTIONS}
        value={value}
        onChange={(reason) => reason && onChange(reason)}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
