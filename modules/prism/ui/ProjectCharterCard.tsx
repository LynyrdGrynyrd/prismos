'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useShallow } from 'zustand/shallow';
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
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { ProjectCharterSchema } from '@/modules/projects/model';
import type { ProjectCharter } from '@/modules/projects/model';
import { downloadCharterHtml } from '@/modules/projects/ui/download-charter';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { rebaseDraft } from '@/shared/lib/patch';

interface Props {
  projectId: string;
}

const DEBOUNCE_MS = 600;

const CHARTER_DEFAULTS: ProjectCharter = {
  marketProblem: '',
  targetSegment: '',
  proposedSolution: '',
  valueProposition: '',
  estimatedResources: '',
  pathToMarket: '',
  hseNotes: '',
};

const FIELDS: { name: keyof ProjectCharter; label: string; placeholder: string }[] = [
  { name: 'marketProblem',      label: 'Market Problem',       placeholder: 'What unmet need does this address? Who feels the pain?' },
  { name: 'targetSegment',      label: 'Target Segment',       placeholder: 'Who is the customer? What is the addressable market size?' },
  { name: 'proposedSolution',   label: 'Proposed Solution',    placeholder: 'What is being built? Key capabilities?' },
  { name: 'valueProposition',   label: 'Value Proposition',    placeholder: 'Why this beats alternatives. Quantified if possible.' },
  { name: 'estimatedResources', label: 'Estimated Resources',  placeholder: 'Budget, FTEs, timeline by phase.' },
  { name: 'pathToMarket',       label: 'Path to Market',       placeholder: 'Distribution, partnerships, channel strategy.' },
  { name: 'hseNotes',            label: 'Health, Safety & Environmental Notes', placeholder: 'Regulatory, compliance, sustainability considerations.' },
];

function normalize(charter?: Partial<ProjectCharter>): ProjectCharter {
  return { ...CHARTER_DEFAULTS, ...charter };
}

function equals(a: ProjectCharter, b: ProjectCharter): boolean {
  return FIELDS.every((f) => a[f.name] === b[f.name]);
}

function hasContent(charter?: Partial<ProjectCharter>): boolean {
  return FIELDS.some((f) => Boolean(charter?.[f.name]?.trim()));
}

export function ProjectCharterCard({ projectId }: Props) {
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const { project, updatePrismProject } = useStore(
    useShallow((state) => ({
      project: state.prismProjects.find((p) => p.id === projectId),
      updatePrismProject: state.updatePrismProject,
    })),
  );

  const charter = project?.charter ?? {};
  const [open, setOpen] = useState(() => hasContent(charter));

  const form = useForm<ProjectCharter>({
    resolver: zodResolver(ProjectCharterSchema),
    defaultValues: normalize(charter),
  });

  const watched = useWatch({ control: form.control });
  const normalizedWatched = normalize(watched);

  const committedRef = useRef(normalize(charter));
  const pendingRef = useRef(normalizedWatched);

  useEffect(() => {
    // As in ProjectCanvas: the text on screen follows the stored charter, except where it was typed over since.
    const stored = normalize(project?.charter);
    const { draft, clash } = rebaseDraft(pendingRef.current, committedRef.current, stored);
    committedRef.current = stored;
    if (!equals(draft, pendingRef.current)) {
      pendingRef.current = draft;
      form.reset(draft);
    }
    if (clash) toast.error('Someone else changed this charter while you were typing. Their version of the field is shown.');
  }, [form, project?.charter]);

  useEffect(() => {
    pendingRef.current = normalizedWatched;
  }, [normalizedWatched]);

  const flush = useCallback((immediate = false) => {
    const pending = pendingRef.current;
    if (equals(pending, committedRef.current)) return;
    committedRef.current = pending;
    updatePrismProject(projectId, { charter: pending });
    if (immediate) flushQueuedPrismProjectWrites();
  }, [projectId, updatePrismProject]);

  useEffect(() => {
    if (equals(normalizedWatched, committedRef.current)) return;
    const id = window.setTimeout(() => flush(), DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [flush, normalizedWatched]);

  useEffect(() => () => flush(true), [flush]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPageHide = () => flush(true);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flush]);

  if (!project) return null;

  const handleDownload = () => {
    flush(true);
    downloadCharterHtml({ ...project, charter: pendingRef.current });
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
        <CardContent className="pt-0">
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
                        <FormControl>
                          <Textarea
                            {...rhfField}
                            rows={3}
                            placeholder={field.placeholder}
                            className="resize-none text-sm"
                          />
                        </FormControl>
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
