'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/shared/lib/zod';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { MoneyInput } from '@/shared/components/MoneyInput';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { PS_PC_PT_LABEL, derivedSuccess } from '@/modules/financials/model';
import { formatPercent } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { EstimatePcDialog, EstimatePtDialog } from './ProbabilityEstimators';

// ---------------------------------------------------------------------------
// Form schema — input fields only (no derived values)
// ---------------------------------------------------------------------------

const PERCENT = 'Enter a percent from 0 to 100';
// A blank field is no answer, not 0%: coercion would read '' as 0 and save it.
const percent = z
  .union([z.number(), z.string().trim().min(1, PERCENT)])
  .pipe(z.coerce.number<string | number>({ error: PERCENT }).min(0, PERCENT).max(100, PERCENT));

const FinancialsFormSchema = z.object({
  devCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  commercializationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  validationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  feasibilityCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  discountRate: percent,
  probabilityDevelopmentSuccess: percent,
  probabilityValidationSuccess: percent,
  probabilityCommercialSuccess: percent,
  probabilityFeasibilitySuccess: percent,
  resourcesRemaining: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),
});

/** Fields typed as a percent (70) and stored as a fraction (0.7). */
const PERCENT_FIELDS: ReadonlySet<string> = new Set([
  'discountRate',
  'probabilityDevelopmentSuccess',
  'probabilityValidationSuccess',
  'probabilityCommercialSuccess',
  'probabilityFeasibilitySuccess',
]);

/** The ECV probabilities: a save that changes one records when they were entered (handoff block 5). */
const PROBABILITY_FIELDS = [
  'probabilityDevelopmentSuccess',
  'probabilityValidationSuccess',
  'probabilityCommercialSuccess',
  'probabilityFeasibilitySuccess',
] as const;

/** A stored fraction as the percent the form shows, without float noise (0.07 shows 7, not 7.000000000000001). */
const toPercent = (fraction: number) => Math.round(fraction * 10000) / 100;

// Inputs arrive as raw form values; z.coerce turns them into numbers.
type FinancialsFormInput = z.input<typeof FinancialsFormSchema>;
type FinancialsFormValues = z.output<typeof FinancialsFormSchema>;

/** The form's fields, read from the stored financials. */
function formValues(financials: ProjectFinancials): FinancialsFormInput {
  return {
    devCost: financials.devCost,
    commercializationCost: financials.commercializationCost,
    validationCost: financials.validationCost,
    feasibilityCost: financials.feasibilityCost,
    discountRate: toPercent(financials.discountRate),
    probabilityDevelopmentSuccess: toPercent(financials.probabilityDevelopmentSuccess),
    probabilityValidationSuccess: toPercent(financials.probabilityValidationSuccess),
    probabilityCommercialSuccess: toPercent(financials.probabilityCommercialSuccess),
    probabilityFeasibilitySuccess: toPercent(financials.probabilityFeasibilitySuccess),
    resourcesRemaining: financials.resourcesRemaining,
    resourcesRemainingUnit: financials.resourcesRemainingUnit,
  };
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface FinancialsFormProps {
  financials: ProjectFinancials;
  onUpdate: (patch: Partial<ProjectFinancials>) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Financial input form for cost inputs, probabilities, and resources.
 *
 * CRITICAL: Pc (commercial) is a SEPARATE input from Ps (overall, derived).
 * Ps = Pc x Pt is displayed read-only. Never confuse them.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export const FinancialsForm = memo(function FinancialsForm({
  financials,
  onUpdate,
}: FinancialsFormProps) {
  const form = useForm<FinancialsFormInput, unknown, FinancialsFormValues>({
    resolver: zodResolver(FinancialsFormSchema),
    defaultValues: formValues(financials),
  });

  // Take in new financials (a save coming back, an undo, an import), but keep any field the user is
  // still typing, and an invalid field's text and message: a save of one field can return while the
  // next is being typed.
  useEffect(() => {
    form.reset(formValues(financials), { keepDirtyValues: true, keepErrors: true });
  }, [financials, form]);

  const handleFieldBlur = useCallback(() => {
    const values = form.getValues();
    const result = FinancialsFormSchema.safeParse(values);
    const invalid = new Set(result.success ? [] : result.error.issues.map((issue) => issue.path[0]));
    // Save the valid fields: one bad field must not hold back the rest.
    const patch = FinancialsFormSchema.exactPartial().parse(
      Object.fromEntries(Object.entries(values).filter(([name]) => !invalid.has(name))),
    );
    for (const name of FinancialsFormSchema.keyof().options) {
      const value = patch[name];
      // Saved fields hold numbers again and are no longer edits: a plain number input's "0.5" would
      // otherwise stay one, and the reset above would never give it a later stored value.
      if (value !== undefined) form.resetField(name, { defaultValue: value });
    }
    // An invalid field keeps what was typed and shows why.
    if (!result.success) void form.trigger(FinancialsFormSchema.keyof().options.filter((name) => invalid.has(name)));
    const saved: Partial<ProjectFinancials> = Object.fromEntries(
      Object.entries(patch).map(([name, value]) => [name, PERCENT_FIELDS.has(name) && typeof value === 'number' ? value / 100 : value]),
    );
    // Every blur saves all the valid fields, so compare what the field shows: only a changed
    // probability is an entry, not a stored value finer than the field's two decimals.
    const entered = PROBABILITY_FIELDS.some((name) => {
      const value = patch[name];
      return value !== undefined && value !== toPercent(financials[name]);
    });
    onUpdate(entered ? { ...saved, probabilitiesSetAt: new Date().toISOString() } : saved);
  }, [financials, form, onUpdate]);

  // Cooper's Tables 1 and 2 (2023): each dialog starts afresh, from the project's current Pv.
  const [estimating, setEstimating] = useState<'pc' | 'pt' | null>(null);

  const { pt, ps } = derivedSuccess(
    financials.probabilityCommercialSuccess,
    financials.probabilityDevelopmentSuccess,
    financials.probabilityValidationSuccess,
  );

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Financial Inputs" className="mb-0" />
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form className="space-y-6" onBlur={handleFieldBlur}>
            {/* Cost inputs */}
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Cost Breakdown
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="devCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Development Cost (D, $)</FormLabel>
                      <FormControl>
                        <MoneyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="commercializationCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Commercialization Cost (C, $)</FormLabel>
                      <FormControl>
                        <MoneyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="validationCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Validation Cost (V, $)</FormLabel>
                      <FormControl>
                        <MoneyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="feasibilityCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Feasibility Cost (F, $)</FormLabel>
                      <FormControl>
                        <MoneyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Discount rate */}
            <FormField
              control={form.control}
              name="discountRate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Discount Rate (%)</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} max={100} step="any" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Probability inputs */}
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  Probability Inputs
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setEstimating('pc')}>
                    Estimate Pc
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEstimating('pt')}>
                    Estimate Pt
                  </Button>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="probabilityDevelopmentSuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pd (development success, %)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={100} step="any" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="probabilityValidationSuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pv (validation success, %)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={100} step="any" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="probabilityCommercialSuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pc (commercial success, not Ps, %)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={100} step="any" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="probabilityFeasibilitySuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pf (feasibility success, %)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={100} step="any" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Derived probabilities — read-only display */}
              <div className="mt-4 rounded-lg border bg-muted/50 p-4">
                <p className="mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Derived (read-only)
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      Pt = Pd x Pv (technical success)
                    </Label>
                    <p className="mt-1 text-sm font-medium tabular-nums" data-testid="pt-display">
                      {formatPercent(pt * 100)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      {PS_PC_PT_LABEL}
                    </Label>
                    <p className="mt-1 text-sm font-medium tabular-nums" data-testid="ps-derived-display">
                      {formatPercent(ps * 100)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Resources remaining */}
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Resources Remaining
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="resourcesRemaining"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount (investment yet to be made)</FormLabel>
                      <FormControl>
                        <MoneyInput {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="resourcesRemainingUnit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Unit</FormLabel>
                      <Select
                        onValueChange={(value) => {
                          field.onChange(value);
                          handleFieldBlur();
                        }}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select unit" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="dollars">Dollars ($)</SelectItem>
                          <SelectItem value="person-days">Person-Days</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </form>
        </Form>
        {/* Outside the form, so a blur inside a dialog does not save the form's fields. */}
        {estimating === 'pc' && (
          <EstimatePcDialog
            open
            onOpenChange={(open) => setEstimating(open ? 'pc' : null)}
            onUse={(pc) => onUpdate({ probabilityCommercialSuccess: pc, probabilitiesSetAt: new Date().toISOString() })}
          />
        )}
        {estimating === 'pt' && (
          <EstimatePtDialog
            open
            onOpenChange={(open) => setEstimating(open ? 'pt' : null)}
            pv={financials.probabilityValidationSuccess}
            onUse={({ pd, pv }) =>
              onUpdate({ probabilityDevelopmentSuccess: pd, probabilityValidationSuccess: pv, probabilitiesSetAt: new Date().toISOString() })
            }
          />
        )}
      </CardContent>
    </Card>
  );
});
