import Link from 'next/link';
import { cn } from '@/shared/lib/utils';

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  /** What prints at the bar's end; the value by default. */
  valueLabel?: string;
  /** A `--viz-*` token: context gray, or the point the title names. */
  color: string;
  /** Where the bar leads; the whole row is then a link. */
  href?: string;
}

/**
 * A horizontal bar list in plain HTML (U-31): it draws with the page, needs no chart library, and
 * keeps the chart rules: bars from zero, a label at each bar's end, a zero bar with its "0". The
 * list is named by `label`, the chart's title.
 */
export function BarList({ label, items }: { label: string; items: readonly BarListItem[] }) {
  const most = Math.max(0, ...items.map((item) => item.value));
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {items.map((item) => {
        const row = (
          <>
            <span className="truncate text-right text-xs text-muted-foreground">{item.label}</span>
            {/* The longest bar fills the track; the padding keeps room for its label. */}
            <span className="flex min-w-0 items-center gap-2 pr-12">
              <span
                aria-hidden="true"
                className="h-7 shrink-0 rounded-r [print-color-adjust:exact]"
                style={{ width: most === 0 ? 0 : `${(item.value / most) * 100}%`, background: item.color }}
              />
              <span className="text-xs tabular-nums text-foreground">{item.valueLabel ?? item.value}</span>
            </span>
          </>
        );
        const layout = 'grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3';
        return (
          <li key={item.key}>
            {item.href ? (
              // No viewport prefetch: a dashboard shows up to 11 bars, and each type chip changes their hrefs.
              <Link
                href={item.href}
                prefetch={false}
                className={cn(
                  layout,
                  'rounded-sm hover:bg-muted/50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                {row}
              </Link>
            ) : (
              <div className={layout}>{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
