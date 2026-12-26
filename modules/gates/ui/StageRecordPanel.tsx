'use client';

import { useId } from 'react';
import { compareStage, stageRecordText, type StageComparison, type StageRecord } from '@/modules/gates/model/stage-record';
import { MIN_CASES } from '@/modules/portfolio/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { Table } from '@/shared/ui/table';
import { useStageRecords } from './use-stage-records';

type Row = { record: StageRecord; comparison: StageComparison | null };

const rangeText = ([low, high]: [number, number]) => (low === high ? `${low}` : `${low} to ${high}`);

/** The finding, over the stages with enough answers to compare: the first one outside its range by name, and how many more there are. */
function finding(rows: readonly Row[]): string {
  const compared = rows.flatMap(({ record, comparison }) => (comparison ? [{ record, comparison }] : []));
  if (compared.length === 0) return 'Too few projects with an estimate have finished a stage to compare';
  const [first, ...others] = compared.filter(({ comparison }) => comparison.outside !== null);
  if (!first) return 'No stage is outside what the estimates allow';
  const { record, comparison: { outside, couldEnd, allowed, of } } = first;
  const what = record.stage === 'Market' ? 'projects meet their objectives' : `projects get through ${record.stage}`;
  const [direction, end] = outside === 'fewer' ? ['Fewer', `at most ${couldEnd[1]}`] : ['More', `at least ${couldEnd[0]}`];
  const more = others.length === 0 ? '' : `. ${others.length} more ${others.length === 1 ? 'stage is' : 'stages are'} outside`;
  return `${direction} ${what} than estimated: ${end} of ${of}, and the estimates allow ${rangeText(allowed)}${more}`;
}

/**
 * What became of the projects that went into each stage, beside what their estimates allow. Counts and
 * ranges, never a percent, a color or a verdict: no source sets a mark for them. Left out until a project
 * has finished a stage.
 */
export function StageRecordPanel() {
  const id = useId();
  const records = useStageRecords();
  if (records.length === 0) return null;

  const rows = records.map((record): Row => {
    const comparison = compareStage(record);
    return { record, comparison: comparison.answered < MIN_CASES ? null : comparison };
  });
  const withoutEstimate = new Set(records.flatMap((record) => record.withoutEstimate)).size;

  return (
    <section aria-labelledby={id} className="flex break-inside-avoid flex-col gap-3">
      <SectionHeader id={id} title="Estimates and Outcomes" className="mb-0" />
      <h3 className="text-base font-semibold leading-snug">{finding(rows)}</h3>
      <Table scrollLabel="Estimates and outcomes table" wrapperClassName="rounded-md border">
        <thead>
          <tr className="border-b bg-muted/50 text-left text-xs font-medium text-muted-foreground">
            <th scope="col" className="px-4 py-2">Stage</th>
            <th scope="col" className="hidden px-4 py-2 sm:table-cell">What happened</th>
            <th scope="col" className="px-4 py-2">Could end at</th>
            <th scope="col" className="px-4 py-2">The estimates allow</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ record, comparison }) => (
            <tr key={record.stage} className="border-b align-top last:border-0">
              <th scope="row" className="px-4 py-2 text-left font-medium">
                {record.stage} ({record.symbol})
                {/* On a phone what happened sits under the stage. */}
                <p className="text-xs font-normal text-muted-foreground sm:hidden">{stageRecordText(record)}</p>
              </th>
              <td className="hidden px-4 py-2 sm:table-cell">{stageRecordText(record)}</td>
              <td className="px-4 py-2 tabular-nums">{comparison ? `${rangeText(comparison.couldEnd)} of ${comparison.of}` : NO_VALUE}</td>
              <td className="px-4 py-2 tabular-nums">{comparison ? `${rangeText(comparison.allowed)} of ${comparison.of}` : NO_VALUE}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="text-xs text-muted-foreground">
        Counts projects from their recorded Go. The allowed range holds in 95 of 100 cases when the estimates are right and one project says nothing about another. A Final review answers for the market.
        {withoutEstimate > 0 && ` ${withoutEstimate} ${withoutEstimate === 1 ? 'project is' : 'projects are'} counted in a stage but not compared there: nobody had estimated its chance before the answer, or it was still the one every project starts with.`}
      </p>
    </section>
  );
}
