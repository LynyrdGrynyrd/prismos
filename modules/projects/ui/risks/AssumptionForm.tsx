'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import type { AssumptionFields, ProjectAssumption } from '@/modules/projects/model';

const AssumptionFormSchema = z.object({
  text: z.string().trim().min(1, 'Enter what must be true'),
  test: z.string().trim(),
  gate: z.string(),
  owner: z.string().trim(),
});

/** Adds an assumption, or edits `assumption` when given. `gates` are the project's gates still ahead. */
export function AssumptionForm({ assumption, gates, onSave, onCancel }: {
  assumption?: ProjectAssumption;
  gates: readonly number[];
  onSave: (fields: AssumptionFields) => Promise<void>;
  onCancel: () => void;
}) {
  // Its own gate stays a choice once that gate is behind the project.
  const choices = [...new Set([...(assumption ? [assumption.gate] : []), ...gates])].sort((a, b) => a - b);
  const form = useForm({
    resolver: zodResolver(AssumptionFormSchema),
    defaultValues: {
      text: assumption?.text ?? '',
      test: assumption?.test ?? '',
      gate: String(assumption?.gate ?? choices[0]),
      owner: assumption?.owner ?? '',
    },
  });

  const textField = (name: 'text' | 'test' | 'owner', label: string, autoFocus = false) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="min-w-48 flex-1">
          <FormLabel className="text-xs">{label}</FormLabel>
          <FormControl>
            <Input {...field} autoFocus={autoFocus} className="h-8 text-sm" />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form
        data-editing
        aria-label={assumption ? `Edit ${assumption.text}` : 'Add assumption'}
        className="flex flex-col gap-3 rounded-md border p-3"
        onSubmit={form.handleSubmit(({ text, test, gate, owner }) =>
          onSave({ text, gate: Number(gate), ...(test ? { test } : {}), ...(owner ? { owner } : {}) }),
        )}
      >
        {textField('text', 'Must be true', true)}
        {textField('test', 'Test')}
        <div className="flex flex-wrap items-start gap-3">
          <FormField
            control={form.control}
            name="gate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs">Tested by</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger ref={field.ref} className="h-8 w-28 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {choices.map((gate) => (
                      <SelectItem key={gate} value={String(gate)}>Gate {gate}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          {textField('owner', 'Owner')}
        </div>
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-8" disabled={form.formState.isSubmitting}>{assumption ? 'Save' : 'Add assumption'}</Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Form>
  );
}
