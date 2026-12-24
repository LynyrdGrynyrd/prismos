'use client';

import { Check, Printer } from 'lucide-react';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { PS_DISCLAIMER, rankCriteriaByImpact, type CriterionImpact } from '@/modules/prism/model';
import { currentEvaluation, deriveFinancials, getStageLabel, isActiveProject, isPrismComplete, isProductProject, openRisksBySeverity, reviewedGate } from '@/modules/projects/model';
import { END_MARKET_LABELS, LCA_STATUS_LABELS } from '@/modules/projects/model';
import { latestSparkResult, okrLabels, sparkGatekeeperMeans, sparkScoredCount, sparkTotal, vbsGatekeeperMeans, vbsScoredCount, vbsTotal } from '@/modules/strategy/model';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { RiskBandBadge } from '@/modules/projects/ui/risks/RiskBandBadge';
import { NO_VALUE, formatDate, formatResources, formatSigned, labelize, todayIso } from '@/shared/lib/format-utils';
import { byRecorded, GateReviewDecisionSchema } from '@/modules/gates/model/gate-review';
import { conditionStatus, projectConditions } from '@/modules/gates/model/gate-conditions';
import { ConditionStatusLabel, ConditionText, useGateReviews } from './GateConditions';
import { ChecklistAnswersTable } from './Checklist';
import { gateNumbers } from './gate-numbers';
import { SUPPLY_CHECK_ITEMS, supplyCheckItems } from '@/modules/gates/model/supply-check';
import { ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import { RAPID_GATE_CRITERIA } from '@/modules/gates/model/rapid-criteria';
import { SectionHeader } from '@/shared/components/SectionHeader';


/** "Product Advantage (+8.4)", or "Product Advantage (+8.4) and …" for a tie. */
function naming(rows: CriterionImpact[]): string {
  return rows.map((r) => `${r.name} (${formatSigned(r.impact)})`).join(' and ');
}

/** A scorecard's total out of 100, or how many of its criteria are scored so far. */
function scorecardLabel(total: number | null, scored: number, criteria: number): string {
  if (total !== null) return `${total.toFixed(1)} of 100`;
  return scored > 0 ? `${scored} of ${criteria} scored` : 'Not scored';
}

/** A box to tick on paper, or ticked when the decision is recorded. */
function Box({ checked = false }: { checked?: boolean }) {
  return (
    <span aria-hidden="true" className="mt-0.5 inline-flex size-3.5 shrink-0 items-center justify-center border border-foreground">
      {checked && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}

/**
 * The one page a gatekeeper reads before a gate meeting: the gate's ECV, PI,
 * Ps and PRISM score, the scorecard's biggest strength and weakness, customer
 * qualification, the gate's criteria and the decisions. It is for the gate the project's next
 * review decides (`reviewedGate`); a killed project keeps the gate that closed it, and one with no
 * gate ahead the last gate it passed. The project's latest decision is ticked with its date when
 * it was taken at that gate, else the boxes stay blank for paper. Open conditions and an upcoming
 * next review date fill their lines; without them the lines stay blank (G-16). Sized as a letter
 * page on screen too, so it prints as it looks.
 */
export function GateOnePager({ projectId }: { projectId: string }) {
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const gateTemplates = useStore((s) => s.portfolioSettings.gateTemplates);
  const objectives = useStore((s) => s.objectives);
  const scorecards = useStore((s) => s.scorecards);
  const { reviews, hydrated } = useGateReviews();

  if (!project) return <ProjectNotFound />;

  const active = isActiveProject(project);
  const gate = reviewedGate(project);
  // The latest decision for the project, ticked when it was taken at this gate: a Kill or Hold, or a
  // Recycle within the stage. A Go moves the project on, and a Recycle to an earlier stage moves the gate back.
  const latest = reviews.filter((r) => r.projectId === project.id).toSorted(byRecorded).at(-1);
  const recorded = latest?.gateNumber === gate ? latest : undefined;
  const today = todayIso();
  // As the conditions badge does: a killed or completed project has no conditions left to meet.
  const openConditions = active
    ? projectConditions(reviews, project.id)
        .map(({ condition }) => ({ condition, status: conditionStatus(condition, project, today) }))
        .filter(({ status }) => status !== 'met')
    : [];
  // The latest supply and vulnerability answers, and eco-design answers, from whichever review
  // recorded them (G-12, G-13).
  const latestWith = (key: 'supplyCheck' | 'ecoCheck') =>
    reviews
      .filter((r) => r.projectId === project.id && (r[key]?.length ?? 0) > 0)
      .toSorted(byRecorded)
      .at(-1);
  const supplyReview = latestWith('supplyCheck');
  const ecoReview = latestWith('ecoCheck');
  // Go records a new next gate date; any other decision leaves the old one, which may have passed.
  const nextReview = active && project.nextGateDate !== undefined && project.nextGateDate >= today ? project.nextGateDate : null;
  const product = isProductProject(project);
  // PRISM scores a product; SPARK scores an AI-adoption project in its place (S-11), so it has no evaluation.
  const prism = currentEvaluation(project)?.calculations;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const impact = complete ? rankCriteriaByImpact(complete.mainScores) : null;
  const partial = prism && !complete ? `${prism.scoredCriteria} of 7 criteria scored` : null;
  // A RAPID gate's criteria are fixed (S-12); a product gate's come from the portfolio's templates.
  const rapidCriteria = project.processVariant === 'rapid' ? RAPID_GATE_CRITERIA[gate] : undefined;
  const criteria = gateTemplates[String(gate)];
  // Display only: resources still to spend, as the gate under review's figures read them (gateNumbers).
  const { resourcesRemaining, resourcesRemainingUnit } = deriveFinancials(project, gate);
  const okrs = okrLabels(project, objectives);
  const qualifications = project.customerQualifications ?? [];
  const topRisks = openRisksBySeverity(project.risks ?? []).slice(0, 3);
  // The VBS for the gate under review (S-09), read from the gatekeepers' mean; it never feeds Ps, ECV or PI.
  const vbs = scorecards.find((s) => s.projectId === project.id && s.kind === 'vbs-2023' && s.gateNumber === gate);
  const vbsMeans = vbs ? vbsGatekeeperMeans(vbs.raters) : {};
  const vbsResult = vbsTotal(vbsMeans);
  const vbsScored = vbsScoredCount(vbsMeans);
  const spark = scorecards.find((s) => s.projectId === project.id && s.kind === 'spark-2025' && s.gateNumber === gate);
  const sparkMeans = spark ? sparkGatekeeperMeans(spark.raters) : {};
  const sparkResult = sparkTotal(sparkMeans);
  const sparkScored = sparkScoredCount(sparkMeans);
  // Until this gate's SPARK is complete, the last complete one stands, as the gate monitor reads it.
  const standingSpark = sparkResult === null ? latestSparkResult(scorecards, project.id, gate) : null;


  const numbers = [
    ...gateNumbers(project, gate),
    ...(product
      ? [
          {
            term: `VBS (Gate ${gate})`,
            value: scorecardLabel(vbsResult, vbsScored, 10),
          },
        ]
      : [
          ...(standingSpark ? [{ term: `SPARK (Gate ${standingSpark.gateNumber})`, value: `${standingSpark.total.toFixed(1)} of 100` }] : []),
          {
            term: `SPARK (Gate ${gate})`,
            value: scorecardLabel(sparkResult, sparkScored, 7),
          },
        ]),
    { term: 'Resources remaining', value: formatResources(resourcesRemaining, resourcesRemainingUnit) },
    // An AI tool has no readiness levels (S-12).
    ...(product
      ? [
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
        ]
      : []),
  ];

  return (
    <>
    <ProjectHeader
      project={project}
      current="one-pager"
      actions={
        <Button data-tour="print" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
          Print
        </Button>
      }
    />
    <article className="mx-auto mt-6 flex max-w-[7.5in] flex-col gap-5 text-sm print:mt-0">

      <header>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Gate {gate} Review · {getStageLabel(project.stage, project.processVariant)} · {formatDate(new Date().toISOString())}
        </p>
        <p className="text-2xl font-bold">{project.name}</p>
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
        {product && (
          <>
            <dt className="font-medium">End markets</dt>
            <dd>{(project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]).join(' · ') || 'Not set'}</dd>
            <dt className="font-medium">LCA status</dt>
            <dd>{project.lcaStatus ? LCA_STATUS_LABELS[project.lcaStatus] : 'Not set'}</dd>
          </>
        )}
        <dt className="font-medium">OKRs</dt>
        <dd>{okrs.join(' · ') || 'None'}</dd>
      </dl>

      {product && (
      <section aria-labelledby="one-pager-prism">
        <SectionHeader id="one-pager-prism" title="Strengths & Weaknesses" />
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
      )}

      <section aria-labelledby="one-pager-qualification">
        <SectionHeader id="one-pager-qualification" title="Customer Qualification" />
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
                      {last ? `${formatDate(last.date)} · ${last.grade} · ${labelize(last.result)}` : 'None'}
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

      <section aria-labelledby="one-pager-risks">
        <SectionHeader id="one-pager-risks" title="Top Risks" />
        {topRisks.length > 0 ? (
          <table className="w-full text-left">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-1 font-medium">Risk</th>
                <th scope="col" className="py-1 font-medium">Band</th>
                <th scope="col" className="py-1 font-medium">Owner</th>
                <th scope="col" className="py-1 font-medium">Mitigation</th>
              </tr>
            </thead>
            <tbody>
              {topRisks.map((risk) => (
                <tr key={risk.id} className="border-t align-top">
                  <td className="py-1">{risk.title}</td>
                  <td className="py-1"><RiskBandBadge risk={risk} /></td>
                  <td className="py-1">{risk.owner ?? NO_VALUE}</td>
                  <td className="py-1">{risk.mitigation ?? NO_VALUE}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No open risks.</p>
        )}
      </section>

      <section aria-labelledby="one-pager-criteria">
        <SectionHeader id="one-pager-criteria" title={`Gate ${gate} Criteria`} />
        {rapidCriteria ? (
          <ul className="flex flex-col gap-1">
            {rapidCriteria.map((item) => (
              <li key={item} className="flex gap-2">
                <Box />
                {item}
              </li>
            ))}
          </ul>
        ) : criteria ? (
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

      {(supplyReview || supplyCheckItems(gate, project.processVariant).length > 0) && (
      <section aria-labelledby="one-pager-supply" aria-busy={!hydrated}>
        <SectionHeader id="one-pager-supply" title="Supply and Vulnerability" />
        {hydrated && (supplyReview ? (
          <>
            <p className="mb-1 text-xs text-muted-foreground">
              Gate {supplyReview.gateNumber} review · {formatDate(supplyReview.reviewDate)}
            </p>
            <ChecklistAnswersTable items={SUPPLY_CHECK_ITEMS} entries={supplyReview.supplyCheck!} />
          </>
        ) : (
          <p>No supply check recorded.</p>
        ))}
      </section>
      )}

      {(ecoReview || product) && (
      <section aria-labelledby="one-pager-eco" aria-busy={!hydrated}>
        <SectionHeader id="one-pager-eco" title="Eco-design" />
        {hydrated && (ecoReview ? (
          <>
            <p className="mb-1 text-xs text-muted-foreground">
              Gate {ecoReview.gateNumber} review · {formatDate(ecoReview.reviewDate)}
            </p>
            <ChecklistAnswersTable items={ECO_CHECK_ITEMS} entries={ecoReview.ecoCheck!} />
          </>
        ) : (
          <p>No eco-design check recorded.</p>
        ))}
      </section>
      )}

      <section aria-labelledby="one-pager-decision" aria-busy={!hydrated}>
        <SectionHeader id="one-pager-decision" title="Decision" />
        {hydrated && (
        <ul className="flex flex-wrap gap-6">
          {GateReviewDecisionSchema.options.map((decision) => {
            const checked = recorded?.decision === decision;
            return (
              <li key={decision} className="flex gap-2 font-medium">
                <Box checked={checked} />
                {labelize(decision)}
                {checked && ` · Recorded ${formatDate(recorded.reviewDate)}`}
              </li>
            );
          })}
        </ul>
        )}
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-4">
          <dt className="font-medium">Conditions</dt>
          {openConditions.length > 0 ? (
            <dd>
              <ul className="flex flex-col gap-1">
                {openConditions.map(({ condition, status }) => (
                  <li key={condition.id} className="flex items-start justify-between gap-3">
                    <ConditionText condition={condition} project={project} />
                    <ConditionStatusLabel status={status} />
                  </li>
                ))}
              </ul>
            </dd>
          ) : (
            <dd className="border-b border-foreground/40" />
          )}
          <dt className="font-medium">Next review</dt>
          {nextReview ? (
            <dd>{formatDate(nextReview)}</dd>
          ) : (
            <dd className="border-b border-foreground/40" />
          )}
        </dl>
      </section>

      {complete && (
        <p className="text-xs text-muted-foreground">
          {PS_DISCLAIMER}
        </p>
      )}
    </article>
    </>
  );
}
