'use client';

import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { StrategicBucketsChart } from '@/modules/strategy/ui/StrategicBucketsChart';
import { EndMarketEcvChart } from './EndMarketEcvChart';
import { OkrCoverage } from '@/modules/strategy/ui/OkrCoverage';
import { krAmount, krProgressText, krRange } from '@/modules/strategy/ui/objective-text';
import { rankByProductivityIndex } from '@/modules/portfolio/model/portfolio-analytics';
import { AI_ADOPTION_NO_ECV, isActiveProject, isProductProject } from '@/modules/projects/model';
import { formatCurrencyShort, formatDate, formatResources, labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { PageHeader } from '@/shared/components/PageHeader';

const SECTION = 'break-inside-avoid';
/** A ranking column after the name: a gap so neighbouring values never run together (A-19). */
const COL = 'py-1 pl-3';

/** A true minus sign: in tabular figures a hyphen keeps a digit's width and reads "- 0.31" (A-23). */
const minus = (text: string) => text.replace(/^-/, '\u2212');

/**
 * The portfolio review pack: active projects ranked by productivity index
 * (Cooper's rule: fund from the top until resources run out), then the bucket,
 * end-market and OKR figures. Sized as a letter page on screen too, so the
 * charts measure at print width.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export function PortfolioReview() {
  const { projects, portfolioName, objectives } = useStore(
    useShallow((s) => ({
      projects: s.prismProjects,
      portfolioName: s.prismPortfolio?.name,
      objectives: s.objectives,
    })),
  );

  const active = projects.filter(isActiveProject);
  // Each objective's key results, in the objectives' order, under the coverage card (S-08).
  const keyResults = objectives.flatMap((objective) => objective.keyResults.map((kr) => ({ objective, kr })));
  const byId = new Map(projects.map((p) => [p.id, p]));
  const ranked = rankByProductivityIndex(projects).flatMap((r) => {
    const project = byId.get(r.projectId);
    return project ? [{ ...r, project }] : [];
  });
  // An AI-adoption project never gets an ECV: its cell says so through a footnote (A-25).
  const anyAiAdoption = ranked.some(({ project }) => !isProductProject(project));
  const numbers = [
    { term: 'Active projects', value: String(active.length) },
    {
      term: 'Pipeline ECV',
      value: minus(formatCurrencyShort(active.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0))),
    },
    { term: 'Red flags', value: String(active.filter((p) => p.status === 'red-flag').length) },
    { term: 'On hold', value: String(active.filter((p) => p.status === 'on-hold').length) },
  ];

  return (
    <article className="mx-auto flex max-w-[7.5in] flex-col gap-6 text-sm print:gap-3">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/portfolio">
            <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
            Portfolio
          </Link>
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
          Print
        </Button>
      </div>

      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {[portfolioName, formatDate(new Date().toISOString())].filter(Boolean).join(' · ')}
        </p>
        <PageHeader title="Portfolio Review" />
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {numbers.map(({ term, value }) => (
          <div key={term}>
            <dt className="text-xs text-muted-foreground">{term}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="review-ranking" className={SECTION}>
        <SectionHeader id="review-ranking" title="Ranked by Productivity Index" />
        {ranked.length > 0 ? (
          <>
            {/* On a phone the table scrolls in its own region; focusable so the keyboard can scroll it. */}
            <div role="region" aria-label="Ranking table" tabIndex={0} className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible">
              <table className="w-full text-left print:[&_td]:py-0.5 print:[&_th]:py-0.5">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1 pr-2 text-right font-medium">#</th>
                    <th scope="col" className="py-1 font-medium">Project</th>
                    <th scope="col" className={`${COL} font-medium`}>Gate</th>
                    <th scope="col" className={`${COL} font-medium`}>Status</th>
                    <th scope="col" className={`${COL} text-right font-medium`}>ECV</th>
                    <th scope="col" className={`${COL} text-right font-medium`}>Remaining</th>
                    <th scope="col" className={`${COL} text-right font-medium`}>PI</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map(({ rank, pi, paidFor, project }) => (
                    <tr key={project.id} className="border-t">
                      <td className="py-1 pr-2 text-right tabular-nums">{rank ?? NO_VALUE}</td>
                      <td className="py-1">{project.name}</td>
                      <td className={COL}>{project.gateNumber}</td>
                      <td className={COL}>{labelize(project.status)}</td>
                      <td className={`${COL} text-right tabular-nums`}>
                        {isProductProject(project) ? (
                          project.financials.ecv === null ? NO_VALUE : minus(formatCurrencyShort(project.financials.ecv))
                        ) : (
                          <>
                            <span aria-hidden="true">{NO_VALUE}*</span>
                            <span className="sr-only">{AI_ADOPTION_NO_ECV}</span>
                          </>
                        )}
                      </td>
                      <td className={`${COL} text-right tabular-nums`}>
                        {formatResources(project.financials.resourcesRemaining, project.financials.resourcesRemainingUnit)}
                      </td>
                      <td className={`${COL} text-right tabular-nums`}>{paidFor ? 'Paid for' : pi === null ? NO_VALUE : minus(pi.toFixed(2))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              PI is ECV ÷ the cost still ahead. A project with no ECV, or counted in person-days, has no rank and is listed last.
              {anyAiAdoption && ` * ${AI_ADOPTION_NO_ECV}.`}
            </p>
          </>
        ) : (
          <p>No active projects.</p>
        )}
      </section>

      <section aria-labelledby="review-buckets" className={SECTION}>
        <SectionHeader id="review-buckets" title="Strategic Buckets" />
        {/* Compact rows: the pack prints on two Letter pages (A-24). */}
        <StrategicBucketsChart compact />
      </section>

      <section aria-labelledby="review-markets" className={SECTION}>
        <SectionHeader id="review-markets" title="End Markets" />
        <EndMarketEcvChart projects={projects} compact />
      </section>

      <section aria-labelledby="review-okrs" className={SECTION}>
        <SectionHeader id="review-okrs" title="OKR Coverage" />
        <OkrCoverage projects={projects} objectives={objectives} />
      </section>

      {keyResults.length > 0 && (
        <section aria-labelledby="review-key-results" className={SECTION}>
          <SectionHeader id="review-key-results" title="Key Results" />
          <div role="region" aria-label="Key results table" tabIndex={0} className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible">
            <table className="w-full text-left print:[&_td]:py-0.5 print:[&_th]:py-0.5">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-2 font-medium">Objective</th>
                  <th scope="col" className="py-1 pr-2 font-medium">Key result</th>
                  <th scope="col" className="whitespace-nowrap py-1 pr-2 text-right font-medium">Baseline → Target</th>
                  <th scope="col" className="py-1 pr-2 text-right font-medium">Current</th>
                  <th scope="col" className="py-1 text-right font-medium">Progress</th>
                </tr>
              </thead>
              <tbody>
                {keyResults.map(({ objective, kr }) => (
                  <tr key={`${objective.id}:${kr.id}`} className="border-t">
                    <td className="py-1 pr-2">{objective.title}</td>
                    <td className="py-1 pr-2">{kr.title}</td>
                    <td className="whitespace-nowrap py-1 pr-2 text-right tabular-nums">{krRange(kr)}</td>
                    <td className="py-1 pr-2 text-right tabular-nums">{krAmount(kr.current)}</td>
                    <td className="py-1 text-right tabular-nums">{krProgressText(kr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </article>
  );
}
