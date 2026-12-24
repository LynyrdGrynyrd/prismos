import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';

/** Says once, on each auth page and in Settings, what kind of mode this is. DB mode only. */
export function PreviewNotice({ className }: { className?: string }) {
  const { Icon, text, callout } = STATUS_TONE.info;
  return (
    <div role="note" className={cn('flex items-start gap-2 rounded-lg border p-3 text-sm', callout, className)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', text)} aria-hidden="true" />
      Accounts and shared data are an experimental preview. Keep your own backups.
    </div>
  );
}
