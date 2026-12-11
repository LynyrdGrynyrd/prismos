'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { calculateRdIntensity } from '@/modules/portfolio/model/rd-metrics';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PS_DISCLAIMER, psModelLabel } from '@/modules/prism/model';
import { CITATIONS, CitationLink } from '@/shared/components/CitationLink';
import { BucketTargetsCard } from '@/modules/strategy/ui/BucketTargetsCard';
import { NO_VALUE } from '@/shared/lib/format-utils';

/** One form and one Save for every portfolio setting on this tab. */
export function PortfolioSettingsTab() {
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const portfolioRevenue = useStore((s) => s.portfolioRevenue);
  const gridlockThreshold = useStore((s) => s.gridlockThreshold);
  const prismProjects = useStore((s) => s.prismProjects);
  const updateBucketTargets = useStore((s) => s.updateBucketTargets);
  const updateDiscountRate = useStore((s) => s.updateDiscountRate);
  const updateNpviLookbackYears = useStore((s) => s.updateNpviLookbackYears);
  const setPortfolioRevenue = useStore((s) => s.setPortfolioRevenue);
  const setGridlockThreshold = useStore((s) => s.setGridlockThreshold);

  const savedBuckets = portfolioSettings.strategicBuckets;
  // Raw text per bucket, so a field can be cleared while typing; parsed on Save.
  const [bucketInputs, setBucketInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(savedBuckets.map((b) => [b.id, String(b.targetAllocationPercent)])),
  );
  const [discountRate, setDiscountRate] = useState(
    (portfolioSettings.defaultDiscountRate * 100).toFixed(1),
  );
  const [lookbackYears, setLookbackYears] = useState(String(portfolioSettings.npviLookbackYears));
  const [revenue, setRevenue] = useState(String(portfolioRevenue));
  const [capacity, setCapacity] = useState(String(gridlockThreshold));

  const bucketValues = savedBuckets.map((b) => parseFloat(bucketInputs[b.id] ?? ''));
  const bucketTotal = bucketValues.reduce((sum, value) => sum + (Number.isNaN(value) ? 0 : value), 0);
  const bucketTotalValid =
    bucketValues.every((value) => value >= 0 && value <= 100) && Math.abs(bucketTotal - 100) < 0.01;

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

    const error = !bucketTotalValid
      ? 'Bucket targets must sum to 100%'
      : Number.isNaN(rate) || rate < 0 || rate > 1
        ? 'Discount rate must be between 0% and 100%'
        : Number.isNaN(years) || years < 1 || years > 20
          ? 'Lookback period must be between 1 and 20 years'
          : Number.isNaN(revenueValue) || revenueValue < 0
            ? 'Annual portfolio revenue must be a non-negative number'
            : Number.isNaN(capacityValue) || capacityValue < 1
              ? 'Pipeline capacity must be at least 1'
              : null;
    if (error) {
      toast.error(error);
      return;
    }

    // Write only what changed, so a repeat Save is a no-op.
    if (savedBuckets.some((b, i) => b.targetAllocationPercent !== bucketValues[i])) {
      updateBucketTargets(
        savedBuckets.map((b, i) => ({ ...b, targetAllocationPercent: bucketValues[i]! })),
      );
    }
    if (rate !== portfolioSettings.defaultDiscountRate) updateDiscountRate(rate);
    if (years !== portfolioSettings.npviLookbackYears) updateNpviLookbackYears(years);
    if (revenueValue !== portfolioRevenue) setPortfolioRevenue(revenueValue);
    if (capacityValue !== gridlockThreshold) setGridlockThreshold(capacityValue);
    toast.success('Settings saved');
  };

  return (
    <form onSubmit={save} className="space-y-6" noValidate>
      <BucketTargetsCard
        buckets={savedBuckets}
        inputs={bucketInputs}
        onInputChange={(id, value) => setBucketInputs((current) => ({ ...current, [id]: value }))}
        total={bucketTotal}
        totalValid={bucketTotalValid}
      />

      <Card>
        <CardHeader>
          <CardTitle>Financial Defaults</CardTitle>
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
          <CardTitle>Portfolio Benchmarks</CardTitle>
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
              {rdIntensity !== null ? `${(rdIntensity * 100).toFixed(1)}%` : NO_VALUE}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ps Conversion Model</CardTitle>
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
