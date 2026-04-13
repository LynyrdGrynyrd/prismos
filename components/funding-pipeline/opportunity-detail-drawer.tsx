'use client';

import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { useStore } from '@/store';
import { useLegacyProjects } from '@/store/legacy-hooks';
import type { FundingOpportunity, FundingOpportunityStage } from '@/types/funding-opportunity';

const STAGES: FundingOpportunityStage[] = [
  'researching',
  'shortlisted',
  'writing',
  'submitted',
  'under-review',
  'awarded',
  'declined',
];

function emptyDraft(opportunity: FundingOpportunity | null) {
  return {
    title: opportunity?.title ?? '',
    agency: opportunity?.agency ?? '',
    description: opportunity?.description ?? '',
    amount: opportunity?.amount ?? 0,
    matchRequired: opportunity?.matchRequired ?? 0,
    deadline: opportunity?.deadline ?? '',
    stage: opportunity?.stage ?? 'researching',
    awardProbability: opportunity?.awardProbability ?? 0,
    requirements: opportunity?.requirements ?? '',
    programOfficerName: opportunity?.programOfficer?.name ?? '',
    programOfficerEmail: opportunity?.programOfficer?.email ?? '',
    programOfficerLastContact: opportunity?.programOfficer?.lastContact ?? '',
    programOfficerNotes: opportunity?.programOfficer?.notes ?? '',
    projectIds: opportunity?.projectIds ?? [],
    notes: opportunity?.notes ?? '',
    submittedDate: opportunity?.submittedDate ?? '',
    decisionDate: opportunity?.decisionDate ?? '',
    awardedFundingSourceId: opportunity?.awardedFundingSourceId ?? '',
  };
}

function normalizeOptional(value: string): string | undefined {
  return value.trim() ? value : undefined;
}

export function OpportunityDetailDrawer({
  opportunityId,
  onClose,
}: {
  opportunityId: string | null;
  onClose: () => void;
}) {
  const projects = useLegacyProjects();
  const { fundingOpportunities, updateFundingOpportunity, deleteFundingOpportunity } = useStore(useShallow((state) => ({
    fundingOpportunities: state.fundingOpportunities,
    updateFundingOpportunity: state.updateFundingOpportunity,
    deleteFundingOpportunity: state.deleteFundingOpportunity,
  })));
  const opportunity = fundingOpportunities.find((candidate) => candidate.id === opportunityId) ?? null;
  const [draft, setDraft] = useState(() => emptyDraft(opportunity));

  useEffect(() => {
    setDraft(emptyDraft(opportunity));
  }, [opportunity]);

  const linkedProjects = useMemo(
    () => projects.filter((project) => draft.projectIds.includes(project.id)),
    [draft.projectIds, projects],
  );

  async function handleSave() {
    if (!opportunity) {
      return;
    }

    await updateFundingOpportunity(opportunity.id, {
      title: draft.title,
      agency: draft.agency,
      description: normalizeOptional(draft.description),
      amount: draft.amount,
      matchRequired: draft.matchRequired || undefined,
      deadline: normalizeOptional(draft.deadline),
      stage: draft.stage,
      awardProbability: draft.awardProbability,
      requirements: normalizeOptional(draft.requirements),
      programOfficer: draft.programOfficerName
        ? {
            name: draft.programOfficerName,
            email: normalizeOptional(draft.programOfficerEmail),
            lastContact: normalizeOptional(draft.programOfficerLastContact),
            notes: normalizeOptional(draft.programOfficerNotes),
          }
        : undefined,
      projectIds: draft.projectIds,
      notes: normalizeOptional(draft.notes),
      submittedDate: normalizeOptional(draft.submittedDate),
      decisionDate: normalizeOptional(draft.decisionDate),
      awardedFundingSourceId: normalizeOptional(draft.awardedFundingSourceId),
    });
  }

  async function handleDelete() {
    if (!opportunity) {
      return;
    }

    await deleteFundingOpportunity(opportunity.id);
    onClose();
  }

  function toggleProject(projectId: string) {
    setDraft((current) => ({
      ...current,
      projectIds: current.projectIds.includes(projectId)
        ? current.projectIds.filter((id) => id !== projectId)
        : [...current.projectIds, projectId],
    }));
  }

  return (
    <Sheet open={Boolean(opportunityId)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:w-[60vw] sm:max-w-[980px]">
        {opportunity ? (
          <>
            <SheetHeader className="pr-8">
              <SheetTitle className="text-xl">{opportunity.title}</SheetTitle>
              <SheetDescription>{opportunity.agency}</SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Title">
                  <Input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
                </Field>
                <Field label="Agency">
                  <Input value={draft.agency} onChange={(event) => setDraft((current) => ({ ...current, agency: event.target.value }))} />
                </Field>
              </div>

              <Field label="Description">
                <Textarea className="min-h-[110px]" value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
              </Field>

              <div className="grid gap-4 md:grid-cols-4">
                <Field label="Amount">
                  <Input type="number" min={0} value={draft.amount} onChange={(event) => setDraft((current) => ({ ...current, amount: Number(event.target.value) }))} />
                </Field>
                <Field label="Match Required">
                  <Input type="number" min={0} value={draft.matchRequired} onChange={(event) => setDraft((current) => ({ ...current, matchRequired: Number(event.target.value) }))} />
                </Field>
                <Field label="Stage">
                  <Select value={draft.stage} onValueChange={(value) => setDraft((current) => ({ ...current, stage: value as FundingOpportunityStage }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select stage" />
                    </SelectTrigger>
                    <SelectContent>
                      {STAGES.map((stage) => (
                        <SelectItem key={stage} value={stage}>
                          {stage.replace(/-/g, ' ')}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Probability (%)">
                  <Input type="number" min={0} max={100} value={draft.awardProbability} onChange={(event) => setDraft((current) => ({ ...current, awardProbability: Number(event.target.value) }))} />
                </Field>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <Field label="Deadline">
                  <Input type="date" value={draft.deadline} onChange={(event) => setDraft((current) => ({ ...current, deadline: event.target.value }))} />
                </Field>
                <Field label="Submitted Date">
                  <Input type="date" value={draft.submittedDate} onChange={(event) => setDraft((current) => ({ ...current, submittedDate: event.target.value }))} />
                </Field>
                <Field label="Decision Date">
                  <Input type="date" value={draft.decisionDate} onChange={(event) => setDraft((current) => ({ ...current, decisionDate: event.target.value }))} />
                </Field>
              </div>

              <Field label="Requirements">
                <Textarea className="min-h-[84px]" value={draft.requirements} onChange={(event) => setDraft((current) => ({ ...current, requirements: event.target.value }))} />
              </Field>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Program Officer">
                  <Input value={draft.programOfficerName} onChange={(event) => setDraft((current) => ({ ...current, programOfficerName: event.target.value }))} />
                </Field>
                <Field label="Officer Email">
                  <Input type="email" value={draft.programOfficerEmail} onChange={(event) => setDraft((current) => ({ ...current, programOfficerEmail: event.target.value }))} />
                </Field>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Last Contact">
                  <Input type="date" value={draft.programOfficerLastContact} onChange={(event) => setDraft((current) => ({ ...current, programOfficerLastContact: event.target.value }))} />
                </Field>
                <Field label="Awarded Funding Source ID">
                  <Input value={draft.awardedFundingSourceId} onChange={(event) => setDraft((current) => ({ ...current, awardedFundingSourceId: event.target.value }))} />
                </Field>
              </div>

              <Field label="Program Officer Notes">
                <Textarea className="min-h-[72px]" value={draft.programOfficerNotes} onChange={(event) => setDraft((current) => ({ ...current, programOfficerNotes: event.target.value }))} />
              </Field>

              <Field label="Linked Projects">
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {projects.map((project) => {
                      const selected = draft.projectIds.includes(project.id);

                      return (
                        <Button
                          key={project.id}
                          type="button"
                          variant={selected ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => toggleProject(project.id)}
                        >
                          {project.name}
                        </Button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {linkedProjects.length > 0
                      ? `${linkedProjects.length} linked project${linkedProjects.length === 1 ? '' : 's'}`
                      : 'No linked projects yet'}
                  </p>
                </div>
              </Field>

              <Field label="Notes">
                <Textarea className="min-h-[96px]" value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="destructive">
                      <Trash2 className="h-4 w-4" />
                      Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete funding opportunity?</AlertDialogTitle>
                      <AlertDialogDescription>This will permanently remove &quot;{opportunity.title}&quot; from the pipeline.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={onClose}>Close</Button>
                  <Button type="button" onClick={handleSave}>Save Changes</Button>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}
