import { ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import { recordedNumbers } from '@/modules/gates/model/gate-numbers';
import type { GateReviewAttendee, GateReviewRecord, GateSnapshot } from '@/modules/gates/model/gate-review';
import { SUPPLY_CHECK_ITEMS } from '@/modules/gates/model/supply-check';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import type { PrismProject } from '@/modules/projects/model';
import { formatDate } from '@/shared/lib/format-utils';
import { ChecklistAnswers, CriteriaAnswers } from './recorded-answers';
import { ConditionText } from './GateConditions';
import { GATE_REVIEW_DECISION_META, decisionText } from './gate-review-meta';
import { Sheet, SheetFacts, SheetNumbers, SheetSection } from './sheet-parts';

/** Lines to sign on: one for each attendee, or three blank ones when nobody was entered. */
function SignOff({ attendees }: Pick<GateReviewRecord, 'attendees'>) {
  const rows: GateReviewAttendee[] = attendees.length > 0 ? attendees : ['a', 'b', 'c'].map((id) => ({ id, name: '', role: '', signedOff: false }));
  return (
    <table className="w-full text-left">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="w-1/4 py-0.5 font-medium">Name</th>
          <th scope="col" className="w-1/4 py-0.5 font-medium">Role</th>
          <th scope="col" className="py-0.5 font-medium">Signature</th>
          <th scope="col" className="w-1/6 py-0.5 font-medium">Date</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((attendee) => (
          <tr key={attendee.id} className="h-7 border-b border-foreground/40 align-bottom">
            <td className="pb-1 font-medium">{attendee.name}</td>
            <td className="pb-1">{attendee.role}</td>
            <td className="pb-1 text-xs text-muted-foreground">{attendee.signedOff && `Signed off${attendee.signedBy ? `, recorded by ${attendee.signedBy}` : ''}`}</td>
            <td className="pb-1">{attendee.signedAt && formatDate(attendee.signedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** What was known of the assumptions due by the gate: the ones that did not hold up, or had no answer, by name. */
function assumptionsText(assumptions: NonNullable<GateSnapshot['assumptions']>): string {
  const textsOf = (held: boolean | undefined) => assumptions.filter((assumption) => assumption.held === held).map(({ text }) => text);
  const named = (texts: string[], word: string) => (texts.length === 0 ? [] : [`${texts.length} ${word}: ${texts.join('; ')}`]);
  const heldUp = textsOf(true).length;
  return [...(heldUp === 0 ? [] : [`${heldUp} held up`]), ...named(textsOf(false), 'proved wrong'), ...named(textsOf(undefined), 'untested')].join('. ');
}

/**
 * One recorded gate decision to hand out and sign: that gate, the numbers it was taken on (the
 * review's snapshot, not today's), the criteria as answered, the decision with its rationale and
 * conditions, the next gate date and the sign-off lines.
 */
export function RecordedReviewSheet({ project, review }: { project: PrismProject; review: GateReviewRecord }) {
  const { icon } = GATE_REVIEW_DECISION_META[review.decision];
  const numbers = recordedNumbers(review, project);
  const open = review.deliverables.filter((d) => !d.complete).map((d) => d.label);
  const done = review.deliverables.length - open.length;
  const conditions = review.conditions ?? [];
  const checks = [
    { id: 'recorded-supply', title: 'Supply and Vulnerability', items: SUPPLY_CHECK_ITEMS, entries: review.supplyCheck ?? [] },
    { id: 'recorded-eco', title: 'Eco-design', items: ECO_CHECK_ITEMS, entries: review.ecoCheck ?? [] },
  ].filter(({ entries }) => entries.length > 0);
  const facts = [
    { term: 'Rationale', value: <span className="whitespace-pre-wrap">{review.rationale}</span> },
    {
      term: 'Conditions',
      value: conditions.length > 0 && (
        <ul className="flex flex-col gap-1">
          {conditions.map((condition) => (
            <li key={condition.id}>
              <ConditionText condition={condition} project={project} />
            </li>
          ))}
        </ul>
      ),
    },
    { term: 'Next gate date', value: review.nextGateDate && formatDate(review.nextGateDate) },
    {
      term: 'Deliverables',
      value: review.deliverables.length > 0 && `${done} of ${review.deliverables.length} complete${open.length > 0 ? `. Open: ${open.join(', ')}` : ''}`,
    },
    { term: 'Assumptions', value: review.snapshot?.assumptions && assumptionsText(review.snapshot.assumptions) },
    { term: 'Decided by', value: review.decidedBy },
    { term: 'Recorded by', value: review.recordedBy },
    { term: 'Minutes', value: review.minutesSummary && <span className="whitespace-pre-wrap">{review.minutesSummary}</span> },
  ].filter(({ value }) => value);

  return (
    <Sheet project={project} heading={`Gate ${review.gateNumber} Decision · ${formatDate(review.reviewDate)}`}>
      {numbers.length > 0 && (
        <SheetSection id="recorded-numbers" title="Numbers When Recorded">
          <SheetNumbers numbers={numbers} className="sm:grid-cols-5" />
          {review.snapshot?.ps != null && <p className="mt-2 text-xs text-muted-foreground">{PS_DISCLAIMER}</p>}
        </SheetSection>
      )}

      {review.mustMeet.length + review.shouldMeet.length > 0 && (
        <SheetSection id="recorded-criteria" title={`Gate ${review.gateNumber} Criteria`}>
          <CriteriaAnswers mustMeet={review.mustMeet} shouldMeet={review.shouldMeet} />
        </SheetSection>
      )}

      {checks.length > 0 && (
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {checks.map(({ id, title, items, entries }) => (
            <SheetSection key={id} id={id} title={title}>
              <ChecklistAnswers items={items} entries={entries} />
            </SheetSection>
          ))}
        </div>
      )}

      <SheetSection id="recorded-decision" title="Decision">
        <p className="mb-2 flex items-center gap-2 text-lg font-bold">
          {icon({ className: 'h-5 w-5' })}
          {decisionText(review)}
        </p>
        <SheetFacts facts={facts} />
      </SheetSection>

      <SheetSection id="recorded-sign-off" title="Attendees and Sign-Off">
        <SignOff attendees={review.attendees} />
      </SheetSection>
    </Sheet>
  );
}
