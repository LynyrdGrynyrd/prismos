'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Badge } from '@/shared/ui/badge';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { TrendingUp } from 'lucide-react';

export function NpviCalculator() {
  const [totalSales, setTotalSales] = useState('50000000');
  const [newProductRevenue, setNewProductRevenue] = useState('15000000');
  const [lookbackYears, setLookbackYears] = useState(5);

  const npvi = useMemo(() => {
    const sales = parseFloat(totalSales);
    const revenue = parseFloat(newProductRevenue);
    if (isNaN(sales) || isNaN(revenue) || sales === 0) return null;
    return (revenue / sales);
  }, [totalSales, newProductRevenue]);

  const benchmarkLevel = useMemo(() => {
    if (npvi === null) return null;
    const percentage = npvi * 100;
    if (percentage > 40) return { label: 'Best-in-class', color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' };
    if (percentage >= 25) return { label: 'Top Performer', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200' };
    if (percentage >= 15) return { label: 'Average', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' };
    return { label: 'Laggard', color: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' };
  }, [npvi]);

  function handleCopy() {
    const text = [
      `Total Annual Sales: $${totalSales}`,
      `Revenue from New Products (${lookbackYears}y): $${newProductRevenue}`,
      `NPVI: ${npvi !== null ? formatPercent(npvi * 100) : 'N/A'}`,
      `Benchmark: ${benchmarkLevel?.label ?? 'N/A'}`,
    ].join('\n');
    void navigator.clipboard.writeText(text);
  }

  return (
    <div className="space-y-6">
      {/* Formula display */}
      <div className="rounded-md bg-muted px-4 py-3 text-sm font-mono text-muted-foreground">
        NPVI = Revenue from New Products / Total Annual Sales × 100
      </div>

      {/* Inputs */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="npvi-total-sales">Total Annual Sales</Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
              $
            </span>
            <Input
              id="npvi-total-sales"
              type="number"
              min="0"
              step="1000000"
              value={totalSales}
              onChange={e => setTotalSales(e.target.value)}
              className="pl-6"
              placeholder="50000000"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="npvi-new-product">Revenue from New Products ({lookbackYears}-Year Lookback)</Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
              $
            </span>
            <Input
              id="npvi-new-product"
              type="number"
              min="0"
              step="1000000"
              value={newProductRevenue}
              onChange={e => setNewProductRevenue(e.target.value)}
              className="pl-6"
              placeholder="15000000"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <Label>Lookback Period</Label>
          <div className="flex gap-2">
            {[3, 5, 10].map(years => (
              <Button
                key={years}
                variant={lookbackYears === years ? 'default' : 'outline'}
                size="sm"
                onClick={() => setLookbackYears(years)}
              >
                {years} years
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Result */}
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              New Product Vitality Index
            </p>
            <p className="mt-1 text-3xl font-bold tabular-nums text-blue-600 dark:text-blue-400">
              {npvi !== null ? formatPercent(npvi * 100) : NO_VALUE}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleCopy}>
            Copy Values
          </Button>
        </div>

        {/* Benchmark Badge */}
        {benchmarkLevel && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Performance Benchmark
            </p>
            <Badge className={`${benchmarkLevel.color} flex w-fit gap-2 px-3 py-1.5`}>
              <TrendingUp className="h-3 w-3" />
              {benchmarkLevel.label}
            </Badge>
          </div>
        )}

        {/* Benchmark Reference */}
        <div className="rounded-md bg-slate-50 px-4 py-3 text-xs dark:bg-slate-900">
          <p className="font-medium text-slate-900 dark:text-slate-100 mb-2">Industry Benchmarks (Cooper, 2024):</p>
          <ul className="space-y-1 text-slate-700 dark:text-slate-300">
            <li>• <strong>Best-in-class:</strong> &gt;40%</li>
            <li>• <strong>Top Performer:</strong> 25–40%</li>
            <li>• <strong>Average:</strong> 15–25%</li>
            <li>• <strong>Laggard:</strong> &lt;15%</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
