'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { settledAssumptions, untestedAssumptions, withAnswer, withoutAnswer, type ProjectAssumption } from '@/modules/projects/model';
import { AnswerForm } from './AnswerForm';
import { AssumptionBadge } from './AssumptionBadge';
import { AssumptionForm } from './AssumptionForm';

/** The project's assumptions: the untested ones by gate, then the settled ones folded into one line. */
export function AssumptionList({ assumptions, gates, canEdit, onSave, onRemove, focusNext }: {
  assumptions: readonly ProjectAssumption[];
  /** The project's gates still ahead. */
  gates: readonly number[];
  canEdit: boolean;
  /** Saves the list; `close` runs once it is stored. */
  onSave: (next: ProjectAssumption[], close: () => void) => Promise<void>;
  onRemove: (assumption: ProjectAssumption) => void;
  /** Sends focus, after the next change, to the control with this `data-focus-key`. */
  focusNext: (key: string) => void;
}) {
  // As it was when its form opened: a save shows before it is stored, and an answer that moved the row to
  // the other list would take the form, and what was typed, with it.
  const [open, setOpen] = useState<{ assumption: ProjectAssumption; form: 'words' | 'answer' } | null>(null);
  const listed = assumptions.map((assumption) => (assumption.id === open?.assumption.id ? open.assumption : assumption));
  const untested = untestedAssumptions(listed);
  const settled = settledAssumptions(listed);
  const wrong = settled.filter(({ result }) => result?.held === false).length;

  /** Saves the change over the row as it is stored now, not as the form found it. */
  const change = (id: string, edit: (assumption: ProjectAssumption) => ProjectAssumption, focusKey: string) =>
    onSave(assumptions.map((assumption) => (assumption.id === id ? edit(assumption) : assumption)), () => {
      focusNext(focusKey);
      setOpen(null);
    });

  const row = (assumption: ProjectAssumption) => {
    const { id, text, test, owner, gate, result } = assumption;
    const cancel = (key: string) => () => {
      focusNext(`${key}:${id}`);
      setOpen(null);
    };
    if (open?.assumption.id === id) {
      return (
        <li key={id} className="py-3">
          {open.form === 'words' ? (
            <AssumptionForm
              assumption={assumption}
              gates={gates}
              onCancel={cancel('edit-assumption')}
              onSave={(fields) => change(id, ({ createdAt, result: answer }) => ({ id, createdAt, ...fields, ...(answer && { result: answer }) }), `edit-assumption:${id}`)}
            />
          ) : (
            <AnswerForm
              assumption={assumption}
              onCancel={cancel(result ? 'edit-assumption' : 'settle')}
              // The row moves to the other list, which may be folded: its line is always there.
              onSave={(answer) => change(id, (stored) => withAnswer(stored, answer, new Date().toISOString()), 'settled')}
              onClear={() => change(id, withoutAnswer, `settle:${id}`)}
            />
          )}
        </li>
      );
    }
    // Another row's form would take the place of the open one, and what was typed in it.
    const action = (label: string, key: string, onClick: () => void) => (
      <Button data-focus-key={`${key}:${id}`} size="sm" variant="ghost" className="h-8" aria-label={`${label} ${text}`} disabled={open !== null && key !== 'remove-assumption'} onClick={onClick}>
        {label}
      </Button>
    );
    return (
      <li key={id} className="flex flex-col gap-1 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          {/* At least 15rem for the text: on a phone the actions wrap below it. */}
          <div className="flex min-w-0 flex-[1_1_15rem] flex-wrap items-center gap-2">
            <AssumptionBadge assumption={assumption} />
            <span className="font-medium">{text}</span>
          </div>
          {canEdit && (
            <div className="flex gap-1">
              {!result && action('Settle', 'settle', () => setOpen({ assumption, form: 'answer' }))}
              {action('Edit', 'edit-assumption', () => setOpen({ assumption, form: result ? 'answer' : 'words' }))}
              {action('Remove', 'remove-assumption', () => onRemove(assumption))}
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{[`By Gate ${gate}`, ...(test ? [test] : []), ...(owner ? [owner] : [])].join(' · ')}</p>
        {result?.note && <p className="text-sm">{result.note}</p>}
      </li>
    );
  };

  return (
    <>
      {untested.length > 0 && <ul aria-label="Untested assumptions" className="flex flex-col divide-y">{untested.map(row)}</ul>}
      {settled.length > 0 && (
        <details className="group">
          <summary
            data-focus-key="settled"
            className="flex cursor-pointer list-none items-center gap-1 rounded-sm text-sm text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden"
          >
            <ChevronRight className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90" aria-hidden="true" />
            {settled.length} settled{wrong > 0 && `, ${wrong} proved wrong`}
          </summary>
          <ul aria-label="Settled assumptions" className="flex flex-col divide-y">{settled.map(row)}</ul>
        </details>
      )}
    </>
  );
}
