'use client';

import { memo, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/shared/lib/zod';
import { DollarSign } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { PS_PC_PT_LABEL, derivedSuccess } from '@/modules/financials/model';

// ---------------------------------------------------------------------------
// Form schema — input fields only (no derived values)
// ---------------------------------------------------------------------------

const PROBABILITY = 'Enter 0 to 1, e.g. 0.7';

const FinancialsFormSchema = z.object({
  devCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  commercializationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  validationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  feasibilityCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  discountRate: z.coerce.number<string | number>().min(0, 'Must be >= 0').max(1, 'Must be <= 1'),
  probabilityDevelopmentSuccess: z.coerce.number<string | number>().min(0, PROBABILITY).max(1, PROBABILITY),
  probabilityValidationSuccess: z.coerce.number<string | number>().min(0, PROBABILITY).max(1, PROBABILITY),
  probabilityCommercialSuccess: z.coerce.number<string | number>().min(0, PROBABILITY).max(1, PROBABILITY),
  probabilityFeasibilitySuccess: z.coerce.number<string | number>().min(0, PROBABILITY).max(1, PROBABILITY),
  resourcesRemaining: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),
});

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
    discountRate: financials.discountRate,
    probabilityDevelopmentSuccess: financials.probabilityDevelopmentSuccess,
    probabilityValidationSuccess: financials.probabilityValidationSuccess,
    probabilityCommercialSuccess: financials.probabilityCommercialSuccess,
    probabilityFeasibilitySuccess: financials.probabilityFeasibilitySuccess,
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
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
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
    onUpdate(patch);
  }, [form, onUpdate]);

  const { pt, ps } = derivedSuccess(
    financials.probabilityCommercialSuccess,
    financials.probabilityDevelopmentSuccess,
    financials.probabilityValidationSuccess,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="h-5 w-5" aria-hidden="true" />
          Financial Inputs
        </CardTitle>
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
                      <FormLabel>Development Cost (D)</FormLabel>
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
                      <FormLabel>Commercialization Cost (C)</FormLabel>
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
                      <FormLabel>Validation Cost (V)</FormLabel>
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
                      <FormLabel>Feasibility Cost (F)</FormLabel>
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
                  <FormLabel>Discount Rate</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} max={1} step={0.01} {...field} />
                  </FormControl>
                  <FormDescription>
                    Risk-free rate (e.g., 0.05 = 5%). Cooper specifies probabilities carry the project risk.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Probability inputs */}
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Probability Inputs
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="probabilityDevelopmentSuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pd (development success)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={1} step={0.01} {...field} />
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
                      <FormLabel>Pv (validation success)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={1} step={0.01} {...field} />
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
                      <FormLabel>
                        Pc (commercial success)
                      </FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={1} step={0.01} {...field} />
                      </FormControl>
                      <FormDescription>
                        Probability of commercial success <strong>given</strong> technical success. This is NOT Ps.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="probabilityFeasibilitySuccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Pf (feasibility success)</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} max={1} step={0.01} {...field} />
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
                      {pt.toFixed(4)}
                    </p>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      {PS_PC_PT_LABEL}
                    </Label>
                    <p className="mt-1 text-sm font-medium tabular-nums" data-testid="ps-derived-display">
                      {ps.toFixed(4)}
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
                      <FormDescription>
                        Go-forward costs only — sunk costs excluded.
                      </FormDescription>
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
      </CardContent>
    </Card>
  );
});
