'use client';

import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useStore } from '@/store';
import { GovernanceEventSchema, GovernanceEventTypeEnum, type GovernanceEvent } from '@/types/governance-event';

const EMPTY: never[] = [];
const NONE = '__none__';

export type GovernanceEventInput = Omit<GovernanceEvent, 'id' | 'createdAt' | 'updatedAt'>;

const GovernanceEventFormSchema = GovernanceEventSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  time: z.string().optional().or(z.literal('')),
  location: z.string().optional().or(z.literal('')),
  description: z.string().optional().or(z.literal('')),
  relatedSnapshotId: z.string().optional().or(z.literal('')),
  prepNotes: z.string().optional().or(z.literal('')),
  agendaItemsText: z.string().optional().or(z.literal('')),
  attendeesText: z.string().optional().or(z.literal('')),
  completed: z.boolean(),
});

type GovernanceEventFormValues = z.infer<typeof GovernanceEventFormSchema>;

export function EventForm({
  open,
  onOpenChange,
  onSubmit,
  initialData,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GovernanceEventInput) => Promise<void>;
  initialData?: GovernanceEvent;
}) {
  const portfolioConfig = useStore((state) => state.portfolioConfig);
  const snapshots = portfolioConfig?.quarterlySnapshots ?? EMPTY;
  const form = useForm<GovernanceEventFormValues>({
    resolver: zodResolver(GovernanceEventFormSchema),
    defaultValues: {
      title: '',
      type: 'board-meeting',
      date: new Date().toISOString().slice(0, 10),
      time: '',
      location: '',
      description: '',
      agendaItems: [],
      attendees: [],
      agendaItemsText: '',
      attendeesText: '',
      relatedSnapshotId: '',
      prepNotes: '',
      completed: false,
    },
  });

  useEffect(() => {
    if (!open) {
      form.reset();
    } else if (initialData) {
      form.reset({
        title: initialData.title,
        type: initialData.type,
        date: initialData.date,
        time: initialData.time || '',
        location: initialData.location || '',
        description: initialData.description || '',
        agendaItems: initialData.agendaItems || [],
        attendees: initialData.attendees || [],
        agendaItemsText: initialData.agendaItems?.join('\n') || '',
        attendeesText: initialData.attendees?.join('\n') || '',
        relatedSnapshotId: initialData.relatedSnapshotId || '',
        prepNotes: initialData.prepNotes || '',
        completed: initialData.completed,
      });
    }
  }, [form, open, initialData]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{initialData ? 'Edit Governance Event' : 'Add Governance Event'}</DialogTitle>
          <DialogDescription>Schedule board meetings, review panels, deadlines, and prep baselines tied to quarterly snapshots.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              await onSubmit({
                title: values.title,
                type: values.type,
                date: values.date,
                time: values.time || undefined,
                location: values.location || undefined,
                description: values.description || undefined,
                agendaItems: values.agendaItemsText ? values.agendaItemsText.split('\n').map((item) => item.trim()).filter(Boolean) : undefined,
                attendees: values.attendeesText ? values.attendeesText.split('\n').map((item) => item.trim()).filter(Boolean) : undefined,
                relatedSnapshotId: values.relatedSnapshotId || undefined,
                prepNotes: values.prepNotes || undefined,
                completed: values.completed,
              });
              onOpenChange(false);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl><Input {...field} placeholder="Event title" required /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="type" render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange} required>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {GovernanceEventTypeEnum.options.map((type) => (
                        <SelectItem key={type} value={type}>{type.replace(/-/g, ' ')}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <FormField control={form.control} name="date" render={({ field }) => (
                <FormItem><FormLabel>Date</FormLabel><FormControl><Input type="date" required {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="time" render={({ field }) => (
                <FormItem><FormLabel>Time</FormLabel><FormControl><Input type="time" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="location" render={({ field }) => (
                <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} value={field.value ?? ''} placeholder="Optional location" /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="description" render={({ field }) => (
              <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea className="min-h-[72px]" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="grid gap-4 md:grid-cols-2">
              <FormField control={form.control} name="agendaItemsText" render={({ field }) => (
                <FormItem><FormLabel>Agenda Items</FormLabel><FormControl><Textarea className="min-h-[96px]" {...field} value={field.value ?? ''} placeholder="One agenda item per line" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="attendeesText" render={({ field }) => (
                <FormItem><FormLabel>Attendees</FormLabel><FormControl><Textarea className="min-h-[96px]" {...field} value={field.value ?? ''} placeholder="One attendee per line" /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField control={form.control} name="relatedSnapshotId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Snapshot Baseline</FormLabel>
                  <Select value={field.value || NONE} onValueChange={(value) => field.onChange(value === NONE ? '' : value)}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Optional baseline snapshot" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value={NONE}>No linked snapshot</SelectItem>
                      {snapshots.map((snapshot) => (
                        <SelectItem key={snapshot.id} value={snapshot.id}>{snapshot.quarter}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="prepNotes" render={({ field }) => (
                <FormItem><FormLabel>Prep Notes</FormLabel><FormControl><Textarea className="min-h-[96px]" {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="completed" render={({ field }) => (
              <FormItem className="rounded-lg border p-4">
                <FormControl>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="completed" checked={field.value} onCheckedChange={field.onChange} />
                    <Label htmlFor="completed">Completed</Label>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <DialogFooter>
              <Button type="submit">Save Event</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
