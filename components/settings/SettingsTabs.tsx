'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  Database,
  Trash2,
  Moon,
  Sun,
  Info,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';
import { useStore } from '@/store';
import { exportToJson, importFromJson, exportProjectsToCsv } from '@/lib/import-export';
import { calculateRdIntensity } from '@/lib/rd-metrics';
import { importProjectsFromCsv } from '@/lib/csv-import';
import { DEMO_PROJECTS, DEMO_IDEAS, DEMO_PORTFOLIO } from '@/data/demo-portfolio';
import { saveProjectsToStorage } from '@/store/prism-storage';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import type { StrategicBucket } from '@/types/prism-portfolio';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const APP_VERSION = '0.1.0';

const tabLabels = [
  ['portfolio', 'Portfolio'],
  ['data', 'Data Management'],
  ['display', 'Display'],
  ['about', 'About'],
] as const;

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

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
    return acc + Object.values(actual).reduce((s, v) => s + v, 0);
  }, 0);

  const rdIntensity = calculateRdIntensity(totalRdSpend, portfolioRevenue);

  const saveRevenue = () => {
    const n = parseFloat(revenueInput);
    if (isNaN(n) || n < 0) {
      toast.error('Annual portfolio revenue must be a non-negative number');
      return;
    }
    setPortfolioRevenue(n);
    toast.success('Portfolio revenue updated');
  };

  const saveCapacity = () => {
    const n = parseInt(capacityInput, 10);
    if (isNaN(n) || n < 1) {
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
        {/* Annual Portfolio Revenue */}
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

        {/* Pipeline Capacity */}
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

        {/* R&D Intensity (computed) */}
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

function psModelLabel(type: string): string {
  if (type === 'lookup') return 'Lookup Table (16 points)';
  if (type === 'linear') return 'Linear';
  return 'Logistic';
}

function PortfolioSettingsTab() {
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

  const bucketTotal = buckets.reduce((sum, b) => sum + b.targetAllocationPercent, 0);
  const bucketTotalValid = Math.abs(bucketTotal - 100) < 0.01;

  const handleBucketChange = (id: string, value: string) => {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 100) return;
    const updated = buckets.map((b) =>
      b.id === id ? { ...b, targetAllocationPercent: num } : b,
    );
    setBuckets(updated);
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
    if (isNaN(rate) || rate < 0 || rate > 1) {
      toast.error('Discount rate must be between 0% and 100%');
      return;
    }
    updateDiscountRate(rate);
    toast.success('Default discount rate updated');
  };

  const saveLookbackYears = () => {
    const years = parseInt(lookbackYears, 10);
    if (isNaN(years) || years < 1 || years > 20) {
      toast.error('Lookback period must be between 1 and 20 years');
      return;
    }
    updateNpviLookbackYears(years);
    toast.success('NPVI lookback period updated');
  };

  return (
    <div className="space-y-6">
      {/* Strategic Bucket Targets */}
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

      {/* Default Discount Rate */}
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

      {/* NPVI Lookback Period */}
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

      {/* Ps Model — read-only for Phase 1 */}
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

      {/* Portfolio Benchmarks */}
      <PortfolioBenchmarksCard />
    </div>
  );
}

function DataManagementTab() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismIdeas = useStore((s) => s.prismIdeas);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const loadPrismData = useStore((s) => s.loadPrismData);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvFileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJson = useCallback(() => {
    const json = exportToJson(prismProjects, prismIdeas, prismPortfolio);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prismos-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Portfolio exported as JSON');
  }, [prismProjects, prismIdeas, prismPortfolio]);

  const handleExportCsv = useCallback(() => {
    const csv = exportProjectsToCsv(prismProjects);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prismos-projects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Projects exported as CSV');
  }, [prismProjects]);

  const handleImportJson = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text !== 'string') {
          toast.error('Failed to read file');
          return;
        }

        const result = importFromJson(text);
        if (!result) {
          toast.error('Invalid PrismOS export file. Check the format and try again.');
          return;
        }

        // Write imported data to localStorage and reload
        saveProjectsToStorage(result.projects);
        if (typeof window !== 'undefined') {
          window.localStorage.setItem('prismos-prism-ideas', JSON.stringify(result.ideas));
          if (result.portfolio) {
            window.localStorage.setItem(
              'prismos-prism-portfolio',
              JSON.stringify(result.portfolio),
            );
          }
        }
        loadPrismData();
        toast.success(`Imported ${result.projects.length} projects and ${result.ideas.length} ideas`);
      };
      reader.readAsText(file);

      // Reset file input so the same file can be re-imported
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [loadPrismData],
  );

  const handleImportCsv = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text !== 'string') {
          toast.error('Failed to read file');
          return;
        }

        const portfolioId = prismPortfolio?.id ?? 'imported-portfolio';
        const projects = importProjectsFromCsv(text, portfolioId);
        if (projects.length === 0) {
          toast.error('No valid projects found in CSV. Check that the "name" column is filled.');
          return;
        }

        saveProjectsToStorage(projects);
        loadPrismData();
        toast.success(`Imported ${projects.length} project${projects.length === 1 ? '' : 's'} from CSV`);
      };
      reader.readAsText(file);

      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    },
    [loadPrismData, prismPortfolio],
  );

  const handleLoadDemo = useCallback(() => {
    saveProjectsToStorage(DEMO_PROJECTS);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('prismos-prism-ideas', JSON.stringify(DEMO_IDEAS));
      window.localStorage.setItem(
        'prismos-prism-portfolio',
        JSON.stringify(DEMO_PORTFOLIO),
      );
    }
    loadPrismData();
    toast.success('Demo data loaded — Cooper case studies restored');
  }, [loadPrismData]);

  const handleClearAll = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('prismos-prism-projects');
      window.localStorage.removeItem('prismos-prism-ideas');
      window.localStorage.removeItem('prismos-prism-portfolio');
    }
    loadPrismData();
    toast.success('All portfolio data cleared');
  }, [loadPrismData]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>Download your portfolio data for backup or analysis.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={handleExportJson} data-testid="export-json-btn">
            <Download className="mr-2 h-4 w-4" />
            Export JSON
          </Button>
          <Button variant="outline" onClick={handleExportCsv} data-testid="export-csv-btn">
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import</CardTitle>
          <CardDescription>
            Load projects from a CSV file or a PrismOS JSON export. This merges or replaces current data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImportJson}
            className="hidden"
            data-testid="import-file-input"
          />
          <input
            ref={csvFileInputRef}
            type="file"
            accept=".csv"
            onChange={handleImportCsv}
            className="hidden"
            data-testid="import-csv-file-input"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => csvFileInputRef.current?.click()}
              data-testid="import-csv-btn"
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              data-testid="import-json-btn"
            >
              <Upload className="mr-2 h-4 w-4" />
              Import JSON
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href="/prismos-import-template.csv" download="prismos-import-template.csv">
                <Download className="mr-2 h-4 w-4" />
                Download Template
              </a>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Fill in the CSV template in Excel or Google Sheets, then import. Use JSON for full PrismOS exports.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Demo Data</CardTitle>
          <CardDescription>
            Reload the built-in Cooper case study portfolio.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" onClick={handleLoadDemo} data-testid="load-demo-btn">
            <Database className="mr-2 h-4 w-4" />
            Load Demo Data
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Danger Zone</CardTitle>
          <CardDescription>
            Permanently delete all portfolio data from this browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" data-testid="clear-all-btn">
                <Trash2 className="mr-2 h-4 w-4" />
                Clear All Data
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all projects, ideas, and portfolio data from
                  this browser. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleClearAll}>
                  Yes, clear everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}

function DisplayTab() {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Theme</CardTitle>
        <CardDescription>Toggle between light and dark mode.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4">
          <Button
            variant={isDark ? 'outline' : 'default'}
            size="sm"
            onClick={() => setTheme('light')}
          >
            <Sun className="mr-2 h-4 w-4" />
            Light
          </Button>
          <Button
            variant={isDark ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTheme('dark')}
          >
            <Moon className="mr-2 h-4 w-4" />
            Dark
          </Button>
        </div>
        <div
          className="rounded-lg border p-4 text-sm"
          aria-label="Theme preview"
        >
          <p className="font-medium">Preview</p>
          <p className="mt-1 text-muted-foreground">
            This card reflects the current theme. Toggle above to see the change.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function AboutTab() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>About PrismOS</CardTitle>
        <CardDescription>
          Open-source innovation portfolio management.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Version</span>
            <Badge variant="secondary">{APP_VERSION}</Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">License</span>
            <span>MIT</span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Framework Author</span>
            <span>Robert G. Cooper</span>
          </div>
          <Separator />
          <div className="space-y-1">
            <p className="text-muted-foreground">Attribution</p>
            <p className="text-xs leading-relaxed">
              PrismOS implements frameworks from Bob Cooper&apos;s published research on
              product innovation management. PRISM, ECV, Strategic Buckets, and related
              models are based on Cooper (2019-2025). &quot;Stage-Gate&quot; is a registered
              trademark of Stage-Gate International.
            </p>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Source Code</span>
            <a
              href="https://github.com/LynyrdGrynyrd/prismos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 underline hover:no-underline dark:text-slate-300"
            >
              GitHub
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-800 dark:bg-amber-950">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <p className="text-amber-800 dark:text-amber-200">
            Ps approximation based on published validation data (Cooper, 2025).
            The exact algorithm was not disclosed.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function SettingsTabs() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure portfolio parameters, manage data, and customize the display.
        </p>
      </div>

      <Tabs defaultValue="portfolio" className="space-y-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-2 bg-transparent p-0">
          {tabLabels.map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="border bg-background">
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="portfolio">
          <PortfolioSettingsTab />
        </TabsContent>

        <TabsContent value="data">
          <DataManagementTab />
        </TabsContent>

        <TabsContent value="display">
          <DisplayTab />
        </TabsContent>

        <TabsContent value="about">
          <AboutTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
