'use client';

import { memo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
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

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface CashFlowTableProps {
  cashFlows: ProjectFinancials['cashFlows'];
  pv: number;
  onAddCashFlow: (cashFlow: { year: number; amount: number }) => void;
  onRemoveCashFlow: (year: number) => void;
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
  const [newAmount, setNewAmount] = useState<string>('');

  const sorted = [...cashFlows].sort((a, b) => a.year - b.year);

  const handleAdd = () => {
    const year = parseInt(newYear, 10);
    const amount = parseFloat(newAmount);
    if (Number.isNaN(year) || Number.isNaN(amount)) return;

    onAddCashFlow({ year, amount });
    setNewYear('');
    setNewAmount('');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash Flow Projections</CardTitle>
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
                <TableRow key={cf.year}>
                  <TableCell className="font-medium tabular-nums">{cf.year}</TableCell>
                  <TableCell className="tabular-nums">{formatCurrency(cf.amount)}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onRemoveCashFlow(cf.year)}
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
              Year
            </label>
            <Input
              id="new-cf-year"
              type="number"
              placeholder="e.g. 1"
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
            />
          </div>
          <div className="flex-1">
            <label htmlFor="new-cf-amount" className="text-xs font-medium text-muted-foreground">
              Amount ($)
            </label>
            <Input
              id="new-cf-amount"
              type="number"
              placeholder="e.g. 500000"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
            />
          </div>
          <Button onClick={handleAdd} size="sm" className="shrink-0">
            <Plus className="mr-1 h-4 w-4" />
            Add Row
          </Button>
        </div>
      </CardContent>
    </Card>
  );
});
