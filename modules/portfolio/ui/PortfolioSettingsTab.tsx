'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { spentShareOfRevenue } from '@/modules/portfolio/model/rd-metrics';
import {
  DEFAULT_PORTFOLIO_NAME,
  INDUSTRY_PRESET_LABELS,
  IndustryPresetSchema,
  PORTFOLIO_NAME_MAX,
  effectiveIndustryPreset,
  portfolioAnalytics,
  type IndustryPreset,
} from '@/modules/portfolio/model/prism-portfolio';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { PS_DISCLAIMER, psModelLabel } from '@/modules/prism/model';
import { CITATIONS, CitationLink } from '@/shared/components/CitationLink';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { FieldError } from '@/shared/components/FieldError';

type Field = 'portfolio-name' | 'industry-preset' | 'discount-rate' | 'npvi-lookback' | 'portfolio-revenue' | 'pipeline-capacity';
const FIELDS: readonly Field[] = ['portfolio-name', 'industry-preset', 'discount-rate', 'npvi-lookback', 'portfolio-revenue', 'pipeline-capacity'];

/** An empty field is no number, not 0. */
const toNumber = (text: string) => (text.trim() === '' ? NaN : Number(text));

/** One form and one Save for every portfolio setting on this tab; bucket targets are on /strategy. */
export function PortfolioSettingsTab() {
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const portfolioSettings = useStore((s) => s.portfolioSettings);
  const { portfolioRevenue, gridlockThreshold } = portfolioAnalytics(portfolioSettings);
  const storedName = prismPortfolio?.name ?? DEFAULT_PORTFOLIO_NAME;
  const storedPreset = effectiveIndustryPreset(portfolioSettings);
  const prismProjects = useStore((s) => s.prismProjects);
  const updatePortfolioName = useStore((s) => s.updatePortfolioName);
  const updateIndustryPreset = useStore((s) => s.updateIndustryPreset);
  const updateDiscountRate = useStore((s) => s.updateDiscountRate);
  const updateNpviLookbackYears = useStore((s) => s.updateNpviLookbackYears);
  const setPortfolioRevenue = useStore((s) => s.setPortfolioRevenue);
  const setGridlockThreshold = useStore((s) => s.setGridlockThreshold);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:portfolio-config'));

  // What was typed since the last save; a field left alone shows the stored value, also when
  // another tab changes it, and a save does not write it.
  const [typed, setTyped] = useState<Partial<Record<Field, string>>>({});
  const type = (field: Field) => (text: string) => setTyped((current) => ({ ...current, [field]: text }));
  const portfolioName = typed['portfolio-name'] ?? storedName;
  const industryPreset = (typed['industry-preset'] as IndustryPreset | undefined) ?? storedPreset;
  const discountRate = typed['discount-rate'] ?? (portfolioSettings.defaultDiscountRate * 100).toFixed(1);
  const lookbackYears = typed['npvi-lookback'] ?? String(portfolioSettings.npviLookbackYears);
  const revenue = typed['portfolio-revenue'] ?? String(portfolioRevenue);
  const capacity = typed['pipeline-capacity'] ?? String(gridlockThreshold);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  /** The props that tie a field to its error. */
  const invalid = (field: Field) => ({
    'aria-invalid': errors[field] !== undefined,
    'aria-describedby': errors[field] === undefined ? undefined : `${field}-error`,
  });

  const spentShare = spentShareOfRevenue(prismProjects, portfolioRevenue);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = portfolioName.trim();
    const rate = toNumber(discountRate) / 100;
    const years = toNumber(lookbackYears);
    const revenueValue = toNumber(revenue);
    const capacityValue = toNumber(capacity);

    // Each field says what it needs, under itself; counts are whole, never cut to one.
    const found: Partial<Record<Field, string>> = {};
    if (!trimmedName) found['portfolio-name'] = 'Enter a portfolio name.';
    if (Number.isNaN(rate) || rate < 0 || rate > 1) found['discount-rate'] = 'Enter a rate from 0 to 100.';
    if (!Number.isInteger(years) || years < 1 || years > 20) found['npvi-lookback'] = 'Enter whole years from 1 to 20.';
    if (Number.isNaN(revenueValue) || revenueValue < 0) found['portfolio-revenue'] = 'Enter an amount of $0 or more.';
    if (!Number.isInteger(capacityValue) || capacityValue < 1) {
      found['pipeline-capacity'] = 'Enter a whole number of projects, 1 or more.';
    }
    setErrors(found);
    const firstBad = FIELDS.find((field) => found[field] !== undefined);
    if (firstBad) {
      document.getElementById(firstBad)?.focus();
      return;
    }

    // Write only what changed, so a repeat Save is a no-op.
    const records: Promise<boolean>[] = [];
    if (typed['portfolio-name'] !== undefined && trimmedName !== storedName) records.push(updatePortfolioName(trimmedName));
    if (typed['industry-preset'] !== undefined && industryPreset !== storedPreset) records.push(updateIndustryPreset(industryPreset));
    if (typed['discount-rate'] !== undefined && rate !== portfolioSettings.defaultDiscountRate) records.push(updateDiscountRate(rate));
    if (years !== portfolioSettings.npviLookbackYears) records.push(updateNpviLookbackYears(years));
    if (revenueValue !== portfolioRevenue) records.push(setPortfolioRevenue(revenueValue));
    if (capacityValue !== gridlockThreshold) records.push(setGridlockThreshold(capacityValue));
    // "Saved" only once every write is stored; a refused portfolio write has reported itself.
    void Promise.all(records).then((saved) => {
      if (!saved.every(Boolean)) return;
      setTyped({});
      toast.success('Settings saved');
    });
  };

  return (
    <form onSubmit={save} data-editing={Object.keys(typed).length > 0} className="space-y-6" noValidate>
      {/* Read-only to a role without edit:portfolio-config; the Ps sources stay open. */}
      <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader>
            <SectionHeader title="Portfolio" className="mb-0" />
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="portfolio-name">Portfolio name</Label>
              <Input
                id="portfolio-name"
                type="text"
                maxLength={PORTFOLIO_NAME_MAX}
                value={portfolioName}
                onChange={(e) => type('portfolio-name')(e.target.value)}
                {...invalid('portfolio-name')}
              />
              {errors['portfolio-name'] && <FieldError id="portfolio-name-error">{errors['portfolio-name']}</FieldError>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="industry-preset">Industry preset</Label>
              <Select
                value={industryPreset}
                disabled={!canEdit}
                onValueChange={(value) => {
                  const parsed = IndustryPresetSchema.safeParse(value);
                  if (parsed.success) type('industry-preset')(parsed.data);
                }}
              >
                <SelectTrigger id="industry-preset" className="w-full sm:w-72">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IndustryPresetSchema.options.map((preset) => (
                    <SelectItem key={preset} value={preset}>
                      {INDUSTRY_PRESET_LABELS[preset]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeader title="Financial Defaults" className="mb-0" />
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="discount-rate">Risk-free discount rate for new projects (%)</Label>
              <Input
                id="discount-rate"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={discountRate}
                onChange={(e) => type('discount-rate')(e.target.value)}
                className="w-28"
                {...invalid('discount-rate')}
              />
              {errors['discount-rate'] && <FieldError id="discount-rate-error">{errors['discount-rate']}</FieldError>}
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
                onChange={(e) => type('npvi-lookback')(e.target.value)}
                className="w-28"
                {...invalid('npvi-lookback')}
              />
              {errors['npvi-lookback'] && <FieldError id="npvi-lookback-error">{errors['npvi-lookback']}</FieldError>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <SectionHeader title="Portfolio Size" className="mb-0" />
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="portfolio-revenue">Annual portfolio revenue ($)</Label>
              <MoneyInput
                id="portfolio-revenue"
                value={revenue}
                onChange={(value) => type('portfolio-revenue')(String(value))}
                className="w-44"
                {...invalid('portfolio-revenue')}
              />
              {errors['portfolio-revenue'] && <FieldError id="portfolio-revenue-error">{errors['portfolio-revenue']}</FieldError>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pipeline-capacity">Gridlock threshold (open projects)</Label>
              <Input
                id="pipeline-capacity"
                type="number"
                min={1}
                step={1}
                value={capacity}
                onChange={(e) => type('pipeline-capacity')(e.target.value)}
                className="w-28"
                {...invalid('pipeline-capacity')}
              />
              {errors['pipeline-capacity'] && <FieldError id="pipeline-capacity-error">{errors['pipeline-capacity']}</FieldError>}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Spent to date, all projects</p>
              <p className="text-sm">
                {spentShare === null ? (
                  NO_VALUE
                ) : (
                  <>
                    <span className="text-2xl font-bold tabular-nums">{formatPercent(spentShare * 100, 0)}</span> of a year&rsquo;s revenue
                  </>
                )}
              </p>
            </div>
          </CardContent>
        </Card>
      </fieldset>

      <Card>
        <CardHeader>
          <SectionHeader title="Ps Conversion Model" className="mb-0" />
        </CardHeader>
        <CardContent>
          <Badge variant="secondary">{psModelLabel(portfolioSettings.psModel.type)}</Badge>
          <CitationLink citations={[{ ...CITATIONS.ps[0], note: PS_DISCLAIMER }, ...CITATIONS.ps.slice(1)]} />
        </CardContent>
      </Card>

      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit">Save</Button>
        </div>
      )}
    </form>
  );
}
