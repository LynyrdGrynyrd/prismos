'use client';

import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLegacyPrismFinancialSession } from './use-legacy-prism-financial-session';

export function FinancialsPanel({ scenarioId }: { scenarioId: string }) {
  const {
    financials,
    handleAddCashFlow,
    handleRemoveCashFlow,
    handleUpdate,
    handleUpdateCashFlow,
    scenario,
  } = useLegacyPrismFinancialSession(scenarioId);

  if (!scenario || !financials) {
    return null;
  }

  const cashFlows = financials.cashFlows.slice().sort((left, right) => left.year - right.year);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Financial Inputs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <InputRow
            label="Development Cost"
            value={financials.developmentCost}
            onChange={(value) => handleUpdate({ developmentCost: value })}
          />
          <InputRow
            label="Commercialization Cost"
            value={financials.commercializationCost}
            onChange={(value) => handleUpdate({ commercializationCost: value })}
          />
          <InputRow
            label="Discount Rate (%)"
            value={financials.discountRate}
            onChange={(value) => handleUpdate({ discountRate: value })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Cash Flows</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const nextYear = cashFlows.length > 0 ? Math.max(...cashFlows.map((flow) => flow.year)) + 1 : 1;
              handleAddCashFlow({ id: crypto.randomUUID(), year: nextYear, value: 0 });
            }}
          >
            <Plus className="h-4 w-4" />
            Add Year
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Year</TableHead>
                <TableHead scope="col">Value</TableHead>
                <TableHead scope="col" className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cashFlows.map((cashFlow) => (
                <TableRow key={cashFlow.id}>
                  <TableCell>
                    <Input
                      type="number"
                      value={cashFlow.year}
                      onChange={(event) => handleUpdateCashFlow(cashFlow.id, { year: Number(event.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      value={cashFlow.value}
                      onChange={(event) => handleUpdateCashFlow(cashFlow.id, { value: Number(event.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => handleRemoveCashFlow(cashFlow.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function InputRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <Input type="number" value={value} onChange={(event) => onChange(Number(event.target.value) || 0)} />
    </div>
  );
}
