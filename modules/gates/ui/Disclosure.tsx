import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

/** A part of a form kept closed under its title, which says how much of it is filled in. */
export function Disclosure({ title, status, children }: { title: string; status: string; children: ReactNode }) {
  return (
    <details className="group rounded-md border">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
        <span>{title}</span>
        <span className="ml-auto text-right text-xs font-normal tabular-nums text-muted-foreground">{status}</span>
      </summary>
      <div className="border-t p-3">{children}</div>
    </details>
  );
}
