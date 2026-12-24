'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, Download, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/shared/ui/form';
import { Textarea } from '@/shared/ui/textarea';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { ProjectCharterSchema } from '@/modules/projects/model';
import type { ProjectCharter } from '@/modules/projects/model';
import { downloadCharterHtml } from '@/modules/projects/ui/download-charter';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { cn } from '@/shared/lib/utils';
import { AutosaveNotice, TheirVersion } from './AutosaveNotice';
import { useAutosave } from './use-autosave';

interface Props {
  projectId: string;
  /** Whether it starts open; by default, once it has content. */
  defaultOpen?: boolean;
}

const CHARTER_DEFAULTS = {
  marketProblem: '',
  targetSegment: '',
  proposedSolution: '',
  valueProposition: '',
  estimatedResources: '',
  pathToMarket: '',
  hseNotes: '',
} satisfies Record<keyof ProjectCharter, string>;

const FIELDS: { name: keyof ProjectCharter; label: string; placeholder: string }[] = [
  { name: 'marketProblem',      label: 'Market Problem',       placeholder: 'What unmet need does this address? Who feels the pain?' },
  { name: 'targetSegment',      label: 'Target Segment',       placeholder: 'Who is the customer? What is the addressable market size?' },
  { name: 'proposedSolution',   label: 'Proposed Solution',    placeholder: 'What is being built? Key capabilities?' },
  { name: 'valueProposition',   label: 'Value Proposition',    placeholder: 'Why this beats alternatives. Quantified if possible.' },
  { name: 'estimatedResources', label: 'Estimated Resources',  placeholder: 'Budget, FTEs, timeline by phase.' },
  { name: 'pathToMarket',       label: 'Path to Market',       placeholder: 'Distribution, partnerships, channel strategy.' },
  { name: 'hseNotes',            label: 'Health, Safety & Environmental Notes', placeholder: 'Regulatory, compliance, sustainability considerations.' },
];

function hasContent(charter?: Partial<ProjectCharter>): boolean {
  return FIELDS.some((f) => Boolean(charter?.[f.name]?.trim()));
}

export function ProjectCharterCard({ projectId, defaultOpen }: Props) {
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const project = useStore((state) => state.prismProjects.find((p) => p.id === projectId));

  const [toggledOpen, setOpen] = useState(() => defaultOpen ?? hasContent(project?.charter));

  const form = useForm<ProjectCharter>({
    resolver: zodResolver(ProjectCharterSchema),
    defaultValues: { ...CHARTER_DEFAULTS, ...project?.charter },
  });
  const { draft, clash, retrying, keepMine, takeTheirs, flush } = useAutosave({
    projectId,
    field: 'charter',
    form,
    empty: CHARTER_DEFAULTS,
    stored: project?.charter,
  });
  const clashing = Object.keys(clash).length > 0;
  // A choice between two texts can't wait out of sight.
  const open = toggledOpen || clashing;

  if (!project) return null;

  const handleDownload = () => {
    flush();
    downloadCharterHtml({ ...project, charter: draft });
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <SectionHeader title="Project Charter (PDMA Investment Case)" className="mb-0 flex-1" />
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={handleDownload}
            >
              <Download className="mr-1 h-3 w-3" aria-hidden="true" />
              Download HTML
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Toggle project charter"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </Button>
          </div>
        </div>
      </CardHeader>

      {open && (
        <CardContent className="flex flex-col gap-4 pt-0">
          <AutosaveNotice card="charter" clashing={clashing} retrying={retrying} />
          <Form {...form}>
            <form>
              {/* Read-only to a role without edit:projects (D-02); Download stays open. */}
              <fieldset disabled={!canEdit} className="min-w-0 space-y-4">
                {FIELDS.map((field) => (
                  <FormField
                    key={field.name}
                    control={form.control}
                    name={field.name}
                    render={({ field: rhfField }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {field.label}
                        </FormLabel>
                        <div className={cn(clash[field.name] !== undefined && 'grid gap-3 sm:grid-cols-2')}>
                          <FormControl>
                            <Textarea
                              {...rhfField}
                              rows={3}
                              placeholder={field.placeholder}
                              className="resize-none text-sm"
                            />
                          </FormControl>
                          {clash[field.name] !== undefined && (
                            <TheirVersion
                              label={field.label}
                              text={clash[field.name]!}
                              onKeepMine={() => keepMine(field.name)}
                              onUseTheirs={() => takeTheirs(field.name)}
                            />
                          )}
                        </div>
                      </FormItem>
                    )}
                  />
                ))}
              </fieldset>
            </form>
          </Form>
        </CardContent>
      )}
    </Card>
  );
}
