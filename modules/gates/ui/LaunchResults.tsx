import type { LaunchResult } from '@/modules/gates/model/value-realization';
import { STATUS_TONE } from '@/shared/components/status-tone';

/** How a launch did against its plan: each result in words, with the icon and color of good or bad news. */
export function LaunchResults({ results }: { results: readonly LaunchResult[] }) {
  if (results.length === 0) return null;
  return (
    <ul aria-label="Against the plan" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {results.map(({ label, text, good }) => {
        const { Icon, text: color } = STATUS_TONE[good ? 'success' : 'danger'];
        return (
          <li key={label} className="flex items-center gap-1.5">
            <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
            <span className="text-muted-foreground">{label}</span>
            <span className={`font-semibold ${color}`}>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}
