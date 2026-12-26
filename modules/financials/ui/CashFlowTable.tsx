'use client';

import { memo, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { FieldError } from '@/shared/components/FieldError';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { NO_VALUE, formatCurrency } from '@/shared/lib/format-utils';
import { LAST_CASH_FLOW_YEAR } from '@/modules/financials/model';
import { cellsBelow, gridRows, nextYear, parsePastedAmounts, withAmount, type CashFlow, type Cell, type GridRow } from './cash-flow-grid';
import { AmountField, PercentField } from './saved-field';

export interface CashFlowTableProps {
  cashFlows: readonly CashFlow[];
  discountRate: number;
  pv: number;
  /** Changes the project's cash flows as they are when it runs: an Undo can come long after the removal. */
  onEditCashFlows: (edit: (current: readonly CashFlow[]) => CashFlow[]) => void;
  onDiscountRate: (rate: number) => void;
}

const keyOf = ({ year, nth }: Cell) => `${year}-${nth}`;

/**
 * The yearly cash flows as an editable grid. Years 1 to 5 are open from the start and only a year with
 * an amount is stored. Enter goes to the next year, and a column pasted from a spreadsheet fills down.
 *
 * Year 0 is the launch year (Cooper's convention). The PV is the payoff S, valued at launch.
 */
export const CashFlowTable = memo(function CashFlowTable({ cashFlows, discountRate, pv, onEditCashFlows, onDiscountRate }: CashFlowTableProps) {
  const [openYears, setOpenYears] = useState<readonly number[]>([1, 2, 3, 4, 5]);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const addYear = useRef<HTMLButtonElement>(null);
  /** The cell to focus once it is on screen. */
  const focusNext = useRef<Cell | null>(null);

  const rows = gridRows(cashFlows, openYears);
  const next = nextYear(rows);

  const focusCell = (cell: Cell) => card.current?.querySelector<HTMLInputElement>(`[data-cell="${keyOf(cell)}"]`)?.focus();
  useEffect(() => {
    if (focusNext.current === null) return;
    focusCell(focusNext.current);
    focusNext.current = null;
  });

  const open = (year: number) => {
    setOpenYears((years) => [...years, year]);
    focusNext.current = { year, nth: 0 };
  };

  const goDown = (event: KeyboardEvent, index: number) => {
    if (event.key !== 'Enter') return;
    // Or the button this lands on takes the same key press as a click.
    event.preventDefault();
    const below = rows[index + 1];
    if (below) focusCell(below);
    else addYear.current?.focus();
  };

  const paste = (event: ClipboardEvent<HTMLInputElement>, index: number) => {
    const text = event.clipboardData.getData('text');
    setPasteError(null);
    // One value goes into the field like any other text.
    if (!/[\t\n\r]/.test(text.trim())) return;
    event.preventDefault();
    const amounts = parsePastedAmounts(text);
    if (amounts === null) {
      setPasteError('Paste one column or one row of numbers.');
      return;
    }
    const cells = cellsBelow(rows, index, amounts.length);
    if (cells.length < amounts.length) {
      setPasteError(`Years stop at ${LAST_CASH_FLOW_YEAR}. Paste ${cells.length} numbers or fewer here.`);
      return;
    }
    // What was typed here first is saved now, so it can't overwrite the pasted value on the way out.
    event.currentTarget.blur();
    onEditCashFlows((current) => cells.reduce<CashFlow[]>((flows, cell, i) => withAmount(flows, cell, amounts[i]!), [...current]));
    setOpenYears((years) => [...years, ...cells.map(({ year }) => year)]);
    focusNext.current = cells.at(-1)!;
  };

  const remove = ({ amount, ...cell }: GridRow, index: number) => {
    const { year } = cell;
    setOpenYears((years) => years.filter((open) => open !== year));
    if (amount !== null) onEditCashFlows((current) => withAmount(current, cell, null));
    const neighbour = rows[index + 1] ?? rows[index - 1];
    if (neighbour) focusNext.current = neighbour.year === year ? { year, nth: 0 } : neighbour;
    else addYear.current?.focus();
    const left = rows.filter((row) => row.year === year && row.amount !== null).length - 1;
    toast(`Year ${year} removed`, {
      action: {
        label: 'Undo',
        onClick: () => {
          setOpenYears((years) => [...years, year]);
          if (amount === null) return;
          onEditCashFlows((current) => {
            // An amount entered for the year since then stays, and the removed one does not join it.
            const enteredSince = current.filter((flow) => flow.year === year).length > left;
            return enteredSince ? [...current] : [...current, { year, amount }];
          });
        },
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Cash Flows After Launch ($)" className="mb-0" />
      </CardHeader>
      <CardContent ref={card} className="@container">
        <div className="grid gap-6 @lg:grid-cols-[minmax(0,1fr)_13rem]">
          <div className="flex flex-col gap-4">
            <Table aria-label="Cash flows after launch">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="h-9 w-20 px-1">Year</TableHead>
                  <TableHead scope="col" className="h-9 px-1">Cash flow</TableHead>
                  <TableHead scope="col" className="h-9 w-10 px-1">
                    <span className="sr-only">Remove</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={keyOf(row)}>
                    <TableHead scope="row" className="h-auto px-1 font-medium text-foreground tabular-nums">
                      {row.year === 0 ? '0 (launch)' : row.year}
                    </TableHead>
                    <TableCell className="px-1 py-1.5">
                      <AmountField
                        value={row.amount}
                        onSave={(amount) => onEditCashFlows((current) => withAmount(current, row, amount))}
                        onKeyDown={(event) => goDown(event, index)}
                        onPaste={(event) => paste(event, index)}
                        data-cell={keyOf(row)}
                        aria-label={`Cash flow in year ${row.year}`}
                        className="h-9 tabular-nums"
                      />
                    </TableCell>
                    <TableCell className="px-1 py-1.5">
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(row, index)} aria-label={`Remove year ${row.year}`}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {pasteError !== null && <FieldError>{pasteError}</FieldError>}
            <div className="flex flex-wrap gap-2">
              {next !== null && (
                <Button ref={addYear} type="button" variant="outline" size="sm" onClick={() => open(next)}>
                  <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                  Add year {next}
                </Button>
              )}
              {!rows.some(({ year }) => year === 0) && (
                <Button type="button" variant="outline" size="sm" onClick={() => open(0)}>
                  <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                  Add launch year
                </Button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <Label htmlFor="discount-rate">Discount rate (risk-free, %)</Label>
              <PercentField id="discount-rate" value={discountRate} onSave={onDiscountRate} className="mt-2 tabular-nums" />
            </div>
            <div>
              <p className="text-sm font-medium">Payoff: value at launch (PV)</p>
              <p className="mt-1 text-2xl font-bold tabular-nums" data-testid="pv-display">{cashFlows.length === 0 ? NO_VALUE : formatCurrency(pv)}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});
