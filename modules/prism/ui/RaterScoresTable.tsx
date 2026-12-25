import { Bot, MessagesSquare } from 'lucide-react';
import { PRISM_GATE_CUTOFF, PS_DISCLAIMER, PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import type { raterResult } from '@/modules/prism/model/prism-calculator';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { DEBATE_ZONE_THRESHOLD } from '@/modules/prism/model/ps-model';
import type { PrismCalculations, PrismRater } from '@/modules/projects/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { cn } from '@/shared/lib/utils';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/shared/ui/table';

/** One rater as a column: criterion scores by id, only where every sub-factor is scored. */
export interface RaterColumn {
  rater: PrismRater;
  name: string;
  scores: Record<string, number>;
  result: ReturnType<typeof raterResult>;
}

// The criteria and the spread stay in view while a wide panel of raters scrolls between them, unless
// enlarged text would leave no room between.
const CRITERION = '@[15rem]:sticky left-0 z-10 h-auto bg-card px-0 py-2 pr-1.5 text-xs text-foreground sm:text-sm';
const CELL = 'px-1.5 py-2 text-right tabular-nums sm:px-2';
// On a phone its shadow says that raters are under it.
const SPREAD = '@[15rem]:sticky right-0 z-10 bg-card pr-0 shadow-[inset_1px_0_0_var(--color-border),-6px_0_6px_-4px_rgb(0_0_0/0.2)] sm:pr-0 sm:shadow-none';
const HEAD = 'h-auto min-w-12 px-1.5 py-2 text-right align-bottom text-xs sm:px-2';

/**
 * Who gave what: criteria down, raters across (people, then AI runs), and last how far the people
 * spread, with the rows to talk about marked. An AI run never counts in the spread.
 */
export function RaterScoresTable({ columns, groupStats }: { columns: readonly RaterColumn[]; groupStats: PrismCalculations['groupStats'] }) {
  const totals = columns.flatMap(({ rater, result }) => (rater.type === 'human' && result.total !== null ? [Number(result.total.toFixed(1))] : []));
  const mean = totals.reduce((sum, total) => sum + total, 0) / totals.length;
  const totalSpread = totals.length < 2 ? null : Math.sqrt(totals.reduce((sum, total) => sum + (total - mean) ** 2, 0) / totals.length);
  // The team's mean can pass a project that one of them would stop.
  const split = totals.some((total) => total >= PRISM_GATE_CUTOFF) && totals.some((total) => total < PRISM_GATE_CUTOFF);
  const ordered = [...columns.filter(({ rater }) => rater.type === 'human'), ...columns.filter(({ rater }) => rater.type !== 'human')];
  return (
    <Card>
      <CardHeader className="p-4 pb-2 sm:p-6 sm:pb-2">
        <SectionHeader title="Scores by Rater" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-3 p-4 pt-0 sm:p-6 sm:pt-0">
        <Table scrollLabel="Scores by rater">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className={cn(CRITERION, 'align-bottom text-muted-foreground sm:text-xs')}>Criterion</TableHead>
              {ordered.map(({ rater, name }) => (
                <TableHead key={rater.id} scope="col" className={cn(HEAD, 'text-foreground')}>
                  {rater.type === 'human' ? null : <Bot className="mb-0.5 ml-auto h-3.5 w-3.5 text-accent-ink" aria-hidden="true" />}
                  {name}
                </TableHead>
              ))}
              <TableHead scope="col" className={cn(HEAD, SPREAD)}>Team spread (SD)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {PRISM_CRITERIA.map((criterion) => {
              const spread = groupStats?.standardDeviations[criterion.id];
              const debate = groupStats?.debateZones.includes(criterion.id) ?? false;
              return (
                <TableRow key={criterion.id} className="hover:bg-transparent">
                  <TableHead scope="row" className={CRITERION}>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {criterion.name}
                      {debate && <StatusBadge tone="warning" icon={MessagesSquare}>Debate</StatusBadge>}
                    </span>
                  </TableHead>
                  {ordered.map(({ rater, scores }) => (
                    <TableCell key={rater.id} className={CELL}>{scores[criterion.id]?.toFixed(1) ?? NO_VALUE}</TableCell>
                  ))}
                  <TableCell className={cn(CELL, SPREAD, debate ? 'font-semibold' : 'text-muted-foreground')}>{spread?.toFixed(2) ?? NO_VALUE}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter className="bg-transparent">
            <TableRow className="hover:bg-transparent">
              <TableHead scope="row" className={CRITERION}>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  Total of 100
                  {split && <StatusBadge tone="warning" icon={MessagesSquare}>Debate</StatusBadge>}
                </span>
              </TableHead>
              {ordered.map(({ rater, result }) => (
                <TableCell key={rater.id} className={CELL}>
                  {result.total === null ? `${result.scored.length} of ${PRISM_CRITERIA.length} scored` : result.total.toFixed(1)}
                </TableCell>
              ))}
              <TableCell className={cn(CELL, SPREAD, split ? 'font-semibold' : 'text-muted-foreground')}>{totalSpread?.toFixed(2) ?? NO_VALUE}</TableCell>
            </TableRow>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="row" className={CRITERION}>{PS_PRISM_LABEL}</TableHead>
              {ordered.map(({ rater, result }) => (
                <TableCell key={rater.id} className={CELL}>{result.ps === null ? NO_VALUE : formatPs(result.ps)}</TableCell>
              ))}
              <TableCell className={cn(CELL, SPREAD)}>{NO_VALUE}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
        <p className="text-xs text-muted-foreground">
          Debate marks a criterion’s team spread above {DEBATE_ZONE_THRESHOLD}, a PrismOS convention, or totals on both sides of {PRISM_GATE_CUTOFF}. {PS_DISCLAIMER}
        </p>
      </CardContent>
    </Card>
  );
}
