import type { Ref } from 'react';
import { Button } from '@/shared/ui/button';
import { labelize } from '@/shared/lib/format-utils';
import { RiskLevelSchema, type RiskLevel } from '@/modules/projects/model';

/** Low, Medium and High as pressed buttons. A missed pick is named on the group by `errorId`. */
export function LevelChoice({ label, value, onChange, errorId, firstRef }: {
  label: string;
  value: string | undefined;
  onChange: (level: RiskLevel) => void;
  errorId?: string | undefined;
  /** The first button, which a submit that misses the pick focuses. */
  firstRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <div role="group" aria-label={label} aria-describedby={errorId} data-invalid={errorId !== undefined} className="flex gap-1">
      {RiskLevelSchema.options.map((level, index) => (
        <Button
          key={level}
          ref={index === 0 ? firstRef : undefined}
          type="button"
          size="sm"
          variant={value === level ? 'default' : 'outline'}
          aria-pressed={value === level}
          className="h-8"
          onClick={() => onChange(level)}
        >
          {labelize(level)}
        </Button>
      ))}
    </div>
  );
}
