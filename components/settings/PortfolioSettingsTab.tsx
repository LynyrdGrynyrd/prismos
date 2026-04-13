'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/store';
import { calculateRdIntensity } from '@/lib/rd-metrics';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import type { StrategicBucket } from '@/types/prism-portfolio';
import { psModelLabel } from './settings-constants';

function PortfolioBenchmarksCard() {
  const portfolioRevenue = useStore((s) => s.portfolioRevenue);
  const gridlockThreshold = useStore((s) => s.gridlockThreshold);
  const setPortfolioRevenue = useStore((s) => s.setPortfolioRevenue);
  const setGridlockThreshold = useStore((s) => s.setGridlockThreshold);
  const prismProjects = useStore((s) => s.prismProjects);

  const [revenueInput, setRevenueInput] = useState(String(portfolioRevenue));
  const [capacityInput, setCapacityInput] = useState(String(gridlockThreshold));

  const totalRdSpend = prismProjects.reduce((acc, p) => {
    const actual = p.financials.actualCostByStage;
    if (actual == null) return acc;
    return acc + Object.values(actual).reduce((sum, value) => sum + value, 0);
  }, 0);

  const rdIntensity = calculateRdIntensity(totalRdSpend, portfolioRevenue);

  const saveRevenue = () => {
    const n = parseFloat(revenueInput);
    if (Number.isNaN(n) || n < 0) {
      toast.error('Annual portfolio revenue must be a non-negative number');
      return;
    }
    setPortfolioRevenue(n);
    toast.success('Portfolio revenue updated');
  };

  const saveCapacity = () => {
    const n = parseInt(capacityInput, 10);
    if (Number.isNaN(n) || n < 1) {
      toast.error('Pipeline capacity must be at least 1');
      return;
    }
    setGridlockThreshold(n);
    toast.success('Pipeline capacity updated');
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Portfolio Benchmarks</CardTitle>
        <CardDescription>
          Set benchmark inputs to track R&amp;D intensity and pipeline capacity.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="portfolio-revenue">Annual Portfolio Revenue ($)</Label>
          <div className="flex items-center gap-3">
            <Input
              id="portfolio-revenue"
              type="number"
              min={0}
              step={1000000}
              value={revenueInput}
              onChange={(e) => setRevenueInput(e.target.value)}
              className="w-44"
              aria-describedby="portfolio-revenue-hint"
            />
            <Button onClick={saveRevenue} size="sm">Save</Button>
          </div>
          <p id="portfolio-revenue-hint" className="text-xs text-muted-foreground">
            Used to compute R&amp;D intensity. Enter total annual revenue from the portfolio.
          </p>
        </div>

        <Separator />

        <div className="space-y-1.5">
          <Label htmlFor="pipeline-capacity">Pipeline Capacity (max projects)</Label>
          <div className="flex items-center gap-3">
            <Input
              id="pipeline-capacity"
              type="number"
              min={1}
              step={1}
              value={capacityInput}
              onChange={(e) => setCapacityInput(e.target.value)}
              className="w-24"
              aria-describedby="pipeline-capacity-hint"
            />
            <Button onClick={saveCapacity} size="sm">Save</Button>
          </div>
          <p id="pipeline-capacity-hint" className="text-xs text-muted-foreground">
            Gridlock warning triggers when active projects exceed this threshold.
          </p>
        </div>

        <Separator />

        <div className="space-y-1">
          <p className="text-sm font-medium">R&amp;D Intensity</p>
          {rdIntensity !== null ? (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">
                {(rdIntensity * 100).toFixed(1)}%
              </span>
              <span className="text-xs text-muted-foreground">
                of portfolio revenue spent on R&amp;D
              </span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Set Annual Portfolio Revenue above to compute this metric.
            </p>
          )}
          <p className="text-xs text-muted-foreground italic">
            Benchmark: Specialty chemicals 2–5%
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function PortfolioSettingsTab() {
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const updateBucketTargets = useStore((s) => s.updateBucketTargets);
  const updateDiscountRate = useStore((s) => s.updateDiscountRate);
  const updateNpviLookbackYears = useStore((s) => s.updateNpviLookbackYears);

  const [buckets, setBuckets] = useState<StrategicBucket[]>(
    portfolioSettings.strategicBuckets,
  );
  const [discountRate, setDiscountRate] = useState(
    (portfolioSettings.defaultDiscountRate * 100).toFixed(1),
  );
  const [lookbackYears, setLookbackYears] = useState(
    String(portfolioSettings.npviLookbackYears),
  );

  const bucketTotal = buckets.reduce((sum, bucket) => sum + bucket.targetAllocationPercent, 0);
  const bucketTotalValid = Math.abs(bucketTotal - 100) < 0.01;

  const handleBucketChange = (id: string, value: string) => {
    const num = parseFloat(value);
    if (Number.isNaN(num) || num < 0 || num > 100) return;
    setBuckets((current) =>
      current.map((bucket) =>
        bucket.id === id ? { ...bucket, targetAllocationPercent: num } : bucket,
      ),
    );
  };

  const saveBuckets = () => {
    if (!bucketTotalValid) {
      toast.error('Bucket targets must sum to 100%');
      return;
    }
    updateBucketTargets(buckets);
    toast.success('Strategic bucket targets updated');
  };

  const saveDiscountRate = () => {
    const rate = parseFloat(discountRate) / 100;
    if (Number.isNaN(rate) || rate < 0 || rate > 1) {
      toast.error('Discount rate must be between 0% and 100%');
      return;
    }
    updateDiscountRate(rate);
    toast.success('Default discount rate updated');
  };

  const saveLookbackYears = () => {
    const years = parseInt(lookbackYears, 10);
    if (Number.isNaN(years) || years < 1 || years > 20) {
      toast.error('Lookback period must be between 1 and 20 years');
      return;
    }
    updateNpviLookbackYears(years);
    toast.success('NPVI lookback period updated');
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Strategic Bucket Targets</CardTitle>
          <CardDescription>
            Set target allocation percentages by innovation type. Must sum to 100%.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {buckets.map((bucket) => (
            <div key={bucket.id} className="flex items-center gap-3">
              <div
                className="h-4 w-4 shrink-0 rounded-full"
                style={{ backgroundColor: bucket.color }}
                aria-hidden="true"
              />
              <Label htmlFor={`bucket-${bucket.id}`} className="min-w-[140px] text-sm">
                {bucket.name}
              </Label>
              <Input
                id={`bucket-${bucket.id}`}
                type="number"
                min={0}
                max={100}
                step={1}
                value={bucket.targetAllocationPercent}
                onChange={(e) => handleBucketChange(bucket.id, e.target.value)}
                className="w-24"
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          ))}
          <div className="flex items-center justify-between pt-2">
            <span className={`text-sm font-medium ${bucketTotalValid ? 'text-emerald-600' : 'text-red-600'}`}>
              Total: {bucketTotal.toFixed(0)}%
            </span>
            <Button onClick={saveBuckets} disabled={!bucketTotalValid} size="sm">
              Save Targets
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Default Discount Rate</CardTitle>
          <CardDescription>
            Risk-free rate for present value calculations. Applied to new projects.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Input
              id="discount-rate"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={discountRate}
              onChange={(e) => setDiscountRate(e.target.value)}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">%</span>
            <Button onClick={saveDiscountRate} size="sm">
              Save
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>NPVI Lookback Period</CardTitle>
          <CardDescription>
            Number of years to include when calculating New Product Vitality Index.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Input
              id="npvi-lookback"
              type="number"
              min={1}
              max={20}
              step={1}
              value={lookbackYears}
              onChange={(e) => setLookbackYears(e.target.value)}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">years</span>
            <Button onClick={saveLookbackYears} size="sm">
              Save
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ps Conversion Model</CardTitle>
          <CardDescription>
            Currently using the lookup table model interpolated from 16 published calibration
            points (Cooper, 2025). Full model configuration arrives in Phase 2.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant="secondary">
            {psModelLabel(portfolioSettings.psModel.type)}
          </Badge>
        </CardContent>
      </Card>

      <PortfolioBenchmarksCard />
    </div>
  );
}
