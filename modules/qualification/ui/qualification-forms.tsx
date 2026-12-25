'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import { YEAR_ERROR, hasLikelyYear, labelize } from '@/shared/lib/format-utils';
import { LabTrialResultSchema } from '@/modules/projects/model';
import type { LabTrial } from '@/modules/projects/model';

const CustomerFormSchema = z.object({
  customer: z.string().trim().min(1, 'Enter a customer'),
});
type CustomerFormValues = z.infer<typeof CustomerFormSchema>;

const TrialFormSchema = z.object({
  date: z.iso.date('Enter a date').refine(hasLikelyYear, YEAR_ERROR),
  grade: z.string().trim().min(1, 'Enter the grade'),
  result: LabTrialResultSchema,
  note: z.string().trim(),
});
type TrialFormValues = z.infer<typeof TrialFormSchema>;

export function AddCustomerForm({ onAdd, onCancel }: { onAdd: (customer: string) => void; onCancel: () => void }) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(CustomerFormSchema),
    defaultValues: { customer: '' },
  });

  return (
    <Form {...form}>
      <form
        data-editing
        aria-label="Add customer"
        className="flex flex-wrap items-start gap-2"
        onSubmit={form.handleSubmit((values) => onAdd(values.customer))}
      >
        <FormField
          control={form.control}
          name="customer"
          render={({ field }) => (
            <FormItem className="min-w-48 flex-1">
              <FormLabel className="sr-only">Customer</FormLabel>
              <FormControl>
                <Input {...field} placeholder="Customer" autoFocus className="h-8 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" size="sm" className="h-8">Add</Button>
        <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
      </form>
    </Form>
  );
}

export function TrialForm({
  customer,
  onLog,
  onCancel,
}: {
  customer: string;
  onLog: (trial: Omit<LabTrial, 'id'>) => void;
  onCancel: () => void;
}) {
  const form = useForm<TrialFormValues>({
    resolver: zodResolver(TrialFormSchema),
    defaultValues: { date: '', grade: '', result: 'pending', note: '' },
  });

  return (
    <Form {...form}>
      <form
        data-editing
        aria-label={`Log trial for ${customer}`}
        className="flex flex-wrap items-end gap-3 rounded-md border p-3"
        onSubmit={form.handleSubmit(({ note, ...trial }) => onLog(note ? { ...trial, note } : trial))}
      >
        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Date</FormLabel>
              <FormControl>
                <Input {...field} type="date" autoFocus className="h-8 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="grade"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Grade</FormLabel>
              <FormControl>
                <Input {...field} className="h-8 w-36 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="result"
          render={({ field }) => (
            <FormItem>
              <FormLabel asChild className="text-xs">
                <span>Result</span>
              </FormLabel>
              <div role="group" aria-label="Result" className="flex gap-1">
                {LabTrialResultSchema.options.map((result) => (
                  <Button
                    key={result}
                    type="button"
                    size="sm"
                    variant={field.value === result ? 'default' : 'outline'}
                    aria-pressed={field.value === result}
                    className="h-8"
                    onClick={() => field.onChange(result)}
                  >
                    {labelize(result)}
                  </Button>
                ))}
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="note"
          render={({ field }) => (
            <FormItem className="min-w-48 flex-1">
              <FormLabel className="text-xs">Note</FormLabel>
              <FormControl>
                <Input {...field} className="h-8 text-sm" />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-8">Log trial</Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Form>
  );
}
