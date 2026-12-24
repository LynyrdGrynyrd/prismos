'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, ChevronDown, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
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
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { isProductProject, PROCESS_VARIANT_LABELS, ProjectCanvasSchema } from '@/modules/projects/model';
import type { ProjectCanvas } from '@/modules/projects/model';
import { labelize } from '@/shared/lib/format-utils';
import { rebaseDraft } from '@/shared/lib/patch';
import {
  FIELD_LABELS,
  getCanvasCompletionStatus,
  hasBriefRequirements,
  type RequiredField,
} from '@/modules/prism/model';
import { SectionHeader } from '@/shared/components/SectionHeader';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProjectCanvasProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEBOUNCE_MS = 600;
const CHANGED_WHILE_TYPING = 'Someone else changed this brief while you were typing. Their version of the field is shown.';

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
  const { project, updatePrismProject } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((candidate) => candidate.id === projectId),
      updatePrismProject: state.updatePrismProject,
    })),
  );

  const canvas = project?.canvas ?? {};
  // Default open when content exists; lazy init so it doesn't re-collapse on re-render
  const [open, setOpen] = useState(() => hasCanvasContent(canvas));

  const form = useForm<ProjectCanvas>({
    resolver: zodResolver(ProjectCanvasSchema),
    defaultValues: normalizeCanvasValues(canvas),
  });

  const watchedCanvas = useWatch({
    control: form.control,
  });

  const normalizedCanvas = normalizeCanvasValues(watchedCanvas);

  const committedCanvasRef = useRef(normalizeCanvasValues(canvas));
  const pendingCanvasRef = useRef(normalizedCanvas);

  useEffect(() => {
    // The stored brief changed under the card: this card's own save, a refused one put back, or
    // another tab's. Saving the old text again would overwrite it.
    const stored = normalizeCanvasValues(project?.canvas);
    const { draft, clash } = rebaseDraft(pendingCanvasRef.current, committedCanvasRef.current, stored);
    committedCanvasRef.current = stored;
    if (!areCanvasValuesEqual(draft, pendingCanvasRef.current)) {
      pendingCanvasRef.current = draft;
      form.reset(draft);
    }
    if (clash) toast.error(CHANGED_WHILE_TYPING);
  }, [form, project?.canvas]);

  useEffect(() => {
    pendingCanvasRef.current = normalizedCanvas;
  }, [normalizedCanvas]);

  // Gate-driven completion status. Recomputed on canvas/gate changes only —
  // the validator returns same-reference results for unsupported / undefined
  // scopes so React.memo'd children won't re-render needlessly.
  const completionStatus = useMemo(() => {
    if (!project) return null;
    return getCanvasCompletionStatus(
      { ...project, canvas: normalizedCanvas },
      project.gateNumber,
    );
  }, [project, normalizedCanvas]);
  const briefApplies = completionStatus !== null && hasBriefRequirements(completionStatus);

  const missingCanvasKeys = useMemo(() => {
    if (!completionStatus) return new Set<string>();
    return new Set(
      completionStatus.missing
        .filter((field): field is Extract<RequiredField, { source: 'canvas' }> => field.source === 'canvas')
        .map((field) => field.key),
    );
  }, [completionStatus]);

  // A status line only where a gate asks for the brief; no line of helper text elsewhere (B-28).
  const ctaCopy = useMemo(() => {
    if (!project || !completionStatus || !hasBriefRequirements(completionStatus)) return null;
    if (completionStatus.complete) {
      return 'Project brief complete — ready for gate review.';
    }
    const missingLabels = completionStatus.missing.map((field) => FIELD_LABELS[field.key]).join(', ');
    return `Gate ${project.gateNumber} needs: ${missingLabels}.`;
  }, [project, completionStatus]);

  const flushPendingCanvas = useCallback((persistImmediately = false) => {
    const pendingCanvas = pendingCanvasRef.current;
    const committedCanvas = committedCanvasRef.current;

    if (areCanvasValuesEqual(pendingCanvas, committedCanvas)) {
      return;
    }

    committedCanvasRef.current = pendingCanvas;
    updatePrismProject(projectId, { canvas: pendingCanvas });

    if (persistImmediately) {
      flushQueuedPrismProjectWrites();
    }
  }, [projectId, updatePrismProject]);

  useEffect(() => {
    if (areCanvasValuesEqual(normalizedCanvas, committedCanvasRef.current)) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      flushPendingCanvas();
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [flushPendingCanvas, normalizedCanvas]);

  useEffect(() => {
    return () => {
      flushPendingCanvas(true);
    };
  }, [flushPendingCanvas]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePageHide = () => {
      flushPendingCanvas(true);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingCanvas(true);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushPendingCanvas]);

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

        {!open && briefApplies && ctaCopy && (
          <p className="flex items-center gap-1.5 text-xs italic text-muted-foreground">
            {briefApplies && (completionStatus.complete ? (
              <CheckCircle2 aria-hidden className="h-3.5 w-3.5 text-success" />
            ) : (
              <AlertCircle aria-hidden className="h-3.5 w-3.5 text-warning" />
            ))}
            <span>{ctaCopy}</span>
          </p>
        )}
      </CardHeader>

      {open && (
        <CardContent className="pt-0">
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
                                Required for Gate {project.gateNumber}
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
                          <FormControl>
                            <Textarea
                              {...rhfField}
                              placeholder={field.placeholder}
                              rows={3}
                              className="mt-1 resize-none border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/50"
                            />
                          </FormControl>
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

function normalizeCanvasValues(canvas?: Partial<ProjectCanvas>): ProjectCanvas {
  return {
    ...CANVAS_DEFAULT_VALUES,
    ...canvas,
  };
}

function areCanvasValuesEqual(left: ProjectCanvas, right: ProjectCanvas): boolean {
  return CANVAS_FIELDS.every((field) => left[field.name] === right[field.name]);
}

function hasCanvasContent(canvas?: Partial<ProjectCanvas>): boolean {
  return CANVAS_FIELDS.some((field) => Boolean(canvas?.[field.name]?.trim()));
}
