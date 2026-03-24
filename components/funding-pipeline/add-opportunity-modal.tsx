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
import { FundingOpportunitySchema, FundingOpportunityStageEnum, type FundingOpportunity } from '@/types/funding-opportunity';

export type FundingOpportunityInput = Omit<FundingOpportunity, 'id' | 'createdAt' | 'updatedAt'>;

const AddOpportunitySchema = FundingOpportunitySchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  description: z.string().optional().or(z.literal('')),
  requirements: z.string().optional().or(z.literal('')),
  notes: z.string().optional().or(z.literal('')),
  deadline: z.string().optional().or(z.literal('')),
  submittedDate: z.string().optional().or(z.literal('')),
  decisionDate: z.string().optional().or(z.literal('')),
  awardedFundingSourceId: z.string().optional().or(z.literal('')),
  programOfficer: z.object({
    name: z.string().optional().or(z.literal('')),
    email: z.string().optional().or(z.literal('')),
    lastContact: z.string().optional().or(z.literal('')),
    notes: z.string().optional().or(z.literal('')),
  }).optional(),
});

export type AddOpportunityValues = z.infer<typeof AddOpportunitySchema>;

const STAGES = FundingOpportunityStageEnum.options;

function normalizeOptional(value?: string): string | undefined {
  return value || undefined;
}

export function AddOpportunityModal({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: FundingOpportunityInput) => Promise<void>;
}) {
  const form = useForm<AddOpportunityValues>({
    resolver: zodResolver(AddOpportunitySchema),
    defaultValues: {
      title: '',
      agency: '',
      description: '',
      amount: 0,
      matchRequired: 0,
      deadline: '',
      stage: 'researching',
      awardProbability: 25,
      requirements: '',
      programOfficer: {
        name: '',
        email: '',
        lastContact: '',
        notes: '',
      },
      projectIds: [],
      notes: '',
      submittedDate: '',
      decisionDate: '',
      awardedFundingSourceId: '',
    },
  });

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [form, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add Funding Opportunity</DialogTitle>
          <DialogDescription>Track a prospective grant or funding source in the PIC pipeline.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              const programOfficer = values.programOfficer?.name
                ? {
                    name: values.programOfficer.name,
                    email: normalizeOptional(values.programOfficer.email),
                    lastContact: normalizeOptional(values.programOfficer.lastContact),
                    notes: normalizeOptional(values.programOfficer.notes),
                  }
                : undefined;

              await onSubmit({
                ...values,
                description: normalizeOptional(values.description),
                matchRequired: values.matchRequired || undefined,
                deadline: normalizeOptional(values.deadline),
                requirements: normalizeOptional(values.requirements),
                programOfficer,
                notes: normalizeOptional(values.notes),
                submittedDate: normalizeOptional(values.submittedDate),
                decisionDate: normalizeOptional(values.decisionDate),
                awardedFundingSourceId: normalizeOptional(values.awardedFundingSourceId),
              });
              onOpenChange(false);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Program or opportunity title" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="agency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Agency</FormLabel>
                    <FormControl>
                      <Input placeholder="EDA, NSF, DOE..." required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea className="min-h-[96px]" placeholder="Brief summary and fit notes" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} required {...field} onChange={(event) => field.onChange(Number(event.target.value))} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="matchRequired"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Match Required</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(event) => field.onChange(Number(event.target.value))} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="stage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stage</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} required>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select stage" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {STAGES.map((stage) => (
                          <SelectItem key={stage} value={stage}>
                            {stage.replace(/-/g, ' ')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="awardProbability"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Probability (%)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} max={100} {...field} onChange={(event) => field.onChange(Number(event.target.value))} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="deadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Deadline</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="submittedDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Submitted Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="decisionDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Decision Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="requirements"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Requirements</FormLabel>
                  <FormControl>
                    <Textarea className="min-h-[72px]" placeholder="Eligibility or submission requirements" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="programOfficer.name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Program Officer</FormLabel>
                    <FormControl>
                      <Input placeholder="Optional" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="programOfficer.email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Officer Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="Optional" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes</FormLabel>
                  <FormControl>
                    <Textarea className="min-h-[80px]" placeholder="Internal notes" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Add Opportunity'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
