'use client';

import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { impactCategoryLabel, impactTargetLabel, PERFORMANCE_TARGET_LABELS } from '@/lib/impact-utils';
import { useStore } from '@/store';
import { ImpactCategoryEnum, ImpactEntrySchema, type ImpactEntry } from '@/types/impact';

export type ImpactEntryInput = Omit<ImpactEntry, 'id' | 'createdAt' | 'updatedAt'>;

const ImpactEntryFormSchema = ImpactEntrySchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  fundingSourceId: z.string().optional().or(z.literal('')),
  evidenceNote: z.string().optional().or(z.literal('')),
  reportedBy: z.string().optional().or(z.literal('')),
  federalTarget: z.string().optional().or(z.literal('')),
});

type ImpactEntryFormValues = z.infer<typeof ImpactEntryFormSchema>;

const EMPTY: never[] = [];
const IMPACT_CATEGORIES = ImpactCategoryEnum.options;

function normalizeOptional(value?: string) {
  return value ? value : undefined;
}

export function ImpactEntryForm({
  open,
  onOpenChange,
  onSubmit,
  initialData,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ImpactEntryInput) => Promise<void>;
  initialData?: ImpactEntry;
}) {
  const projects = useStore((state) => state.projects);
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const fundingSources = portfolioConfig?.fundingSources ?? EMPTY;
  const form = useForm<ImpactEntryFormValues>({
    resolver: zodResolver(ImpactEntryFormSchema),
    defaultValues: {
      projectId: '',
      fundingSourceId: '',
      category: 'jobs-created',
      value: 0,
      unit: '',
      date: new Date().toISOString().slice(0, 10),
      evidenceNote: '',
      reportedBy: '',
      federalTarget: '',
    },
  });

  useEffect(() => {
    if (!open) {
      form.reset();
    } else if (initialData) {
      form.reset({
        projectId: initialData.projectId,
        fundingSourceId: initialData.fundingSourceId || '',
        category: initialData.category,
        value: initialData.value,
        unit: initialData.unit,
        date: initialData.date,
        evidenceNote: initialData.evidenceNote || '',
        reportedBy: initialData.reportedBy || '',
        federalTarget: initialData.federalTarget || '',
      });
    }
  }, [form, open, initialData]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initialData ? 'Edit Impact Entry' : 'Add Impact Entry'}</DialogTitle>
          <DialogDescription>Capture attributable economic and workforce outcomes for federal reporting.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              await onSubmit({
                ...values,
                fundingSourceId: normalizeOptional(values.fundingSourceId),
                evidenceNote: normalizeOptional(values.evidenceNote),
                reportedBy: normalizeOptional(values.reportedBy),
                federalTarget: normalizeOptional(values.federalTarget),
              });
              onOpenChange(false);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} required>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="fundingSourceId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Funding Source</FormLabel>
                    <Select value={field.value || '__none'} onValueChange={(value) => field.onChange(value === '__none' ? '' : value)}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Optional" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none">No linked funding source</SelectItem>
                        {fundingSources.map((source) => (
                          <SelectItem key={source.id} value={source.id}>{source.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem className="md:col-span-2">
                    <FormLabel>Category</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} required>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {IMPACT_CATEGORIES.map((category) => (
                          <SelectItem key={category} value={category}>{impactCategoryLabel(category)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input type="number" step="any" required {...field} onChange={(event) => field.onChange(Number(event.target.value))} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <FormControl>
                      <Input placeholder="jobs, dollars, trainees..." required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="reportedBy"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reported By</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="federalTarget"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Federal Target</FormLabel>
                    <Select value={field.value || '__none'} onValueChange={(value) => field.onChange(value === '__none' ? '' : value)}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Optional target mapping" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none">No explicit target</SelectItem>
                        {Object.keys(PERFORMANCE_TARGET_LABELS).map((target) => (
                          <SelectItem key={target} value={target}>{impactTargetLabel(target)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="evidenceNote"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Evidence Note</FormLabel>
                  <FormControl>
                    <Textarea className="min-h-[96px]" placeholder="Supporting documentation, notes, or links" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : initialData ? 'Update Entry' : 'Add Entry'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
