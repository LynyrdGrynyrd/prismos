import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

/**
 * A field's error line. Give the input aria-describedby={id} (and aria-invalid) so the error is
 * read with it; role="alert" announces the error as it appears.
 */
export function FieldError({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className={cn('text-xs text-destructive', className)}>
      {children}
    </p>
  );
}

/** The mark after a required field's label. Hidden from screen readers, which read the field's own required state. */
export function RequiredMark() {
  return (
    <span className="text-destructive" aria-hidden="true">
      *
    </span>
  );
}
