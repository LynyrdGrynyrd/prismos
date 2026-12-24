'use client';

import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTapTooltip } from '@/shared/hooks/use-tap-tooltip';
import { splitAtTerms, TERMS, type TermId } from '@/shared/lib/terms';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';

/**
 * A term with its one-sentence definition (`shared/lib/terms.ts`), opened by hover, focus or a tap.
 * The word itself is the button. Pass `icon` for an info icon beside a word that already is a
 * heading, a label or a control.
 */
export function Term({ id, children, icon = false }: { id: TermId; children?: ReactNode; icon?: boolean }) {
  const tap = useTapTooltip();
  return (
    // AppShell mounts one provider; this one is for a Term outside it. Nested providers are cheap.
    <TooltipProvider>
      <Tooltip {...tap.root}>
        <TooltipTrigger asChild>
          <button
            type="button"
            {...(icon && { 'aria-label': `What is ${id}?` })}
            {...tap.trigger}
            className={cn(
              // Letters and spacing of the text around it: Tailwind's reset gives a button its own.
              'rounded-sm [font:inherit] [letter-spacing:inherit] [text-transform:inherit] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
              icon
                ? "relative inline-flex shrink-0 align-middle text-muted-foreground after:absolute after:-inset-3 after:content-[''] hover:text-foreground"
                : 'underline decoration-dotted underline-offset-4 hover:decoration-solid',
            )}
          >
            {icon ? <Info className="size-3.5" aria-hidden="true" /> : (children ?? id)}
          </button>
        </TooltipTrigger>
        <TooltipContent>{TERMS[id]}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * A text whose abbreviations (PRISM, ECV, PI, Ps...) open their definition, each at its first
 * mention. `except` leaves out the term the page itself is about.
 */
export function TermText({ children, except }: { children: string; except?: string }) {
  const seen = new Set<string>([except ?? '']);
  return splitAtTerms(children).map((part, i) => {
    if (i % 2 === 0 || seen.has(part)) return part;
    seen.add(part);
    return <Term key={i} id={part as TermId} />;
  });
}
