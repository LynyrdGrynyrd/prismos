import type { ReactNode } from 'react';
import type { ChecklistAnswer, ChecklistItem } from '@/modules/gates/model/checklist';
import type { GateReviewRecord, MustMeetCriterion, ShouldMeetCriterion } from '@/modules/gates/model/gate-review';
import { ChecklistAnswerLabel } from './Checklist';

/** What needs talking about comes first. */
const ANSWER_ORDER = ['no', 'yes', 'not-applicable'] as const;

/** A checklist's recorded answers (supply and vulnerability, eco-design), grouped so the Nos lead, each note after its question. */
export function ChecklistAnswers({
  items,
  entries,
}: {
  items: readonly ChecklistItem[];
  entries: readonly { item: string; answer: ChecklistAnswer; note?: string }[];
}) {
  const groups = ANSWER_ORDER.map((answer) => ({ answer, given: entries.filter((entry) => entry.answer === answer) })).filter(({ given }) => given.length > 0);
  return (
    <dl className="flex flex-col gap-1 text-sm print:text-xs">
      {groups.map(({ answer, given }) => (
        <div key={answer}>
          <dt className="mr-2 inline font-medium [&>span]:align-bottom">
            <ChecklistAnswerLabel answer={answer} />
          </dt>
          <dd className="inline">
            {given.map(({ item, note }) => `${items.find((i) => i.id === item)!.label}${note ? ` (${note})` : ''}`).join(' · ')}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const yesNo = (met: boolean) => <ChecklistAnswerLabel answer={met ? 'yes' : 'no'} />;

function answerOf(entry: MustMeetCriterion | ShouldMeetCriterion): ReactNode {
  if ('unanswered' in entry) return 'Not answered';
  return 'met' in entry ? yesNo(entry.met) : `${entry.score} of 10`;
}

/** The gate criteria of a review, in two columns, each with the Yes, No or score it was given. */
export function CriteriaAnswers({ mustMeet, shouldMeet }: Pick<GateReviewRecord, 'mustMeet' | 'shouldMeet'>) {
  const lists = [
    { heading: 'Must meet', entries: mustMeet },
    { heading: 'Should meet', entries: shouldMeet },
  ].filter(({ entries }) => entries.length > 0);
  if (lists.length === 0) return null;
  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {lists.map(({ heading, entries }) => (
        <div key={heading}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</p>
          <ul aria-label={heading} className="flex flex-col gap-1 text-sm print:gap-0.5">
            {entries.map((entry) => (
              <li key={entry.criterion} className="flex items-start justify-between gap-3">
                <span>{entry.criterion}</span>
                <span className="shrink-0 whitespace-nowrap font-medium tabular-nums">{answerOf(entry)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
