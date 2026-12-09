'use client';

import Link from 'next/link';
import { ArrowLeft, Printer } from 'lucide-react';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { trialDate } from '@/modules/qualification/ui/CustomerQualificationCard';
import { PS_DISCLAIMER, PS_PRISM_LABEL, rankCriteriaByImpact, type CriterionImpact } from '@/modules/prism/model';
import { currentEvaluation, getStageLabel, isPrismComplete } from '@/modules/projects/model';
import { END_MARKET_LABELS } from '@/modules/projects/model';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { formatCurrencyShort, formatDate, formatResources, labelize } from '@/shared/lib/format-utils';
import { GateReviewDecisionSchema } from '@/modules/gates/model/gate-review';

const SIGNED = new Intl.NumberFormat('en-US', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const SECTION_TITLE = 'mb-2 border-b pb-1 text-base font-semibold';

/** "Product Advantage (+8.4)", or "Product Advantage (+8.4) and …" for a tie. */
function naming(rows: CriterionImpact[]): string {
  return rows.map((r) => `${r.name} (${SIGNED.format(r.impact)})`).join(' and ');
}

/** A box to tick on paper. */
function Box() {
  return <span aria-hidden="true" className="mt-0.5 inline-block size-3.5 shrink-0 border border-foreground" />;
}

/**
 * The one page a gatekeeper reads before a gate meeting: the gate's ECV, PI,
 * Ps and PRISM score, the scorecard's biggest strength and weakness, customer
 * qualification, the gate's criteria and the four decisions. Sized as a letter
 * page on screen too, so it prints as it looks.
 */
export function GateOnePager({ projectId }: { projectId: string }) {
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const gateTemplates = useStore((s) => s.portfolioSettings.gateTemplates);
  const storedOkrs = useStore((s) => s.portfolioSettings.okrs);

  if (!project) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <h1 className="text-lg font-semibold">Project Not Found</h1>
        <Button asChild variant="outline">
          <Link href="/pipeline">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to Pipeline
          </Link>
        </Button>
      </div>
    );
  }

  const gate = project.gateNumber;
  const prism = currentEvaluation(project)?.calculations;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const impact = complete ? rankCriteriaByImpact(complete.mainScores) : null;
  const partial = prism && !complete ? `${prism.scoredCriteria} of 7 criteria scored` : null;
  const criteria = gateTemplates[String(gate)];
  const { ecv, productivityIndex, resourcesRemaining, resourcesRemainingUnit } = project.financials;
  const okrs = (storedOkrs ?? []).filter((okr) => project.okrIds?.includes(okr.id));
  const qualifications = project.customerQualifications ?? [];

  const numbers = [
    { term: `ECV (Gate ${gate})`, value: ecv === null ? 'Not computed at Gate 1' : formatCurrencyShort(ecv) },
    { term: 'PI', value: productivityIndex === undefined ? 'Not computed' : productivityIndex.toFixed(2) },
    { term: PS_PRISM_LABEL, value: complete ? `${complete.ps.toFixed(0)}%` : partial ? '—' : 'Not scored' },
    { term: 'PRISM score', value: complete ? `${complete.totalScore.toFixed(1)} of 100` : (partial ?? 'Not scored') },
    { term: 'Resources remaining', value: formatResources(resourcesRemaining, resourcesRemainingUnit) },
    {
      term: 'Readiness',
      value: (
        <>
          {[`TRL ${project.trl}`, project.mrl !== undefined && `MRL ${project.mrl}`, project.scaleUpStage && labelize(project.scaleUpStage)]
            .filter(Boolean)
            .join(' · ')}
          <MrlLagFlag project={project} className="mt-1" />
        </>
      ),
    },
  ];

  return (
    <article className="mx-auto flex max-w-[7.5in] flex-col gap-5 text-sm">
      <div className="flex items-center justify-between gap-2 print:hidden">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/pipeline/${project.id}`}>
            <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
            Project
          </Link>
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
          Print
        </Button>
      </div>

      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Gate {gate} Review · {getStageLabel(project.stage)} · {formatDate(new Date().toISOString())}
        </p>
        <h1 className="text-2xl font-bold">{project.name}</h1>
      </header>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {numbers.map(({ term, value }) => (
          <div key={term}>
            <dt className="text-xs text-muted-foreground">{term}</dt>
            <dd className="text-lg font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="font-medium">End markets</dt>
        <dd>{(project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]).join(' · ') || 'Not set'}</dd>
        <dt className="font-medium">OKRs</dt>
        <dd>{okrs.map((okr) => okr.objective).join(' · ') || 'None'}</dd>
      </dl>

      <section aria-labelledby="one-pager-prism">
        <h2 id="one-pager-prism" className={SECTION_TITLE}>
          Strengths &amp; Weaknesses
        </h2>
        {impact ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="font-medium">Biggest strength</dt>
            <dd>{impact.strengths.length > 0 ? naming(impact.strengths) : 'None'}</dd>
            <dt className="font-medium">Biggest weakness</dt>
            <dd>{impact.weaknesses.length > 0 ? naming(impact.weaknesses) : 'None'}</dd>
          </dl>
        ) : (
          <p>{partial ? `${partial}.` : 'No PRISM evaluation yet.'}</p>
        )}
      </section>

      <section aria-labelledby="one-pager-qualification">
        <h2 id="one-pager-qualification" className={SECTION_TITLE}>
          Customer Qualification
        </h2>
        {qualifications.length > 0 ? (
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 font-medium">Customer</th>
                <th scope="col" className="py-1 font-medium">Stage</th>
                <th scope="col" className="py-1 font-medium">Latest trial</th>
              </tr>
            </thead>
            <tbody>
              {qualifications.map((q) => {
                const last = [...q.trials].sort((a, b) => b.date.localeCompare(a.date))[0];
                return (
                  <tr key={q.id} className="border-t">
                    <td className="py-1">{q.customer}</td>
                    <td className="py-1">{labelize(q.stage)}</td>
                    <td className="py-1">
                      {last ? `${trialDate(last.date)} · ${last.grade} · ${labelize(last.result)}` : 'None'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p>No customers in qualification.</p>
        )}
      </section>

      <section aria-labelledby="one-pager-criteria">
        <h2 id="one-pager-criteria" className={SECTION_TITLE}>
          Gate {gate} Criteria
        </h2>
        {criteria ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { heading: 'Must meet', items: criteria.mustMeet },
              { heading: 'Should meet', items: criteria.shouldMeet },
            ].map(({ heading, items }) => (
              <div key={heading}>
                <h3 className="mb-1 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {heading}
                </h3>
                <ul className="flex flex-col gap-1">
                  {items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <Box />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p>No criteria set for Gate {gate}.</p>
        )}
      </section>

      <section aria-labelledby="one-pager-decision">
        <h2 id="one-pager-decision" className={SECTION_TITLE}>
          Decision
        </h2>
        <ul className="flex flex-wrap gap-6">
          {GateReviewDecisionSchema.options.map((decision) => (
            <li key={decision} className="flex gap-2 font-medium">
              <Box />
              {labelize(decision)}
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-4">
          {['Conditions', 'Next review'].map((term) => (
            <div key={term} className="contents">
              <dt className="font-medium">{term}</dt>
              <dd className="border-b border-foreground/40" />
            </div>
          ))}
        </dl>
      </section>

      {complete && (
        <p className="text-xs text-muted-foreground">
          {PS_DISCLAIMER}
        </p>
      )}
    </article>
  );
}
