'use client';

import { BookOpen } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/lib/utils';
import { useTapTooltip } from '@/shared/hooks/use-tap-tooltip';

// AppShell mounts a single app-wide TooltipProvider so the production dashboard
// doesn't pay per-card provider cost. The local TooltipProvider below is only
// material for isolated mounts (unit tests, Storybook, deep-link surfaces
// without AppShell) — Radix nested providers are cheap.

export interface Citation {
  /** Author + year + paper title (e.g. "Cooper (2025) RTM 68(4) Fig. 2"). */
  source: string;
  /** Optional URL to the source if publicly accessible. */
  url?: string;
  /** Optional note (e.g. "PrismOS interpretation, not Cooper-published"). */
  note?: string;
}

interface CitationLinkProps {
  citations: Citation[];
  /** Display label — defaults to "source" */
  label?: string;
  /** className for the trigger affordance */
  className?: string;
  /** What the number beside it measures, shown above its sources. */
  definition?: string;
}

/**
 * Small unobtrusive 📖 affordance that surfaces JSDoc citations to the user.
 *
 * Click/hover reveals a tooltip listing the cited Cooper papers (or other
 * sources) backing this metric. Lets a Cooper-readable evaluator verify
 * attribution at the point of use without leaving the page.
 *
 * Uses BookOpen icon (not the emoji) for consistent rendering across OSes.
 */
export function CitationLink({
  citations,
  label = 'source',
  className,
  definition,
}: CitationLinkProps) {
  // Controlled, so a tap opens it as well as hover and focus (U-09).
  const tap = useTapTooltip();
  if (citations.length === 0) return null;

  const labelText = citations.length === 1 ? `1 ${label}` : `${citations.length} sources`;

  return (
    <TooltipProvider>
      <Tooltip {...tap.root}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={`Show ${labelText}`}
            {...tap.trigger}
            className={cn(
              // The ::after square is the 44px hit area; the icon and the layout stay as they were.
              "relative inline-flex items-center gap-1 rounded text-[10px] font-medium text-muted-foreground after:absolute after:-inset-4 after:content-[''] hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ml-1.5",
              className,
            )}
          >
            <BookOpen aria-hidden className="h-3 w-3" />
            <span className="sr-only">{labelText}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          align="end"
          className="max-w-xs space-y-1.5 p-3 text-xs"
        >
          {definition && <p className="leading-snug text-foreground">{definition}</p>}
          <p className="font-semibold">Source{citations.length > 1 ? 's' : ''}:</p>
          <ul className="space-y-1">
            {citations.map((c, idx) => (
              <li key={idx} className="leading-snug">
                {c.url ? (
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-foreground underline decoration-dotted underline-offset-2 hover:text-primary"
                  >
                    {c.source}
                  </a>
                ) : (
                  <span className="text-foreground">{c.source}</span>
                )}
                {c.note && (
                  <span className="ml-1 text-muted-foreground italic">— {c.note}</span>
                )}
              </li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ---------------------------------------------------------------------------
// Citation library — single source of truth for UI-surfaced citations.
//
// Mirrors JSDoc @see tags in modules/*/model/. Updates here should match the underlying
// model source-of-truth citations from the citation-rigor audit (2026-04-25).
// ---------------------------------------------------------------------------

export const CITATIONS = {
  ps: [
    // The Average Ps tile and the settings card add PS_DISCLAIMER as this entry's note: shared/ can't import the prism model.
    { source: 'Cooper (2025) "Predicting New-Product Success" RTM 68(4) Fig. 2' },
    { source: 'docs/research/14-ps-reconstruction.md', note: 'Full Ps model derivation' },
    {
      source: 'Cooper (2026) SmartFlo examples, May and June 2026',
      note: 'Ps 80% at 71.26 and 87% at 74.88, 15-18 points above the 2025 table',
    },
  ],
  ecv: [
    {
      source: 'Cooper (2023) "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists" IEEE EMR 51(2), Appendix B',
      note: 'Gate-specific ECV formulas',
    },
    { source: 'Cooper (2019) "Expected Commercial Value" bobcooper.ca' },
  ],
  pi: [
    {
      source: 'Cooper (2019) "Expected Commercial Value" bobcooper.ca, pp. 8-9',
      note: 'PI = ECV / resourcesRemaining (NOT total budget)',
    },
  ],
  npvi: [
    {
      source: 'IRI (2020) "Industrial R&D Survey"',
      note: '25-32% best-in-class benchmark',
    },
    { source: 'Cooper (2023) "Maximizing Productivity in Product Innovation" PDMA' },
  ],
  projectedNpvi: [
    {
      source: 'Cooper (2023) "Maximizing Productivity in Product Innovation" PDMA',
      note: 'Historical NPVI definition; forward-looking projection is a PrismOS-original extension',
    },
    { source: 'IRI (2020) "Industrial R&D Survey"', note: '25-32% best-in-class benchmark' },
  ],
  strategicBuckets: [
    {
      source: 'Cooper, Edgett & Kleinschmidt (2001) "Portfolio Management for New Products" Ch. 3, Basic Books, 2nd ed.',
      note: 'Shares of resources remaining; the balance score and its 50/80 bands are a PrismOS convention',
    },
  ],
  prism: [
    {
      source: 'Cooper (2025) "Predicting New-Product Success" RTM 68(4)',
      note: '7 criteria, 20 sub-factors',
    },
    { source: 'Cooper (2025) "AI-PRISM: A New Lens for Predicting New Product Success" PDMA kHUB' },
  ],
  killRate: [
    {
      source: 'Edgett (2011) "New Product Development: Process Benchmarks and Performance Metrics" PDI/APQC',
      note: 'The average business kills 20.3% of projects that enter Development; the top quartile 5.0%',
    },
    {
      source: 'Cooper & Edgett (2012) "Best Practices in the Idea-to-Launch Process" PDMA',
      note: 'Kill weak projects before Development; the 10% mark after it is a PrismOS reading of report 03',
    },
  ],
  hitRate: [
    {
      source: 'Cooper (2024) "Winning at New Products" 5th ed., Basic Books',
    },
    {
      source: 'Markham & Lee (2013) "PDMA\'s 2012 Comparative Performance Assessment Study" JPIM 30(3)',
      url: 'https://doi.org/10.1111/jpim.12025',
      note: 'Per launched product: 61% succeeded; best firms 82.5%',
    },
    {
      source: 'Edgett (2011) "New Product Development: Process Benchmarks and Performance Metrics" PDI/APQC',
      note: 'Per project entering Development, not per launch: the average business succeeds on 53.2%, the top quartile on 70.0%',
    },
  ],
  onTimeGateRate: [
    {
      source: 'Cooper (2023) "Maximizing Productivity in Product Innovation" PDMA',
      note: 'Schedule discipline KPI',
    },
    {
      source: 'Edgett (2011) "New Product Development: Process Benchmarks and Performance Metrics" PDI/APQC',
      note: 'The average business delivers 44.4% of new-product projects on time',
    },
  ],
  pipelineHealth: [
    {
      source: 'Cooper (2021) "Unlocking Pipeline Gridlock" Innovation Management',
    },
  ],
  ttm: [
    {
      source: 'Cooper (2024) "Winning at New Products" 5th ed., Basic Books',
      note: 'Cycle-time / TTM metrics',
    },
  ],
  newnessMatrix: [
    {
      source: 'Roberts & Berry (1985) "Entering New Businesses: Selecting Strategies for Success" Sloan Management Review',
      note: '3×3 Tech × Market newness matrix',
    },
  ],
  budgetVariance: [
    {
      source: 'Cooper (2023) "Maximizing Productivity in Product Innovation" PDMA',
      note: 'Budget overrun is a leading kill signal',
    },
  ],
  vbs: [
    {
      source: 'Cooper & Sommer (2023) "Value-Based Strategy-Reward-Win Portfolio Management for New Products" IEEE EMR 51(1), Table 2',
      note: 'Item weights; total = 10 × ∛(S × R × W). The 0/5/10 wording is PrismOS shorthand.',
    },
    {
      source: 'Cooper (2025) "Building Sustainability Into Product Innovation" IEEE EMR 53(5)',
      note: '"A score of 60 or 65 is considered acceptable"; the three bands are a PrismOS convention',
    },
  ],
  spark: [
    {
      source: 'Cooper (2025) "Making Go/Kill Decisions for AI in NPD: The SPARK Model" IEEE EMR 53(5), Table 1',
      note: 'Criteria, weights and the total out of 100; 65 "typically" marks a positive project. The 0/5/10 wording and the Disagreement flag are PrismOS conventions.',
    },
  ],
} as const satisfies Record<string, Citation[]>;
