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
import { useStore } from '@/store';
import { labelize } from '@/lib/format-utils';
import type { PrismProject } from '@/types/prism-project';

const STAGES = [
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
] as const;

const INNOVATION_TYPES = ['incremental', 'adjacent', 'transformational', 'radical'] as const;
const PROCESS_VARIANTS = ['full', 'lite', 'xpress', 'td'] as const;
const TRACK_TYPES = ['commercial', 'technology-development'] as const;

const AddPrismProjectSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  description: z.string().trim().min(1, 'Description is required'),
  stage: z.enum(STAGES),
  gateNumber: z.number().int().min(1).max(5),
  innovationType: z.enum(INNOVATION_TYPES),
  processVariant: z.enum(PROCESS_VARIANTS),
  trackType: z.enum(TRACK_TYPES),
  trl: z.number().int().min(1).max(9),
  sponsor: z.string().trim().min(1, 'Sponsor is required'),
  lead: z.string().trim().min(1, 'Lead is required'),
});

type FormValues = z.infer<typeof AddPrismProjectSchema>;

function defaultFinancials(): PrismProject['financials'] {
  return {
    devCost: 0,
    commercializationCost: 0,
    validationCost: 0,
    feasibilityCost: 0,
    discountRate: 0.05,
    cashFlows: [],
    probabilityFeasibilitySuccess: 0.5,
    probabilityDevelopmentSuccess: 0.5,
    probabilityValidationSuccess: 0.5,
    probabilityCommercialSuccess: 0.5,
    resourcesRemaining: 0,
    resourcesRemainingUnit: 'dollars',
    pv: 0,
    ecv: 0,
  };
}

export function AddPrismProjectModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addPrismProject = useStore((s) => s.addPrismProject);
  const prismPortfolio = useStore((s) => s.prismPortfolio);

  const form = useForm<FormValues>({
    resolver: zodResolver(AddPrismProjectSchema),
    defaultValues: {
      name: '',
      description: '',
      stage: 'discovery',
      gateNumber: 1,
      innovationType: 'incremental',
      processVariant: 'full',
      trackType: 'commercial',
      trl: 1,
      sponsor: '',
      lead: '',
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
          <DialogTitle>New Project</DialogTitle>
          <DialogDescription>
            Add a new innovation project to the portfolio pipeline.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          {/* noValidate: the schema reports every missing field at once; the browser showed one at a time. */}
          <form
            noValidate
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => {
              const now = new Date().toISOString();
              const project: PrismProject = {
                id: crypto.randomUUID(),
                portfolioId: prismPortfolio?.id ?? 'default',
                name: values.name,
                description: values.description,
                stage: values.stage,
                gateNumber: values.gateNumber,
                innovationType: values.innovationType,
                status: 'active',
                trl: values.trl,
                processVariant: values.processVariant,
                trackType: values.trackType,
                sponsor: values.sponsor,
                lead: values.lead,
                teamMembers: [],
                stakeholders: [],
                prismEvaluations: [],
                financials: defaultFinancials(),
                gateDecisions: [],
                tags: [],
                createdAt: now,
                updatedAt: now,
              };
              addPrismProject(project);
              onOpenChange(false);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Project Name <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Project name" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lead"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Project Lead <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Lead name" required {...field} />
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
                  <FormLabel>
                    Description <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      className="min-h-[96px]"
                      placeholder="Project summary and objectives"
                      required
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="stage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stage</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select stage" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {STAGES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {labelize(s)}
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
                name="innovationType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Innovation Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {INNOVATION_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {labelize(t)}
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
                name="processVariant"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Process Variant</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select variant" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROCESS_VARIANTS.map((v) => (
                          <SelectItem key={v} value={v}>
                            {labelize(v)}
                          </SelectItem>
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
                name="gateNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gate Number</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="trl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>TRL (1-9)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={1}
                        max={9}
                        value={field.value}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="trackType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Track Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select track" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TRACK_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {labelize(t)}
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
                name="sponsor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Sponsor <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Sponsor name" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Add Project'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
