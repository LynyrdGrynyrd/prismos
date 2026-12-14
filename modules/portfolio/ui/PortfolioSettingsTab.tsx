'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { calculateRdIntensity } from '@/modules/portfolio/model/rd-metrics';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PS_DISCLAIMER, psModelLabel } from '@/modules/prism/model';
import { CITATIONS, CitationLink } from '@/shared/components/CitationLink';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';

/** One form and one Save for every portfolio setting on this tab; bucket targets are on /strategy. */
export function PortfolioSettingsTab() {
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const portfolioRevenue = useStore((s) => s.portfolioRevenue);
  const gridlockThreshold = useStore((s) => s.gridlockThreshold);
  const prismProjects = useStore((s) => s.prismProjects);
  const updateDiscountRate = useStore((s) => s.updateDiscountRate);
  const updateNpviLookbackYears = useStore((s) => s.updateNpviLookbackYears);
  const setPortfolioRevenue = useStore((s) => s.setPortfolioRevenue);
  const setGridlockThreshold = useStore((s) => s.setGridlockThreshold);

  const [discountRate, setDiscountRate] = useState(
    (portfolioSettings.defaultDiscountRate * 100).toFixed(1),
  );
  const [lookbackYears, setLookbackYears] = useState(String(portfolioSettings.npviLookbackYears));
  const [revenue, setRevenue] = useState(String(portfolioRevenue));
  const [capacity, setCapacity] = useState(String(gridlockThreshold));

  const totalRdSpend = prismProjects.reduce((acc, p) => {
    const actual = p.financials.actualCostByStage;
    if (actual == null) return acc;
    return acc + Object.values(actual).reduce((sum, value) => sum + value, 0);
  }, 0);
  const rdIntensity = calculateRdIntensity(totalRdSpend, portfolioRevenue);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rate = parseFloat(discountRate) / 100;
    const years = parseInt(lookbackYears, 10);
    const revenueValue = parseFloat(revenue);
    const capacityValue = parseInt(capacity, 10);

    // The first entry out of range is the one the toast names.
    let error: string | null = null;
    if (Number.isNaN(rate) || rate < 0 || rate > 1) error = 'Discount rate must be between 0% and 100%';
    else if (Number.isNaN(years) || years < 1 || years > 20) error = 'Lookback period must be between 1 and 20 years';
    else if (Number.isNaN(revenueValue) || revenueValue < 0) error = 'Annual portfolio revenue must be a non-negative number';
    else if (Number.isNaN(capacityValue) || capacityValue < 1) error = 'Pipeline capacity must be at least 1';
    if (error) {
      toast.error(error);
      return;
    }

    // Write only what changed, so a repeat Save is a no-op.
    if (rate !== portfolioSettings.defaultDiscountRate) updateDiscountRate(rate);
    if (years !== portfolioSettings.npviLookbackYears) updateNpviLookbackYears(years);
    if (revenueValue !== portfolioRevenue) setPortfolioRevenue(revenueValue);
    if (capacityValue !== gridlockThreshold) setGridlockThreshold(capacityValue);
    toast.success('Settings saved');
  };

  return (
    <form onSubmit={save} className="space-y-6" noValidate>
      <Card>
        <CardHeader>
          <SectionHeader title="Financial Defaults" className="mb-0" />
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="discount-rate">Discount rate for new projects (%)</Label>
            <Input
              id="discount-rate"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={discountRate}
              onChange={(e) => setDiscountRate(e.target.value)}
              className="w-28"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="npvi-lookback">NPVI lookback (years)</Label>
            <Input
              id="npvi-lookback"
              type="number"
              min={1}
              max={20}
              step={1}
              value={lookbackYears}
              onChange={(e) => setLookbackYears(e.target.value)}
              className="w-28"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <SectionHeader title="Portfolio Benchmarks" className="mb-0" />
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="portfolio-revenue">Annual portfolio revenue ($)</Label>
            <Input
              id="portfolio-revenue"
              type="number"
              min={0}
              step={1000000}
              value={revenue}
              onChange={(e) => setRevenue(e.target.value)}
              className="w-44"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pipeline-capacity">Gridlock threshold (active projects)</Label>
            <Input
              id="pipeline-capacity"
              type="number"
              min={1}
              step={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-28"
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">R&amp;D intensity (specialty chemicals: 2–5%)</p>
            <p className="text-2xl font-bold tabular-nums">
              {rdIntensity !== null ? formatPercent(rdIntensity * 100) : NO_VALUE}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <SectionHeader title="Ps Conversion Model" className="mb-0" />
        </CardHeader>
        <CardContent>
          <Badge variant="secondary">{psModelLabel(portfolioSettings.psModel.type)}</Badge>
          <CitationLink citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, ...CITATIONS.ps.slice(1)]} />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit">Save</Button>
      </div>
    </form>
  );
}
