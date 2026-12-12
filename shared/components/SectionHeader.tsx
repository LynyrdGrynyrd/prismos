import { cn } from '@/shared/lib/utils';

/**
 * The one section title (U-22): an h2 in the display serif (app/globals.css), small and spaced, with
 * a rule to its right, drawn as a border so it prints; smaller in print. In a row with controls, pass
 * `className="mb-0 flex-1"`.
 */
export function SectionHeader({ title, id, className }: { title: string; id?: string; className?: string }) {
  return (
    <h2
      id={id}
      className={cn(
        'mb-3 flex min-w-0 items-center gap-3 text-sm font-semibold uppercase tracking-widest text-navy-800 after:flex-1 after:border-t after:border-border dark:text-slate-300 print:mb-2 print:text-xs',
        className,
      )}
    >
      {title}
    </h2>
  );
}
