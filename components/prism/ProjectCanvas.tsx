'use client';

import { useEffect, useRef, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, FileText } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';
import { ProjectCanvasSchema } from '@/types/prism-project';
import type { ProjectCanvas } from '@/types/prism-project';
import { labelize } from '@/lib/format-utils';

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
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );
  const updatePrismProject = useStore((state) => state.updatePrismProject);

  const canvas = project?.canvas ?? {};

  const hasContent = useMemo(
    () => CANVAS_FIELDS.some((f) => Boolean(canvas[f.name]?.trim())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      canvas.productDescription,
      canvas.targetMarket,
      canvas.valueProposition,
      canvas.technicalApproach,
      canvas.competitiveLandscape,
    ],
  );

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Default open when content exists; lazy init so it doesn't re-collapse on re-render
  const [open, setOpen] = useState(() => hasContent);

  const form = useForm<ProjectCanvas>({
    resolver: zodResolver(ProjectCanvasSchema),
    defaultValues: {
      productDescription: canvas.productDescription ?? '',
      targetMarket: canvas.targetMarket ?? '',
      valueProposition: canvas.valueProposition ?? '',
      technicalApproach: canvas.technicalApproach ?? '',
      competitiveLandscape: canvas.competitiveLandscape ?? '',
    },
  });

  // Sync external store changes (e.g. undo, initial load) back into form
  useEffect(() => {
    form.reset({
      productDescription: canvas.productDescription ?? '',
      targetMarket: canvas.targetMarket ?? '',
      valueProposition: canvas.valueProposition ?? '',
      technicalApproach: canvas.technicalApproach ?? '',
      competitiveLandscape: canvas.competitiveLandscape ?? '',
    });
    // Only re-sync when project canvas reference changes, not on every form render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.canvas]);

  function scheduleAutoSave(values: ProjectCanvas) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      updatePrismProject(projectId, { canvas: values });
    }, DEBOUNCE_MS);
  }

  if (!project) return null;

  return (
    <Card className="bg-[#fafaf8] dark:bg-slate-900/50 border shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Innovation Project Brief
            </CardTitle>
          </div>

          {/* Read-only derived badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="text-xs">
              {labelize(project.innovationType)}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {labelize(project.processVariant)}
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

        {/* Collapsed CTA — shown only when closed and no content */}
        {!open && !hasContent && (
          <p className="mt-1 text-xs text-muted-foreground italic">
            Complete your project brief to improve AI-PRISM scoring accuracy.
          </p>
        )}
      </CardHeader>

      {open && (
        <CardContent className="pt-0">
          <Form {...form}>
            <form
              onChange={form.handleSubmit(scheduleAutoSave, () => {
                scheduleAutoSave(form.getValues());
              })}
              className="space-y-0"
            >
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
                        <FormLabel className="font-['Playfair_Display',serif] italic text-sm text-foreground/80 tracking-normal">
                          {field.label}
                          {field.name === 'competitiveLandscape' && (
                            <span className="ml-1.5 text-[10px] font-sans not-italic text-amber-600 dark:text-amber-400 font-medium">
                              Required for MA3 + PA3 scoring
                            </span>
                          )}
                        </FormLabel>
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
            </form>
          </Form>
        </CardContent>
      )}
    </Card>
  );
}
