'use client';

import { useForm, type RefCallBack } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from '@/shared/lib/zod';
import { Button } from '@/shared/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, useFormField } from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { YEAR_ERROR, hasLikelyYear, labelize } from '@/shared/lib/format-utils';
import { RiskCategorySchema, RiskLevelSchema, type ProjectRisk, type RiskFields } from '@/modules/projects/model';

const RiskFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter the risk'),
  category: z.string().pipe(z.enum(RiskCategorySchema.options, 'Pick a category')),
  likelihood: z.string().pipe(z.enum(RiskLevelSchema.options, 'Pick a likelihood')),
  impact: z.string().pipe(z.enum(RiskLevelSchema.options, 'Pick an impact')),
  owner: z.string().trim(),
  mitigation: z.string().trim(),
  reviewDate: z.union([z.literal(''), z.iso.date('Enter a date').refine(hasLikelyYear, YEAR_ERROR)]),
});

/**
 * Low, Medium and High as pressed buttons. A missed pick is named on the group, and a submit that
 * misses it focuses the first button.
 */
function LevelChoice({ label, value, onChange, firstRef }: { label: string; value: string; onChange: (level: string) => void; firstRef: RefCallBack }) {
  const { error, formMessageId } = useFormField();
  return (
    <div role="group" aria-label={label} aria-describedby={error ? formMessageId : undefined} className="flex gap-1">
      {RiskLevelSchema.options.map((level, index) => (
        <Button
          key={level}
          ref={index === 0 ? firstRef : undefined}
          type="button"
          size="sm"
          variant={value === level ? 'default' : 'outline'}
          aria-pressed={value === level}
          className="h-8"
          onClick={() => onChange(level)}
        >
          {labelize(level)}
        </Button>
      ))}
    </div>
  );
}

/** Adds a risk, or edits `risk` when given. Likelihood and impact start unpicked: each is a judgment. */
export function RiskForm({
  risk,
  onSave,
  onCancel,
}: {
  risk?: ProjectRisk;
  onSave: (fields: RiskFields) => Promise<void>;
  onCancel: () => void;
}) {
  const form = useForm({
    resolver: zodResolver(RiskFormSchema),
    defaultValues: {
      title: risk?.title ?? '',
      category: risk?.category ?? '',
      likelihood: risk?.likelihood ?? '',
      impact: risk?.impact ?? '',
      owner: risk?.owner ?? '',
      mitigation: risk?.mitigation ?? '',
      reviewDate: risk?.reviewDate ?? '',
    },
  });

  const levelField = (name: 'likelihood' | 'impact') => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel asChild className="text-xs">
            <span>{labelize(name)}</span>
          </FormLabel>
          <LevelChoice label={labelize(name)} value={field.value} onChange={field.onChange} firstRef={field.ref} />
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form
        data-editing
        aria-label={risk ? `Edit ${risk.title}` : 'Add risk'}
        className="flex flex-col gap-3 rounded-md border p-3"
        onSubmit={form.handleSubmit(({ owner, mitigation, reviewDate, ...rest }) =>
          onSave({
            ...rest,
            ...(owner ? { owner } : {}),
            ...(mitigation ? { mitigation } : {}),
            ...(reviewDate ? { reviewDate } : {}),
          }),
        )}
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Risk</FormLabel>
              <FormControl>
                <Input {...field} autoFocus className="h-8 text-sm" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex flex-wrap items-start gap-3">
          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs">Category</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger ref={field.ref} className="h-8 w-40 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {RiskCategorySchema.options.map((category) => (
                      <SelectItem key={category} value={category}>
                        {labelize(category)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          {levelField('likelihood')}
          {levelField('impact')}
        </div>
        <div className="flex flex-wrap items-start gap-3">
          <FormField
            control={form.control}
            name="owner"
            render={({ field }) => (
              <FormItem className="min-w-48 flex-1">
                <FormLabel className="text-xs">Owner</FormLabel>
                <FormControl>
                  <Input {...field} className="h-8 text-sm" />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="reviewDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs">Review date</FormLabel>
                <FormControl>
                  <Input {...field} type="date" className="h-8 w-44 text-sm" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="mitigation"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Mitigation</FormLabel>
              <FormControl>
                <Textarea {...field} rows={2} className="text-sm" />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2">
          <Button type="submit" size="sm" className="h-8" disabled={form.formState.isSubmitting}>{risk ? 'Save' : 'Add risk'}</Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </Form>
  );
}
