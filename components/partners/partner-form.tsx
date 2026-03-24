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
import { PartnerSchema, type Partner } from '@/types/portfolio';

export type PartnerFormInput = Omit<Partner, 'id'>;

const PartnerFormSchema = PartnerSchema.omit({ id: true }).extend({
  website: z.string().url().optional().or(z.literal('')),
  sector: z.string().optional().or(z.literal('')),
  logoUrl: z.string().optional().or(z.literal('')),
});

type PartnerFormValues = z.infer<typeof PartnerFormSchema>;

function normalizeOptional(value?: string): string | undefined {
  return value || undefined;
}

function partnerFormDefaults(initialData?: Partner): PartnerFormValues {
  if (!initialData) {
    return { name: '', type: 'investing', website: '', sector: '', logoUrl: '', projects: [], contacts: [] };
  }
  return {
    name: initialData.name,
    type: initialData.type,
    website: initialData.website || '',
    sector: initialData.sector || '',
    logoUrl: initialData.logoUrl || '',
    projects: initialData.projects,
    contacts: initialData.contacts,
    relationship: initialData.relationship,
    health: initialData.health,
  };
}

export function PartnerForm({
  open,
  onOpenChange,
  onSubmit,
  initialData,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: PartnerFormInput) => Promise<void>;
  initialData?: Partner;
}) {
  const form = useForm<PartnerFormValues>({
    resolver: zodResolver(PartnerFormSchema),
    defaultValues: partnerFormDefaults(initialData),
  });

  useEffect(() => {
    if (open) {
      form.reset(partnerFormDefaults(initialData));
    } else {
      form.reset();
    }
  }, [form, open, initialData]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initialData ? 'Edit Partner' : 'Add Partner'}</DialogTitle>
          <DialogDescription>
            {initialData ? 'Update partner details.' : 'Add a new partner to the ecosystem.'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              await onSubmit({
                ...values,
                website: normalizeOptional(values.website),
                sector: normalizeOptional(values.sector),
                logoUrl: normalizeOptional(values.logoUrl),
              });
              onOpenChange(false);
            })}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Organization name" required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} required>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="cornerstone">Cornerstone</SelectItem>
                      <SelectItem value="investing">Investing</SelectItem>
                      <SelectItem value="research">Research</SelectItem>
                      <SelectItem value="community">Community</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="sector"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sector</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Polymers, Mobility" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Website</FormLabel>
                    <FormControl>
                      <Input placeholder="https://..." {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="logoUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Logo URL</FormLabel>
                  <FormControl>
                    <Input placeholder="/logos/investing/example.png" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : initialData ? 'Update Partner' : 'Add Partner'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
