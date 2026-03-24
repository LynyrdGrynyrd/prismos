'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { EventForm, type GovernanceEventInput } from '@/components/governance/event-form';
import { GovernanceCalendar } from '@/components/governance/governance-calendar';
import { MeetingPrep } from '@/components/governance/meeting-prep';
import { UpcomingEvents } from '@/components/governance/upcoming-events';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStore } from '@/store';
import type { GovernanceEvent } from '@/types/governance-event';

export function GovernancePageClient() {
  const { governanceEvents, addGovernanceEvent, updateGovernanceEvent, deleteGovernanceEvent } = useStore(useShallow((state) => ({
    governanceEvents: state.governanceEvents,
    addGovernanceEvent: state.addGovernanceEvent,
    updateGovernanceEvent: state.updateGovernanceEvent,
    deleteGovernanceEvent: state.deleteGovernanceEvent,
  })));
  const governance = useStore((state) => state.portfolioConfig?.governanceStructure ?? null);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<GovernanceEvent | null>(null);
  const [editingEntry, setEditingEntry] = useState<GovernanceEvent | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sortedEvents = useMemo(() => governanceEvents.slice().sort((left, right) => Date.parse(left.date) - Date.parse(right.date)), [governanceEvents]);

  if (!governance) {
    return <div>No governance data available.</div>;
  }

  async function handleSaveEvent(values: GovernanceEventInput) {
    if (editingEntry) {
      await updateGovernanceEvent(editingEntry.id, values);
      setEditingEntry(null);
    } else {
      await addGovernanceEvent(values);
    }
    setFormOpen(false);
  }

  async function handleDelete() {
    if (!deletingId) return;
    await deleteGovernanceEvent(deletingId);
    setDeletingId(null);
  }

  function handleEdit(event: GovernanceEvent) {
    setEditingEntry(event);
    setFormOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Governance</h1>
          <p className="mt-1 text-sm text-muted-foreground">Leadership structure, meeting cadence, upcoming deadlines, and auto-generated prep grounded in portfolio snapshots.</p>
        </div>
        <Button onClick={() => {
          setEditingEntry(null);
          setFormOpen(true);
        }}>
          <Plus className="h-4 w-4" />
          Add Event
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming Events</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <Card className="border-border/60 shadow-sm">
              <CardHeader><CardTitle>Leadership Committee</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {governance.leadershipCommittee.coChairs.map((leader) => (
                  <PersonCard key={`${leader.name}-${leader.org}`} name={leader.name} title={leader.title} org={leader.org} />
                ))}
                {governance.leadershipCommittee.viceChair ? <PersonCard name={governance.leadershipCommittee.viceChair.name} title={governance.leadershipCommittee.viceChair.title} org={governance.leadershipCommittee.viceChair.org} /> : null}
              </CardContent>
            </Card>
            <Card className="border-border/60 shadow-sm">
              <CardHeader><CardTitle>Advisory Council</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Info label="Established" value={governance.advisoryCouncil.established} />
                <Info label="Member Count" value={governance.advisoryCouncil.memberCount.toLocaleString()} />
                <Info label="Scheduled Events" value={sortedEvents.length.toLocaleString()} />
              </CardContent>
            </Card>
          </div>
          <Card className="border-border/60 shadow-sm">
            <CardHeader><CardTitle>Operational Staff</CardTitle></CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {governance.operationalStaff.map((member) => (
                <div key={`${member.name}-${member.title}`} className="rounded-lg border bg-muted/30 p-4">
                  <p className="font-semibold">{member.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{member.title}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="calendar" className="space-y-4">
          <GovernanceCalendar events={sortedEvents} onSelectEvent={setSelectedEvent} />
          <MeetingPrep event={selectedEvent} />
        </TabsContent>

        <TabsContent value="upcoming" className="space-y-4">
          <UpcomingEvents events={sortedEvents} onSelectEvent={setSelectedEvent} onEdit={handleEdit} onDelete={setDeletingId} />
          <MeetingPrep event={selectedEvent} />
        </TabsContent>
      </Tabs>

      <EventForm open={formOpen} onOpenChange={(open) => {
        setFormOpen(open);
        if (!open) setEditingEntry(null);
      }} onSubmit={handleSaveEvent} initialData={editingEntry ?? undefined} />

      <AlertDialog open={!!deletingId} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this governance event? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PersonCard({ name, title, org }: { name: string; title: string; org: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="font-semibold">{name}</p>
      <p className="mt-1 text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{org}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
