'use client';

import { memo, useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/shared/lib/zod';
import { DollarSign } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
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
import { PS_PC_PT_LABEL } from '@/modules/financials/model';

// ---------------------------------------------------------------------------
// Form schema — input fields only (no derived values)
// ---------------------------------------------------------------------------

const FinancialsFormSchema = z.object({
  devCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  commercializationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  validationCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  feasibilityCost: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  discountRate: z.coerce.number<string | number>().min(0, 'Must be >= 0').max(1, 'Must be <= 1'),
  probabilityDevelopmentSuccess: z.coerce.number<string | number>().min(0).max(1, 'Must be 0-1'),
  probabilityValidationSuccess: z.coerce.number<string | number>().min(0).max(1, 'Must be 0-1'),
  probabilityCommercialSuccess: z.coerce.number<string | number>().min(0).max(1, 'Must be 0-1'),
  probabilityFeasibilitySuccess: z.coerce.number<string | number>().min(0).max(1, 'Must be 0-1'),
  resourcesRemaining: z.coerce.number<string | number>().min(0, 'Must be >= 0'),
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),
});

// Inputs arrive as raw form values; z.coerce turns them into numbers.
type FinancialsFormInput = z.input<typeof FinancialsFormSchema>;
type FinancialsFormValues = z.output<typeof FinancialsFormSchema>;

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
    defaultValues: {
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
    },
  });

  // Sync form when financials change externally
  useEffect(() => {
    form.reset({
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
    });
  }, [financials, form]);

  const handleFieldBlur = useCallback(() => {
    const values = form.getValues();
    const result = FinancialsFormSchema.safeParse(values);
    if (result.success) {
      onUpdate(result.data);
    }
  }, [form, onUpdate]);

  // Derived values for display
  const pd = financials.probabilityDevelopmentSuccess;
  const pv = financials.probabilityValidationSuccess;
  const pc = financials.probabilityCommercialSuccess;
  const pt = pd * pv;
  const ps = pc * pt;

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
                        <Input type="number" min={0} step="any" {...field} />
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
                        <Input type="number" min={0} step="any" {...field} />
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
                        <Input type="number" min={0} step="any" {...field} />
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
                        <Input type="number" min={0} step="any" {...field} />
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
                        <Input type="number" min={0} step="any" {...field} />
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
