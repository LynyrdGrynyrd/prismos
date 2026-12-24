'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, ChevronDown, FileText } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form';
import { Textarea } from '@/shared/ui/textarea';
import { Button } from '@/shared/ui/button';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { isProductProject, PROCESS_VARIANT_LABELS, ProjectCanvasSchema, reviewedGate } from '@/modules/projects/model';
import type { ProjectCanvas } from '@/modules/projects/model';
import { labelize } from '@/shared/lib/format-utils';
import {
  FIELD_LABELS,
  getCanvasCompletionStatus,
  hasBriefRequirements,
  isBriefComplete,
  type RequiredField,
} from '@/modules/prism/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { cn } from '@/shared/lib/utils';
import { AutosaveNotice, TheirVersion } from './AutosaveNotice';
import { useAutosave } from './use-autosave';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProjectCanvasProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CANVAS_DEFAULT_VALUES = {
  productDescription: '',
  targetMarket: '',
  valueProposition: '',
  technicalApproach: '',
  competitiveLandscape: '',
} satisfies Record<keyof ProjectCanvas, string>;

const CANVAS_FIELDS: {
  name: keyof ProjectCanvas;
  label: string;
  placeholder: string;
}[] = [
  {
    name: 'productDescription',
    label: 'Product Description',
    placeholder: 'What is the product? What does it do?',
  },
  {
    name: 'targetMarket',
    label: 'Target Market',
    placeholder: 'Who is the customer? What unmet need does it address?',
  },
  {
    name: 'valueProposition',
    label: 'Value Proposition',
    placeholder: 'Why is this better than alternatives?',
  },
  {
    name: 'technicalApproach',
    label: 'Technical Approach',
    placeholder: 'What is the technology basis? What\u2019s the development path?',
  },
  {
    name: 'competitiveLandscape',
    label: 'Competitive Landscape',
    placeholder: 'Who are the key competitors? What is your competitive advantage?',
  },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProjectCanvas({ projectId }: ProjectCanvasProps) {
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const project = useStore((state) => state.prismProjects.find((candidate) => candidate.id === projectId));

  // Default open when content exists; lazy init so it doesn't re-collapse on re-render
  const [toggledOpen, setOpen] = useState(() => hasCanvasContent(project?.canvas));

  const form = useForm<ProjectCanvas>({
    resolver: zodResolver(ProjectCanvasSchema),
    defaultValues: { ...CANVAS_DEFAULT_VALUES, ...project?.canvas },
  });
  const { draft, clash, retrying, keepMine, takeTheirs } = useAutosave({
    projectId,
    field: 'canvas',
    form,
    empty: CANVAS_DEFAULT_VALUES,
    stored: project?.canvas,
  });
  const clashing = Object.keys(clash).length > 0;
  // A choice between two texts can't wait out of sight.
  const open = toggledOpen || clashing;

  // What the gate under review asks of the brief, as the Gate Reviews badge reads it: the last gate
  // passed asked for less.
  const gate = project ? reviewedGate(project) : null;
  const completionStatus = useMemo(() => {
    if (!project || gate === null) return null;
    return getCanvasCompletionStatus({ ...project, canvas: draft }, gate);
  }, [project, gate, draft]);
  const briefApplies = completionStatus !== null && hasBriefRequirements(completionStatus);

  const missingCanvasKeys = useMemo(() => {
    if (!completionStatus) return new Set<string>();
    return new Set(
      completionStatus.missing
        .filter((field): field is Extract<RequiredField, { source: 'canvas' }> => field.source === 'canvas')
        .map((field) => field.key),
    );
  }, [completionStatus]);

  const complete = completionStatus !== null && isBriefComplete(completionStatus);
  const missing = briefApplies ? completionStatus.missing.map((field) => FIELD_LABELS[field.key]).join(', ') : '';
  // A status line only where a gate asks for the brief; no line of helper text elsewhere (B-28).
  const statusLine = complete ? `Brief complete for Gate ${gate}` : missing && `Gate ${gate} needs: ${missing}.`;

  if (!project) return null;

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <SectionHeader title="Innovation Project Brief" className="mb-0 flex-1" />
          </div>

          {/* Read-only derived badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            {isProductProject(project) && (
              <Badge variant="outline" className="text-xs">
                {labelize(project.innovationType)}
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">
              {PROCESS_VARIANT_LABELS[project.processVariant]}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {project.sponsor}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {project.lead}
            </Badge>

            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 ml-1"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label="Toggle project brief"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </Button>
          </div>
        </div>

        {!open && statusLine && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {complete ? (
              <CheckCircle2 aria-hidden className="h-3.5 w-3.5 text-success" />
            ) : (
              <AlertCircle aria-hidden className="h-3.5 w-3.5 text-warning" />
            )}
            <span>{statusLine}</span>
          </p>
        )}
      </CardHeader>

      {open && (
        <CardContent className="flex flex-col gap-4 pt-0">
          <AutosaveNotice card="brief" clashing={clashing} retrying={retrying} />
          <Form {...form}>
            <form>
              {/* Read-only to a role without edit:projects (D-02). */}
              <fieldset disabled={!canEdit} className="min-w-0">
                {CANVAS_FIELDS.map((field, index) => (
                  <div key={field.name}>
                    {index > 0 && (
                      <div className="border-t border-border/50 my-4" />
                    )}

                    <FormField
                      control={form.control}
                      name={field.name}
                      render={({ field: rhfField }) => (
                        <FormItem>
                          <div className="flex items-center gap-2">
                            <FormLabel className="font-display italic text-sm text-foreground/80 tracking-normal">
                              {field.label}
                            </FormLabel>
                            {missingCanvasKeys.has(field.name) && (
                              <span
                                role="status"
                                className="inline-flex items-center gap-1 text-xs font-sans not-italic font-medium text-warning"
                              >
                                <AlertCircle aria-hidden className="h-3 w-3" />
                                Required for Gate {gate}
                              </span>
                            )}
                            {!missingCanvasKeys.has(field.name) && briefApplies && Boolean(rhfField.value?.trim()) && (
                              <span
                                role="status"
                                className="inline-flex items-center gap-1 text-xs font-sans not-italic font-medium text-success"
                              >
                                <CheckCircle2 aria-hidden className="h-3 w-3" />
                                Complete
                              </span>
                            )}
                          </div>
                          <div className={cn(clash[field.name] !== undefined && 'grid gap-3 sm:grid-cols-2')}>
                            <FormControl>
                              <Textarea
                                {...rhfField}
                                placeholder={field.placeholder}
                                rows={3}
                                className="mt-1 resize-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/50"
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
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />
                  </div>
                ))}
              </fieldset>
            </form>
          </Form>
        </CardContent>
      )}
    </Card>
  );
}

function hasCanvasContent(canvas?: Partial<ProjectCanvas>): boolean {
  return CANVAS_FIELDS.some((field) => Boolean(canvas?.[field.name]?.trim()));
}
