'use client';

import { useStore } from '@/composition/store';
import { effectiveIndustryPreset, industryFeatures } from '@/modules/portfolio/model';
import { SUPPLY_CHECK_ITEMS } from '@/modules/gates/model/supply-check';
import { ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import { formatSpan, gateAsk, gateNumbers, gateValueNote, remainingTerm, type GateAsk } from '@/modules/gates/model/gate-numbers';
import { GateReviewDecisionSchema } from '@/modules/gates/model/gate-review';
import { gateSheet } from '@/modules/gates/model/gate-sheet';
import { hasLessons, standingReview } from '@/modules/gates/model/post-launch-review';
import { PS_DISCLAIMER, type CriterionImpact } from '@/modules/prism/model';
import {
  DELIVERABLE_STATUS_LABELS,
  END_MARKET_LABELS,
  LCA_STATUS_LABELS,
  deliverablesForStage,
  deriveFinancials,
  getStageLabel,
  isProductProject,
  readinessText,
  remainingText,
} from '@/modules/projects/model';
import type { CustomerQualification, PrismProject, ProjectRisk } from '@/modules/projects/model';
import { RiskBandBadge } from '@/modules/projects/ui/risks/RiskBandBadge';
import { okrLabels } from '@/modules/strategy/model';
import { NO_VALUE, formatCurrencyShort, formatDate, formatSigned, labelize, todayIso } from '@/shared/lib/format-utils';
import { ChecklistAnswers } from './recorded-answers';
import { ConditionStatusLabel, ConditionText, useGateReviews } from './GateConditions';
import { decisionText, handoffText } from './gate-review-meta';
import { Lessons } from './Lessons';
import { Box, Sheet, SheetFacts, SheetNumbers, SheetSection } from './sheet-parts';
import { SignalList } from './SignalList';
import { useGateMonitor } from './use-gate-monitor';
import { usePostLaunchReviews } from './use-post-launch-reviews';

/** "Product Advantage (+8.4)", or "Product Advantage (+8.4) and …" for a tie. */
function naming(rows: CriterionImpact[]): string {
  return rows.length > 0 ? rows.map((r) => `${r.name} (${formatSigned(r.impact)})`).join(' and ') : 'None';
}

/** What a Go commits to the next gate; what nobody has planned yet is a line to fill in. */
function askFacts({ stages, money, nextGate, until, days }: GateAsk, project: PrismProject) {
  const names = stages.map((stage) => getStageLabel(stage, project.processVariant)).join(' and ');
  const end = nextGate === null ? 'to launch' : `to Gate ${nextGate}`;
  return [
    { term: `Money for ${names}`, value: money === null ? null : formatCurrencyShort(money) },
    { term: `Time ${end}`, value: until === null || days === null ? null : `${formatSpan(days)}, until ${formatDate(until)}` },
  ];
}

/** Each customer in qualification with its latest trial. */
function QualificationTable({ qualifications }: { qualifications: readonly CustomerQualification[] }) {
  return (
    <table className="w-full text-left wrap-normal print:wrap-anywhere">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="py-0.5 font-medium">Customer</th>
          <th scope="col" className="py-0.5 font-medium">Stage</th>
          <th scope="col" className="py-0.5 font-medium">Latest trial</th>
        </tr>
      </thead>
      <tbody>
        {qualifications.map((q) => {
          const last = [...q.trials].sort((a, b) => b.date.localeCompare(a.date))[0];
          return (
            <tr key={q.id} className="border-t">
              <td className="py-0.5">{q.customer}</td>
              <td className="py-0.5">{labelize(q.stage)}</td>
              <td className="py-0.5">
                {last ? `${formatDate(last.date)} · ${last.grade} · ${labelize(last.result)}` : 'None'}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function RiskTable({ risks }: { risks: readonly ProjectRisk[] }) {
  return (
    <table className="w-full text-left wrap-normal print:wrap-anywhere">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="py-0.5 font-medium">Risk</th>
          <th scope="col" className="py-0.5 font-medium">Band</th>
          <th scope="col" className="w-[17%] py-0.5 font-medium">Owner</th>
          <th scope="col" className="py-0.5 font-medium">Mitigation</th>
        </tr>
      </thead>
      <tbody>
        {risks.map((risk) => (
          <tr key={risk.id} className="border-t align-top">
            <td className="py-0.5 pr-2">{risk.title}</td>
            <td className="py-0.5 pr-2"><RiskBandBadge risk={risk} /></td>
            <td className="py-0.5 pr-2">{risk.owner ?? NO_VALUE}</td>
            <td className="py-0.5">{risk.mitigation ?? NO_VALUE}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The one page a gatekeeper reads before a gate meeting: what the project is, the gate's numbers
 * beside today's, why it is on the agenda, the ask, the scorecard's biggest strength and weakness, customer qualification,
 * the top risks, the gate's criteria and the decisions. A part with nothing in it is left out. The
 * project's latest decision is ticked with its date when it was taken at this gate, else the boxes
 * stay blank for paper, as do the conditions and the next review when none are set. It fits
 * one Letter or A4 page (e2e/print.spec.ts).
 */
export function GateSheet({ project }: { project: PrismProject }) {
  const templates = useStore((s) => s.portfolioSettings.gateTemplates);
  const preset = useStore((s) => effectiveIndustryPreset(s.portfolioSettings));
  const features = industryFeatures(preset);
  const objectives = useStore((s) => s.objectives);
  const scorecards = useStore((s) => s.scorecards);
  const { reviews, hydrated } = useGateReviews();
  const { reviews: launchReviews } = usePostLaunchReviews();
  const today = todayIso();
  const sheet = gateSheet(project, { reviews, scorecards, templates, today });
  const { gate, criteria, decided, conditions, impact, topRisks, supplyReview, ecoReview } = sheet;
  const product = isProductProject(project);
  const note = gateValueNote(project, gate);
  const ask = gateAsk(project, gate, today);
  const agenda = useGateMonitor(project)?.agenda ?? [];
  const learned = standingReview(launchReviews.filter(hasLessons), project.id);
  const okrs = okrLabels(project, objectives);
  const qualifications = features.customerQualification ? (project.customerQualifications ?? []) : [];
  const stageDeliverables = deliverablesForStage(project.deliverables, project.stage);
  const readiness = features.mrl
    ? readinessText(project)
    : project.trl !== undefined
      ? `TRL ${project.trl}`
      : '';

  const numbers = [
    ...gateNumbers(project, gate),
    ...sheet.scorecards,
    { term: remainingTerm(gate, project.financials.resourcesRemainingUnit), value: remainingText({ ...project, financials: deriveFinancials(project, gate) }, gate) },
    // An AI tool has no readiness levels.
    ...(product
      ? [
          {
            term: 'Readiness',
            value: [readiness, features.scaleUp && project.scaleUpStage && labelize(project.scaleUpStage)].filter(Boolean).join(' · '),
          },
        ]
      : []),
  ];
  const facts = [
    { term: 'Biggest strength', value: impact && naming(impact.strengths) },
    { term: 'Biggest weakness', value: impact && naming(impact.weaknesses) },
    { term: 'End markets', value: product && (project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]).join(' · ') },
    { term: 'LCA status', value: product && features.materialsSustainability && project.lcaStatus && LCA_STATUS_LABELS[project.lcaStatus] },
  ].filter(({ value }) => value);
  const checks = [
    { id: 'one-pager-supply', title: 'Supply and Vulnerability', review: supplyReview, items: SUPPLY_CHECK_ITEMS, entries: supplyReview?.supplyCheck },
    { id: 'one-pager-eco', title: 'Eco-design', review: ecoReview, items: ECO_CHECK_ITEMS, entries: ecoReview?.ecoCheck },
  ].flatMap(({ review, entries, ...check }) => (hydrated && review && entries ? [{ ...check, review, entries }] : []));
  const criteriaLists = [
    { heading: 'Must meet', items: criteria.mustMeet },
    { heading: 'Should meet', items: criteria.shouldMeet },
  ].filter(({ items }) => items.length > 0);

  return (
    <Sheet project={project} heading={`Gate ${gate} Review · ${getStageLabel(project.stage, project.processVariant)} · ${formatDate(today)}`}>
      <div className="flex flex-col gap-2 print:gap-1">
        <SheetNumbers numbers={numbers} />
        {note && <p>{note}</p>}
        {impact && <p className="text-xs text-muted-foreground">{PS_DISCLAIMER}</p>}
      </div>

      {agenda.length > 0 && (
        <SheetSection id="one-pager-signals" title="Signals">
          <SignalList items={agenda} label="Signals" className="sm:grid sm:grid-cols-2 sm:gap-x-6 print:gap-y-0.5 print:leading-tight" />
        </SheetSection>
      )}

      {ask && (
        <SheetSection id="one-pager-ask" title="The Ask">
          <SheetFacts facts={askFacts(ask, project)} className="sm:grid-cols-[auto_1fr_auto_2fr]" />
        </SheetSection>
      )}

      {facts.length > 0 && <SheetFacts facts={facts} className="sm:grid-cols-[auto_1fr_auto_1fr]" />}
      {okrs.length > 0 && <SheetFacts facts={[{ term: 'OKRs', value: okrs.join(' · ') }]} />}

      {stageDeliverables.length > 0 && (
        <SheetSection id="one-pager-deliverables" title="Deliverables">
          <ul className="flex flex-col gap-1 print:gap-0.5">
            {stageDeliverables.map((item) => {
              let host = '';
              try {
                host = new URL(item.url).hostname;
              } catch {
                host = item.url;
              }
              return (
                <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2 print:no-underline">
                    {item.title}
                  </a>
                  <span className="text-xs text-muted-foreground">
                    {DELIVERABLE_STATUS_LABELS[item.status]} · {host}
                  </span>
                </li>
              );
            })}
          </ul>
        </SheetSection>
      )}

      {qualifications.length > 0 && (
        <SheetSection id="one-pager-qualification" title="Customer Qualification">
          <div role="region" aria-label="Customer qualification table" tabIndex={0} className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible">
            <QualificationTable qualifications={qualifications} />
          </div>
        </SheetSection>
      )}

      {topRisks.length > 0 && (
        <SheetSection id="one-pager-risks" title="Top Risks">
          <div role="region" aria-label="Risk table" tabIndex={0} className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring print:overflow-visible">
            <RiskTable risks={topRisks} />
          </div>
        </SheetSection>
      )}

      {criteriaLists.length > 0 && (
        <SheetSection id="one-pager-criteria" title={`Gate ${gate} Criteria`}>
          <div className="grid gap-4 sm:grid-cols-2">
            {criteriaLists.map(({ heading, items }) => (
              <div key={heading}>
                <h3 className="mb-1 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</h3>
                <ul className="flex flex-col gap-1 print:gap-0.5">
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
        </SheetSection>
      )}

      {checks.length > 0 && (
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {checks.map(({ id, title, review, items, entries }) => (
            <SheetSection key={id} id={id} title={title}>
              <p className="mb-1 text-xs text-muted-foreground">
                Gate {review.gateNumber} review · {formatDate(review.reviewDate)}
              </p>
              <ChecklistAnswers items={items} entries={entries} />
            </SheetSection>
          ))}
        </div>
      )}

      <SheetSection id="one-pager-decision" title="Decision" busy={!hydrated}>
        <p className="hidden print:block print:text-xs print:font-medium">{project.name} · Gate {gate}</p>
        {hydrated && (
          <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-2 print:mb-1.5">
            {GateReviewDecisionSchema.options.map((decision) => {
              const checked = decided?.decision === decision;
              return (
                <li key={decision} className="flex gap-2 font-medium">
                  <Box checked={checked} />
                  {checked ? decisionText(decided) : labelize(decision)}
                  {checked && ` · Recorded ${formatDate(decided.reviewDate)}`}
                </li>
              );
            })}
          </ul>
        )}
        <SheetFacts
          facts={[
            ...(hydrated && decided ? [
              { term: 'Rationale', value: decided.rationale },
              ...(handoffText(decided) ? [{ term: 'Follow-up', value: handoffText(decided) }] : []),
            ] : []),
            {
              term: 'Conditions',
              value:
                conditions.length > 0 ? (
                  <ul className="flex flex-col gap-1">
                    {conditions.map(({ condition, status }) => (
                      <li key={condition.id} className="flex items-start justify-between gap-3">
                        <ConditionText condition={condition} project={project} />
                        <ConditionStatusLabel status={status} />
                      </li>
                    ))}
                  </ul>
                ) : null,
            },
            { term: 'Next review', value: sheet.nextReview && formatDate(sheet.nextReview) },
          ]}
        />
      </SheetSection>

      {learned && (
        <SheetSection id="one-pager-lessons" title="Lessons">
          <Lessons review={learned} />
        </SheetSection>
      )}

    </Sheet>
  );
}
