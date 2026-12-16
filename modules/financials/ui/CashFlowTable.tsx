'use client';

import { memo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { MoneyInput } from '@/shared/components/MoneyInput';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { formatCurrency } from '@/shared/lib/format-utils';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { FieldError } from '@/shared/components/FieldError';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface CashFlowTableProps {
  cashFlows: ProjectFinancials['cashFlows'];
  pv: number;
  onAddCashFlow: (cashFlow: { year: number; amount: number }) => void;
  /** Removes the cash flow at this index of `cashFlows`. */
  onRemoveCashFlow: (index: number) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Editable cash flow table with add/delete row, showing computed PV at bottom.
 *
 * Year 0 = launch year per Cooper convention.
 * PV is displayed but not editable (computed by calculatePV).
 */
export const CashFlowTable = memo(function CashFlowTable({
  cashFlows,
  pv,
  onAddCashFlow,
  onRemoveCashFlow,
}: CashFlowTableProps) {
  const [newYear, setNewYear] = useState<string>('');
  const [newAmount, setNewAmount] = useState<number | string>('');
  const [error, setError] = useState<{ field: 'year' | 'both'; message: string } | null>(null);

  // Each row keeps its place in the stored list, so Remove takes out that row and no other.
  const sorted = cashFlows.map((cashFlow, index) => ({ ...cashFlow, index })).sort((a, b) => a.year - b.year);

  const handleAdd = () => {
    if (newYear === '' || typeof newAmount !== 'number') {
      setError({ field: 'both', message: 'Enter a year and an amount.' });
      return;
    }
    const year = Number(newYear);
    // Years after launch: a calendar year (2027) would be the discount exponent and price the row near $0.
    if (!Number.isInteger(year) || year < 0 || year > 50) {
      setError({ field: 'year', message: 'Enter the year after launch as a whole number from 0 to 50.' });
      return;
    }
    if (cashFlows.some((cashFlow) => cashFlow.year === year)) {
      setError({ field: 'year', message: `Year ${year} already has a cash flow.` });
      return;
    }

    onAddCashFlow({ year, amount: newAmount });
    setNewYear('');
    setNewAmount('');
    setError(null);
  };

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Cash Flow Projections" className="mb-0" />
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-24">Year</TableHead>
              <TableHead>Amount ($)</TableHead>
              <TableHead className="w-16">
                <span className="sr-only">Remove</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground">
                  No cash flows entered. Add a row below.
                </TableCell>
              </TableRow>
            ) : (
              sorted.map((cf) => (
                <TableRow key={cf.index}>
                  <TableCell className="font-medium tabular-nums">{cf.year}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(cf.amount)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onRemoveCashFlow(cf.index)}
                      aria-label={`Remove year ${cf.year}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="font-semibold">PV</TableCell>
              <TableCell className="font-semibold tabular-nums" data-testid="pv-display">
                {formatCurrency(pv)}
              </TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>

        {/* Add row */}
        <div className="mt-4 flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="new-cf-year" className="text-xs font-medium text-muted-foreground">
              Year after launch
            </label>
            <Input
              id="new-cf-year"
              type="number"
              min={0}
              max={50}
              step={1}
              placeholder="e.g. 1"
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              aria-invalid={error !== null || undefined}
              aria-describedby={error ? 'new-cf-error' : undefined}
            />
          </div>
          <div className="flex-1">
            <label htmlFor="new-cf-amount" className="text-xs font-medium text-muted-foreground">
              Amount ($)
            </label>
            <MoneyInput
              id="new-cf-amount"
              placeholder="e.g. 500,000"
              value={newAmount}
              onChange={setNewAmount}
              aria-invalid={error?.field === 'both' || undefined}
              aria-describedby={error?.field === 'both' ? 'new-cf-error' : undefined}
            />
          </div>
          <Button onClick={handleAdd} size="sm" className="shrink-0">
            <Plus className="mr-1 h-4 w-4" />
            Add Row
          </Button>
        </div>
        {error && (
          <FieldError id="new-cf-error" className="mt-2">
            {error.message}
          </FieldError>
        )}
      </CardContent>
    </Card>
  );
});
