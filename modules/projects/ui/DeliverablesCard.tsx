'use client';

import { useState, type FormEvent } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import {
  DELIVERABLE_OWNER_MAX,
  DELIVERABLE_STATUS_LABELS,
  DELIVERABLE_TITLE_MAX,
  DELIVERABLE_URL_MAX,
  DELIVERABLES_MAX,
  DeliverableStatusSchema,
  getStageLabel,
  isSafeDeliverableUrl,
  stagesFor,
  type DeliverableStatus,
  type PrismProject,
  type ProjectDeliverable,
  type StageGateStage,
} from '@/modules/projects/model';
import { FieldError } from '@/shared/components/FieldError';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/components/status-tone';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';

const DELIVERABLE_TONE: Record<DeliverableStatus, StatusTone> = {
  draft: 'neutral',
  ready: 'warning',
  approved: 'success',
};

export function DeliverablesCard({ project }: { project: PrismProject }) {
  const updatePrismProject = useStore((s) => s.updatePrismProject);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [stage, setStage] = useState<StageGateStage>(project.stage);
  const [status, setStatus] = useState<DeliverableStatus>('draft');
  const [owner, setOwner] = useState('');
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({});

  const deliverables = project.deliverables ?? [];
  const stageOptions = stagesFor(project.processVariant);
  // Show current stage deliverables first while preserving order inside each group.
  const ordered = [
    ...deliverables.filter((d) => d.stage === project.stage),
    ...deliverables.filter((d) => d.stage !== project.stage),
  ];

  const resetForm = () => {
    setTitle('');
    setUrl('');
    setStage(project.stage);
    setStatus('draft');
    setOwner('');
    setErrors({});
    setAdding(false);
  };

  const handleAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();
    const trimmedOwner = owner.trim();
    const found: { title?: string; url?: string } = {};
    if (!trimmedTitle) found.title = 'Enter a deliverable title.';
    if (!trimmedUrl || !isSafeDeliverableUrl(trimmedUrl)) found.url = 'Enter an http:// or https:// URL.';
    setErrors(found);
    if (found.title || found.url) {
      document.getElementById(found.title ? 'deliverable-title' : 'deliverable-url')?.focus();
      return;
    }

    const entry: ProjectDeliverable = {
      id: newId(),
      stage,
      title: trimmedTitle,
      url: trimmedUrl,
      status,
      ...(trimmedOwner ? { owner: trimmedOwner } : {}),
      updatedAt: new Date().toISOString(),
    };
    updatePrismProject(project.id, { deliverables: [...deliverables, entry] });
    resetForm();
    toast.success('Deliverable added');
  };

  const handleStatusChange = (id: string, nextStatus: DeliverableStatus) => {
    const updatedAt = new Date().toISOString();
    const next = deliverables.map((item) => (item.id === id ? { ...item, status: nextStatus, updatedAt } : item));
    updatePrismProject(project.id, { deliverables: next });
  };

  const handleRemove = (id: string) => {
    const next = deliverables.filter((item) => item.id !== id);
    updatePrismProject(project.id, { deliverables: next.length > 0 ? next : undefined });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <SectionHeader title="Deliverables" className="mb-0" />
        {canEdit && !adding && deliverables.length < DELIVERABLES_MAX && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setStage(project.stage);
              setAdding(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
            Add link
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {adding && (
          <form onSubmit={handleAdd} data-editing className="grid gap-3 rounded-md border bg-muted/30 p-3 sm:grid-cols-2" noValidate>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deliverable-title">Title</Label>
              <Input
                id="deliverable-title"
                value={title}
                maxLength={DELIVERABLE_TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={errors.title !== undefined}
                aria-describedby={errors.title ? 'deliverable-title-error' : undefined}
              />
              {errors.title && <FieldError id="deliverable-title-error">{errors.title}</FieldError>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deliverable-url">URL</Label>
              <Input
                id="deliverable-url"
                type="url"
                placeholder="https://"
                value={url}
                maxLength={DELIVERABLE_URL_MAX}
                onChange={(e) => setUrl(e.target.value)}
                aria-invalid={errors.url !== undefined}
                aria-describedby={errors.url ? 'deliverable-url-error' : undefined}
              />
              {errors.url && <FieldError id="deliverable-url-error">{errors.url}</FieldError>}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deliverable-stage">Stage</Label>
              <Select
                value={stage}
                onValueChange={(value) => {
                  const found = stageOptions.find((option) => option === value);
                  if (found) setStage(found);
                }}
              >
                <SelectTrigger id="deliverable-stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {stageOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {getStageLabel(option, project.processVariant)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deliverable-status">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  const parsed = DeliverableStatusSchema.safeParse(value);
                  if (parsed.success) setStatus(parsed.data);
                }}
              >
                <SelectTrigger id="deliverable-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DeliverableStatusSchema.options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {DELIVERABLE_STATUS_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="deliverable-owner">Owner (optional)</Label>
              <Input
                id="deliverable-owner"
                value={owner}
                maxLength={DELIVERABLE_OWNER_MAX}
                onChange={(e) => setOwner(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" size="sm">Save link</Button>
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
            </div>
          </form>
        )}

        {ordered.length === 0 ? (
          <p className="text-sm text-muted-foreground">{NO_VALUE}</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {ordered.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary hover:underline wrap-anywhere"
                  >
                    <span className="truncate">{item.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {getStageLabel(item.stage, project.processVariant)} · Owner: {item.owner ?? NO_VALUE}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {canEdit ? (
                    <Select
                      value={item.status}
                      onValueChange={(value) => {
                        const parsed = DeliverableStatusSchema.safeParse(value);
                        if (parsed.success) handleStatusChange(item.id, parsed.data);
                      }}
                    >
                      <SelectTrigger aria-label={`Status for ${item.title}`} className="h-8 w-36 text-base md:text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DeliverableStatusSchema.options.map((option) => (
                          <SelectItem key={option} value={option}>
                            {DELIVERABLE_STATUS_LABELS[option]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <StatusBadge tone={DELIVERABLE_TONE[item.status]}>
                      {DELIVERABLE_STATUS_LABELS[item.status]}
                    </StatusBadge>
                  )}
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${item.title}`}
                      onClick={() => handleRemove(item.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
