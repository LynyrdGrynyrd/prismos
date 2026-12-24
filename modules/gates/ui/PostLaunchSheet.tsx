import { ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import { hasLessons, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { launchResults } from '@/modules/gates/model/value-realization';
import type { PrismProject } from '@/modules/projects/model';
import { NO_VALUE, formatCurrency, formatCurrencyShort, formatDate, labelize } from '@/shared/lib/format-utils';
import { ChecklistAnswers } from './recorded-answers';
import { LaunchResults } from './LaunchResults';
import { Lessons } from './Lessons';
import { VerdictBadge } from './PostLaunchReviews';
import { Sheet, SheetFacts, SheetSection } from './sheet-parts';

const show = <T,>(value: T | undefined, format: (value: T) => string) => (value === undefined ? NO_VALUE : format(value));

/** One post-launch review to hand out: the plan against what happened, the verdict and the lessons. */
export function PostLaunchSheet({ project, review }: { project: PrismProject; review: PostLaunchReview }) {
  const rows = [
    ['Revenue, first 12 months', show(review.projectedRevenue12m, formatCurrency), show(review.actualRevenue12m, formatCurrency)],
    ['Development cost', show(review.projectedTotalCost, formatCurrency), show(review.actualTotalCost, formatCurrency)],
    ['Launch date', show(review.targetLaunchDate, formatDate), show(review.actualLaunchDate, formatDate)],
  ];
  const approved = review.gateApprovedEcv;
  const facts = [
    { term: 'Financial objectives', value: <VerdictBadge met={review.metFinancialObjectives} /> },
    ...(review.teamDeliveredAsPromised === undefined
      ? []
      : [{ term: 'Team delivered as promised', value: review.teamDeliveredAsPromised ? 'Yes' : 'No' }]),
    ...(approved === undefined
      ? []
      : [{ term: review.gateApprovedAt === undefined ? 'ECV approved' : `ECV approved at Gate ${review.gateApprovedAt}`, value: formatCurrencyShort(approved) }]),
    { term: 'Reviewed by', value: review.reviewedBy },
  ];
  return (
    <Sheet project={project} heading={`${labelize(review.reviewType)} Post-Launch Review · ${formatDate(review.reviewedAt)}`}>
      <SheetSection id="launch-results" title="Results">
        <table className="mb-3 w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-0.5 font-medium">Measure</th>
              <th scope="col" className="py-0.5 font-medium">Plan</th>
              <th scope="col" className="py-0.5 font-medium">Actual</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([measure, plan, actual]) => (
              <tr key={measure} className="border-t">
                <th scope="row" className="py-0.5 font-normal">{measure}</th>
                <td className="py-0.5 tabular-nums">{plan}</td>
                <td className="py-0.5 tabular-nums">{actual}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <LaunchResults results={launchResults(review)} />
      </SheetSection>

      <SheetFacts facts={facts} />

      {hasLessons(review) && (
        <SheetSection id="launch-lessons" title="Lessons">
          <Lessons review={review} />
        </SheetSection>
      )}

      {review.ecoCheck && review.ecoCheck.length > 0 && (
        <SheetSection id="launch-eco" title="Eco-design">
          <ChecklistAnswers items={ECO_CHECK_ITEMS} entries={review.ecoCheck} />
        </SheetSection>
      )}
    </Sheet>
  );
}
