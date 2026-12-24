import type { ChecklistAnswer, ChecklistItem } from '@/modules/gates/model/checklist';
import type { GateReviewRecord } from '@/modules/gates/model/gate-review';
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

/** The gate criteria a review answered, in two columns: a Yes or No for each must-meet, and for each should-meet the score or the Yes or No it was given. */
export function CriteriaAnswers({ mustMeet, shouldMeet }: Pick<GateReviewRecord, 'mustMeet' | 'shouldMeet'>) {
  const lists = [
    { heading: 'Must meet', rows: mustMeet.map(({ criterion, met }) => ({ criterion, answer: yesNo(met) })) },
    { heading: 'Should meet', rows: shouldMeet.map((entry) => ({ criterion: entry.criterion, answer: 'met' in entry ? yesNo(entry.met) : `${entry.score} of 10` })) },
  ].filter(({ rows }) => rows.length > 0);
  if (lists.length === 0) return null;
  return (
    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {lists.map(({ heading, rows }) => (
        <div key={heading}>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</p>
          <ul aria-label={heading} className="flex flex-col gap-1 text-sm print:gap-0.5">
            {rows.map(({ criterion, answer }) => (
              <li key={criterion} className="flex items-start justify-between gap-3">
                <span>{criterion}</span>
                <span className="shrink-0 whitespace-nowrap font-medium tabular-nums">{answer}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
