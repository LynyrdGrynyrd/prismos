'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format-utils';
import { useStore } from '@/store';
import type { PreCompetitiveBoundary, Project } from '@/types/project';

function defaultBoundary(boundary?: PreCompetitiveBoundary) {
  return {
    scope: boundary?.scope ?? '',
    exclusions: boundary?.exclusions ?? '',
    dataAccessPolicy: boundary?.dataAccessPolicy ?? '',
    publicationPolicy: boundary?.publicationPolicy ?? '',
    approvedBy: boundary?.approvedBy ?? '',
    approvedDate: boundary?.approvedDate ?? '',
  };
}

export function PreCompetitiveBoundaryEditor({ project }: { project: Project }) {
  const updateProject = useStore((state) => state.updateProject);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => defaultBoundary(project.preCompetitiveBoundary));

  useEffect(() => {
    setDraft(defaultBoundary(project.preCompetitiveBoundary));
  }, [project.preCompetitiveBoundary]);

  async function handleSave() {
    await updateProject(project.id, {
      preCompetitiveBoundary: {
        scope: draft.scope,
        exclusions: draft.exclusions,
        dataAccessPolicy: draft.dataAccessPolicy,
        publicationPolicy: draft.publicationPolicy || undefined,
        approvedBy: draft.approvedBy || undefined,
        approvedDate: draft.approvedDate || undefined,
      },
    });

    setOpen(false);
  }

  const boundary = project.preCompetitiveBoundary;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Pre-Competitive Boundary</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Define what is shareable across the consortium versus what stays outside the collaborative boundary.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {boundary?.approvedDate ? <Badge variant="outline">Approved {formatDate(boundary.approvedDate)}</Badge> : null}
          <Button type="button" size="sm" onClick={() => setOpen((current) => !current)}>
            {open ? 'Cancel' : boundary ? 'Edit Boundary' : 'Add Boundary'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <div className="grid gap-4 rounded-xl border border-border/60 bg-muted/30 p-4">
            <Field label="Scope">
              <Textarea className="min-h-[90px]" value={draft.scope} onChange={(event) => setDraft((current) => ({ ...current, scope: event.target.value }))} placeholder="What work products and activities are inside the boundary?" />
            </Field>
            <Field label="Exclusions">
              <Textarea className="min-h-[90px]" value={draft.exclusions} onChange={(event) => setDraft((current) => ({ ...current, exclusions: event.target.value }))} placeholder="What IP, data, or work is explicitly excluded?" />
            </Field>
            <Field label="Data Access Policy">
              <Textarea className="min-h-[90px]" value={draft.dataAccessPolicy} onChange={(event) => setDraft((current) => ({ ...current, dataAccessPolicy: event.target.value }))} placeholder="Who can access shared data and under what conditions?" />
            </Field>
            <Field label="Publication Policy">
              <Textarea className="min-h-[90px]" value={draft.publicationPolicy} onChange={(event) => setDraft((current) => ({ ...current, publicationPolicy: event.target.value }))} placeholder="Optional review and publication rules" />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Approved By">
                <Input value={draft.approvedBy} onChange={(event) => setDraft((current) => ({ ...current, approvedBy: event.target.value }))} placeholder="Optional approver" />
              </Field>
              <Field label="Approved Date">
                <Input type="date" value={draft.approvedDate} onChange={(event) => setDraft((current) => ({ ...current, approvedDate: event.target.value }))} />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="button" onClick={handleSave} disabled={!draft.scope.trim() || !draft.exclusions.trim() || !draft.dataAccessPolicy.trim()}>
                Save Boundary
              </Button>
            </div>
          </div>
        ) : null}

        {boundary ? (
          <div className="space-y-4">
            <SummaryBlock title="Scope" value={boundary.scope} />
            <SummaryBlock title="Exclusions" value={boundary.exclusions} />
            <SummaryBlock title="Data Access Policy" value={boundary.dataAccessPolicy} />
            {boundary.publicationPolicy ? <SummaryBlock title="Publication Policy" value={boundary.publicationPolicy} /> : null}
            <div className="grid gap-4 md:grid-cols-2">
              <MetaBlock label="Approved By" value={boundary.approvedBy ?? 'Not recorded'} />
              <MetaBlock label="Approved Date" value={boundary.approvedDate ? formatDate(boundary.approvedDate) : 'Not recorded'} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No pre-competitive boundary has been documented for this project yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {children}
    </div>
  );
}

function SummaryBlock({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">{value}</p>
    </div>
  );
}

function MetaBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-sm font-medium">{value}</p>
    </div>
  );
}
