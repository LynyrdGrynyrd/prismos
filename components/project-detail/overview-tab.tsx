'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Project } from '@/types/project';
import { formatCurrency, formatDate, labelize } from '@/lib/format-utils';
import { useStore } from '@/store';
import { ImpactByProject } from '@/components/impact/impact-by-project';
import { PreCompetitiveBoundaryEditor } from '@/components/project-detail/pre-competitive-boundary';
import { TRLHistory } from '@/components/project-detail/trl-history';

function emptyDraft(project: Project) {
  return {
    name: project.name,
    description: project.description,
    projectType: project.projectType,
    priority: project.priority,
    status: project.status,
    sector: project.sector,
    partnerName: project.partnerName,
    projectLead: project.projectLead ?? '',
    leadAllocation: project.leadAllocation !== undefined ? String(project.leadAllocation) : '',
    fundingSource: project.fundingSource ?? '',
    fundingAmount: project.fundingAmount !== undefined ? String(project.fundingAmount) : '',
    startDate: project.startDate ?? '',
    targetCompletionDate: project.targetCompletionDate ?? '',
  };
}

type Draft = ReturnType<typeof emptyDraft>;

export function OverviewTab({ project }: { project: Project }) {
  const updateProject = useStore((s) => s.updateProject);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(project));

  useEffect(() => {
    setDraft(emptyDraft(project));
  }, [project]);

  function setField<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    try {
      await updateProject(project.id, {
        name: draft.name,
        description: draft.description,
        projectType: draft.projectType,
        priority: draft.priority,
        status: draft.status,
        sector: draft.sector,
        partnerName: draft.partnerName,
        projectLead: draft.projectLead || undefined,
        leadAllocation: draft.leadAllocation !== '' ? Number(draft.leadAllocation) : undefined,
        fundingSource: draft.fundingSource || undefined,
        fundingAmount: draft.fundingAmount !== '' ? Number(draft.fundingAmount) : undefined,
        startDate: draft.startDate || undefined,
        targetCompletionDate: draft.targetCompletionDate || undefined,
      });
      setIsEditing(false);
    } catch {
      // Store already toasts on error; keep edit mode open
    }
  }

  function handleCancel() {
    setDraft(emptyDraft(project));
    setIsEditing(false);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Summary</CardTitle>
          {isEditing ? (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={handleCancel}>Cancel</Button>
              <Button size="sm" onClick={handleSave}>Save</Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setIsEditing(true)}>
              <Pencil className="mr-1 h-4 w-4" />
              Edit
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {isEditing ? (
            <Textarea
              className="min-h-[96px]"
              value={draft.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="Project description"
            />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{project.description || 'No summary available.'}</p>
              {project.helpNeeded?.length ? (
                <div className="flex flex-wrap gap-2">
                  {project.helpNeeded.map((item) => (
                    <Badge key={item} variant="secondary">{labelize(item)}</Badge>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isEditing ? (
          <>
            <EditCard title="Project Name">
              <Input value={draft.name} onChange={(e) => setField('name', e.target.value)} />
            </EditCard>
            <EditCard title="Project Type">
              <Select value={draft.projectType} onValueChange={(v) => setField('projectType', v as Draft['projectType'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="xpress">Xpress</SelectItem>
                  <SelectItem value="light">Light</SelectItem>
                  <SelectItem value="full">Full</SelectItem>
                </SelectContent>
              </Select>
            </EditCard>
            <EditCard title="Priority">
              <Select value={draft.priority} onValueChange={(v) => setField('priority', v as Draft['priority'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </EditCard>
            <EditCard title="Status">
              <Select value={draft.status} onValueChange={(v) => setField('status', v as Draft['status'])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="paused">Paused</SelectItem>
                  <SelectItem value="pivoted">Pivoted</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </EditCard>
            <EditCard title="Sector">
              <Input value={draft.sector} onChange={(e) => setField('sector', e.target.value)} />
            </EditCard>
            <EditCard title="Partner">
              <Input value={draft.partnerName} onChange={(e) => setField('partnerName', e.target.value)} />
            </EditCard>
            <EditCard title="Lead">
              <Input value={draft.projectLead} onChange={(e) => setField('projectLead', e.target.value)} placeholder="Unassigned" />
            </EditCard>
            <EditCard title="Lead Allocation (%)">
              <Input
                type="number"
                min={0}
                max={100}
                value={draft.leadAllocation}
                onChange={(e) => setField('leadAllocation', e.target.value)}
                placeholder="Not set"
              />
            </EditCard>
            <EditCard title="Funding Source">
              <Input value={draft.fundingSource} onChange={(e) => setField('fundingSource', e.target.value)} placeholder="Not set" />
            </EditCard>
            <EditCard title="Funding Amount">
              <Input
                type="number"
                min={0}
                value={draft.fundingAmount}
                onChange={(e) => setField('fundingAmount', e.target.value)}
                placeholder="Not set"
              />
            </EditCard>
            <EditCard title="Start Date">
              <Input type="date" value={draft.startDate} onChange={(e) => setField('startDate', e.target.value)} />
            </EditCard>
            <EditCard title="Target Completion">
              <Input type="date" value={draft.targetCompletionDate} onChange={(e) => setField('targetCompletionDate', e.target.value)} />
            </EditCard>
          </>
        ) : (
          <>
            <InfoCard title="Project Type" value={labelize(project.projectType)} />
            <InfoCard title="Priority" value={labelize(project.priority)} />
            <InfoCard title="Status" value={labelize(project.status)} />
            <InfoCard title="Sector" value={labelize(project.sector)} />
            <InfoCard title="Funding Source" value={project.fundingSource ?? 'Not set'} />
            <InfoCard title="Funding Amount" value={typeof project.fundingAmount === 'number' ? formatCurrency(project.fundingAmount) : 'Not set'} />
            <InfoCard title="Lead" value={project.projectLead ?? 'Unassigned'} />
            <InfoCard title="Lead Allocation" value={typeof project.leadAllocation === 'number' ? `${project.leadAllocation}%` : 'Not set'} />
            <InfoCard title="Partner" value={project.partnerName} />
            <InfoCard title="Start Date" value={project.startDate ? formatDate(project.startDate) : 'Not set'} />
            <InfoCard title="Target Date" value={project.targetCompletionDate ? formatDate(project.targetCompletionDate) : 'Not set'} />
            <InfoCard title="Created" value={formatDate(project.createdAt)} />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Team</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {project.teamMembers.length > 0 ? project.teamMembers.map((member) => (
              <div key={member.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium">{member.name}</p>
                  <p className="text-sm text-muted-foreground">{member.role}</p>
                </div>
                <Badge variant="outline">{member.allocation}%</Badge>
              </div>
            )) : <p className="text-sm text-muted-foreground">No team members yet.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Stakeholders</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {project.stakeholders.length > 0 ? project.stakeholders.map((stakeholder) => (
              <div key={stakeholder.id} className="rounded-lg border p-3">
                <p className="font-medium">{stakeholder.name}</p>
                <p className="text-sm text-muted-foreground">{stakeholder.role}</p>
                {stakeholder.interest ? <p className="mt-1 text-sm text-muted-foreground">{stakeholder.interest}</p> : null}
              </div>
            )) : <p className="text-sm text-muted-foreground">No stakeholders captured yet.</p>}
          </CardContent>
        </Card>
      </div>

      <TRLHistory project={project} />
      <PreCompetitiveBoundaryEditor project={project} />
      <ImpactByProject projectId={project.id} />
    </div>
  );
}

function InfoCard({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>
        <p className="mt-2 text-sm font-medium">{value}</p>
      </CardContent>
    </Card>
  );
}

function EditCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>
        {children}
      </CardContent>
    </Card>
  );
}
