'use client';

import { memo, type ReactNode } from 'react';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { formatCurrency, NO_VALUE } from '@/shared/lib/format-utils';
import { STAGE_COSTS, costsAhead, type ProjectFinancials } from '@/modules/financials/model';
import { AmountField } from './saved-field';

type Stage = (typeof STAGE_COSTS)[number]['stage'];
type StageRecord = 'plannedCostByStage' | 'actualCostByStage';

/** Each stage's name, with the letter its cost has in the ECV formulas. */
const STAGE_NAME: Record<Stage, { name: string; letter: string }> = {
  'business-case': { name: 'Feasibility', letter: 'F' },
  development: { name: 'Development', letter: 'D' },
  testing: { name: 'Testing', letter: 'V' },
  launch: { name: 'Launch', letter: 'C' },
};

const COLUMNS = ['Plan', 'Estimate', 'Spent', 'Still ahead'] as const;

export interface CostTableProps {
  financials: ProjectFinancials;
  /** The gate whose ECV formula applies: a stage it no longer counts has nothing ahead. */
  gate: number;
  onUpdate: (patch: Partial<ProjectFinancials>) => void;
}

/** The record with one stage set; null drops the stage, so an amount nobody entered is absent, not $0. */
function withStage(record: Record<string, number> | undefined, stage: Stage, amount: number | null): Record<string, number> {
  const { [stage]: _before, ...rest } = record ?? {};
  return amount === null ? rest : { ...rest, [stage]: amount };
}

/**
 * What each stage costs: planned, estimated now, spent so far and still ahead. The estimates are the
 * F, D, V and C of the ECV; what is still ahead is what the ECV subtracts, and its total divides the PI.
 */
export const CostTable = memo(function CostTable({ financials, gate, onUpdate }: CostTableProps) {
  const ahead = costsAhead(financials, gate);
  const total = (amounts: readonly (number | undefined)[]) => {
    const entered = amounts.filter((amount) => amount !== undefined);
    return entered.length === 0 ? NO_VALUE : formatCurrency(entered.reduce((sum, amount) => sum + amount, 0));
  };
  const save = (key: StageRecord, stage: Stage, amount: number | null) => onUpdate({ [key]: withStage(financials[key], stage, amount) });

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Costs ($)" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-4">
        {/* A narrow card stacks each stage's cells. The roles keep it a table to a screen reader when CSS lays it out as a grid. */}
        <table role="table" aria-label="Costs by stage" className="block w-full text-sm @lg:table">
          <thead role="rowgroup" className="hidden @lg:table-header-group">
            <tr role="row" className="border-b">
              <th role="columnheader" scope="col" className="h-9 text-left font-medium text-muted-foreground">Stage</th>
              {COLUMNS.map((column) => (
                <th key={column} role="columnheader" scope="col" className="h-9 whitespace-nowrap px-1 text-right font-medium text-muted-foreground last:pl-3 last:pr-0">{column}</th>
              ))}
            </tr>
          </thead>
          {STAGE_COSTS.map(({ stage, field, lastGate }) => {
            const { name, letter } = STAGE_NAME[stage];
            const spent = financials.actualCostByStage?.[stage];
            const over = spent !== undefined && spent > financials[field] ? spent - financials[field] : null;
            const overId = `${stage}-over-estimate`;
            const isAhead = gate <= lastGate;
            return (
              <tbody key={stage} role="rowgroup" className="block border-b @lg:table-row-group">
                <tr role="row" className="grid grid-cols-2 gap-2 py-3 @lg:table-row">
                  <th role="rowheader" scope="row" className="col-span-2 whitespace-nowrap text-left font-medium @lg:py-1.5 @lg:pr-2">
                    {name} ({letter})
                  </th>
                  <Cell label="Plan">
                    <AmountField
                      value={financials.plannedCostByStage?.[stage] ?? null}
                      onSave={(amount) => save('plannedCostByStage', stage, amount)}
                      min={0}
                      aria-label={`${name} plan ($)`}
                      className="h-9 px-2 tabular-nums @lg:text-right"
                    />
                  </Cell>
                  <Cell label="Estimate">
                    <AmountField
                      value={financials[field] || null}
                      onSave={(amount) => onUpdate({ [field]: amount ?? 0 })}
                      min={0}
                      placeholder="0"
                      aria-label={`${name} estimate (${letter}, $)`}
                      className="h-9 px-2 tabular-nums @lg:text-right"
                    />
                  </Cell>
                  <Cell label="Spent">
                    <AmountField
                      value={spent ?? null}
                      onSave={(amount) => save('actualCostByStage', stage, amount)}
                      min={0}
                      aria-label={`${name} spent ($)`}
                      aria-describedby={over === null ? undefined : overId}
                      className="h-9 px-2 tabular-nums @lg:text-right"
                    />
                  </Cell>
                  <td role="cell" className="whitespace-nowrap font-medium @lg:py-1.5 @lg:pl-3 @lg:text-right">
                    <span className="mb-1 block text-xs font-normal text-muted-foreground @lg:hidden">Still ahead</span>
                    <span className="flex h-9 items-center tabular-nums @lg:inline">{isAhead ? formatCurrency(ahead[field]) : NO_VALUE}</span>
                  </td>
                </tr>
                {over !== null && (
                  <tr role="row" className="block @lg:table-row">
                    <td role="cell" colSpan={5} className="block pb-3 @lg:table-cell @lg:pb-2">
                      <p id={overId} className={`flex items-start gap-1.5 text-xs font-medium ${STATUS_TONE.warning.text}`}>
                        <STATUS_TONE.warning.Icon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {name} spent {formatCurrency(over)} more than its estimate.{isAhead && ' Raise the estimate if more is to come.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}
          <tfoot role="rowgroup" className="block @lg:table-footer-group">
            <tr role="row" className="grid grid-cols-2 gap-2 py-3 font-semibold @lg:table-row">
              <th role="rowheader" scope="row" className="col-span-2 text-left @lg:py-2">Total</th>
              <TotalCell label="Plan">{total(STAGE_COSTS.map(({ stage }) => financials.plannedCostByStage?.[stage]))}</TotalCell>
              <TotalCell label="Estimate">{total(STAGE_COSTS.map(({ field }) => financials[field]))}</TotalCell>
              <TotalCell label="Spent">{total(STAGE_COSTS.map(({ stage }) => financials.actualCostByStage?.[stage]))}</TotalCell>
              <td role="cell" className="whitespace-nowrap @lg:py-2 @lg:pl-3 @lg:text-right" data-testid="still-ahead-total">
                <span className="mb-1 block text-xs font-normal text-muted-foreground @lg:hidden">Still ahead</span>
                <span className="tabular-nums">{formatCurrency(ahead.total)}</span>
              </td>
            </tr>
          </tfoot>
        </table>

        <AheadUnit financials={financials} total={ahead.total} onUpdate={onUpdate} />
      </CardContent>
    </Card>
  );
});

/** An input cell; stacked, it carries the column's name itself. */
function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td role="cell" className="align-top @lg:px-1 @lg:py-1.5">
      <span aria-hidden="true" className="mb-1 block text-xs text-muted-foreground @lg:hidden">{label}</span>
      {children}
    </td>
  );
}

function TotalCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td role="cell" className="@lg:px-1 @lg:py-2 @lg:text-right">
      <span className="mb-1 block text-xs font-normal text-muted-foreground @lg:hidden">{label}</span>
      <span className="tabular-nums">{children}</span>
    </td>
  );
}

/** The unit of what is still ahead, which divides the PI: dollars, or person-days for a team that ranks by people. */
function AheadUnit({ financials, total, onUpdate }: { financials: ProjectFinancials; total: number; onUpdate: CostTableProps['onUpdate'] }) {
  const { resourcesRemaining, resourcesRemainingUnit } = financials;
  const inDays = resourcesRemainingUnit === 'person-days';
  return (
    <div className="flex flex-col gap-3">
      <p id="count-ahead-in" className="text-sm font-medium">Count what is still ahead in</p>
      <RadioGroup
        aria-labelledby="count-ahead-in"
        value={resourcesRemainingUnit}
        onValueChange={(unit) =>
          // The dollars still ahead are not a count of days: the days start empty.
          onUpdate(unit === 'person-days' ? { resourcesRemainingUnit: 'person-days', resourcesRemaining: 0 } : { resourcesRemainingUnit: 'dollars' })
        }
      >
        <div className="flex items-center gap-2">
          <RadioGroupItem value="dollars" id="ahead-in-dollars" />
          <Label htmlFor="ahead-in-dollars" className="font-normal">Dollars ({formatCurrency(total)})</Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="person-days" id="ahead-in-days" />
          <Label htmlFor="ahead-in-days" className="font-normal">Person-days</Label>
        </div>
      </RadioGroup>
      {inDays && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="person-days">Person-days still ahead</Label>
          <div>
            <AmountField
              id="person-days"
              value={resourcesRemaining || null}
              onSave={(days) => onUpdate({ resourcesRemaining: days ?? 0 })}
              min={0}
              aria-describedby="person-days-rank"
              className="h-9 w-40 tabular-nums"
            />
          </div>
          <p id="person-days-rank" className="text-xs text-muted-foreground">Not ranked against projects measured in dollars.</p>
        </div>
      )}
    </div>
  );
}
