'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { hasRoomForCopy } from '@/composition/data/previous-data';
import { changedCells } from '@/modules/projects/model';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { NO_VALUE, formatDate, formatNumberWithCommas } from '@/shared/lib/format-utils';
import { AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/shared/ui/alert-dialog';
import type { CsvUpdate } from './replace-all-requests';
import { fieldName, shown as migrationValue } from './migration-format';
import { ConfirmFooter, Notes, ScrollRegion, WarningLine, type FocusHandlers } from './replace-all-parts';

/** An exported cell as the list shows it. */
function shown(column: string, value: string): string {
  if (value === '') return NO_VALUE;
  if (column === 'payoff_pv' || column.endsWith('_cost')) return `$${formatNumberWithCommas(value)}`.replace('$-', '-$');
  return column.endsWith('_date') ? formatDate(value) : value;
}

/** "3 projects updated, 1 added, 7 unchanged": the counts that are not 0. */
export function countsText(counts: readonly (readonly [n: number, verb: string])[]): string {
  return counts
    .filter(([n]) => n > 0)
    .map(([n, verb], i) => (i > 0 ? `${n} ${verb}` : `${n} ${n === 1 ? 'project' : 'projects'} ${verb}`))
    .join(', ');
}

const HEAD = 'pt-3 text-left font-semibold wrap-anywhere';

/** What a CSV file changes, each old value beside the new one, before any of it is stored. The list does not change while it is open: storing it is refused once one of its projects has. */
export function CsvUpdateContent({ update, onConfirm, ...focus }: { update: CsvUpdate; onConfirm: (keepCopy: boolean) => void } & FocusHandlers) {
  const { file, added, changes, unchanged, notes, replacesCopyFrom, reviewedGateFiles } = update;
  const cell = reviewedGateFiles ? migrationValue : shown;
  const [hasRoom] = useState(() => {
    const size = (value: unknown) => JSON.stringify(value).length;
    const growth = size(changes.map(({ after }) => after)) - size(changes.map(({ before }) => before));
    const copy = [...changes.map(({ before }) => ({ id: before.id, base: before.updatedAt, project: before })), ...added.map(({ id, updatedAt }) => ({ id, base: updatedAt, project: null }))];
    return hasRoomForCopy([copy, added, ' '.repeat(Math.max(0, growth))]);
  });
  const isNothing = changes.length + added.length === 0;
  const title = reviewedGateFiles
    ? (isNothing ? 'No changes to import' : 'Import reviewed inputs?')
    : (isNothing ? `${file} changes nothing` : `Add and update from ${file}?`);
  return (
    <AlertDialogContent className="max-w-2xl" {...focus}>
      <AlertDialogHeader>
        <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
        <AlertDialogDescription>{countsText([[changes.length, 'to update'], [added.length, 'to add'], [unchanged, 'unchanged']])}</AlertDialogDescription>
      </AlertDialogHeader>
      {!isNothing && (
        <ScrollRegion label="Project changes" className="max-h-[45dvh]">
          <table className="w-full table-fixed text-xs tabular-nums sm:text-sm">
            <thead>
              <tr className="text-left">
                <th scope="col" colSpan={reviewedGateFiles && !changes.length ? 2 : 1} className="pr-3 font-medium">{reviewedGateFiles ? 'Field' : 'Column'}</th>
                {(!reviewedGateFiles || changes.length > 0) && <th scope="col" className="pr-3 font-medium">Now</th>}
                <th scope="col" className="font-medium">New</th>
              </tr>
            </thead>
            {added.map((project) => (
              <tbody key={project.id}>
                <tr>
                  <th colSpan={3} scope="rowgroup" className={HEAD}>
                    <Plus className="mr-1.5 inline h-4 w-4" aria-hidden="true" />
                    New project: {project.name}
                  </th>
                </tr>
                {reviewedGateFiles ? (
                  changedCells(undefined, project).filter(({ column }) => column !== 'name').map(({ column, to }) => (
                    <tr key={column} className="border-b align-top last:border-b-0">
                      <th scope="row" colSpan={2} className="py-1 pr-3 text-left font-normal wrap-anywhere">
                        {fieldName(column)}{' '}
                        {!project.financials.importEvidence?.some((source) => source.field === column) && (
                          <StatusBadge tone="neutral">{column === 'gate_number' ? 'From stage' : 'Default'}</StatusBadge>
                        )}
                      </th>
                      <td className="py-1 font-medium whitespace-pre-line wrap-anywhere">{cell(column, to)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="wrap-anywhere">
                      {changedCells(undefined, project).filter(({ column }) => column !== 'name').map(({ column, to }) => `${column}: ${shown(column, to)}`).join('; ')}
                    </td>
                  </tr>
                )}
              </tbody>
            ))}
            {changes.map(({ before, after, warnings }) => (
              <tbody key={before.id}>
                <tr>
                  <th colSpan={3} scope="rowgroup" className={HEAD}>{before.name}</th>
                </tr>
                {warnings.map((warning) => (
                  <tr key={warning}>
                    <td colSpan={3}>
                      <WarningLine>{warning}</WarningLine>
                    </td>
                  </tr>
                ))}
                {changedCells(before, after).map(({ column, from, to }) => (
                  <tr key={column} className="align-top">
                    <th scope="row" className="py-0.5 pr-3 text-left font-normal wrap-anywhere">{reviewedGateFiles ? fieldName(column) : column}</th>
                    <td className="py-0.5 pr-3 whitespace-pre-line wrap-anywhere">{cell(column, from)}</td>
                    <td className="py-0.5 whitespace-pre-line wrap-anywhere">{cell(column, to)}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </ScrollRegion>
      )}
      <Notes notes={hasRoom && replacesCopyFrom !== undefined ? [...notes, `The copy from before ${replacesCopyFrom} goes: only the last one is kept.`] : notes} />
      {isNothing ? (
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
        </AlertDialogFooter>
      ) : (
        <ConfirmFooter hasRoom={hasRoom} confirm={<AlertDialogAction onClick={() => onConfirm(hasRoom)}>Add and update</AlertDialogAction>} />
      )}
    </AlertDialogContent>
  );
}
