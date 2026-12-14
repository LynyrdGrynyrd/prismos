'use client';

import { useRef, useState } from 'react';
import { ClipboardCopy, Check, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { Stage1ResearchPanel } from './Stage1ResearchPanel';
import { generatePrismPrompt, PRISM_PROMPT_VERSION } from '@/modules/prism/model/prompt-generator';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { PROMPT_RECORD_MAX, type PrismProject } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Canvas completeness check
// ---------------------------------------------------------------------------

function isCanvasMostlyEmpty(project: PrismProject): boolean {
  const c = project.canvas;
  if (!c) return true;
  const fields = [
    c.productDescription,
    c.targetMarket,
    c.valueProposition,
    c.technicalApproach,
    c.competitiveLandscape,
  ];
  const filled = fields.filter((f) => f && f.trim().length > 0).length;
  return filled < 2;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PromptGeneratorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: PrismProject;
  /** The evaluation a copy is kept on (P-05); null before the project has one. */
  evaluationId: string | null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PromptGeneratorModal({ open, onOpenChange, project, evaluationId }: PromptGeneratorModalProps) {
  const [copied, setCopied] = useState(false);
  const recordPrismPrompt = useStore((s) => s.recordPrismPrompt);
  // Mounted only while open and opened from a plain button: Radix would return focus to <body> (B-10).
  const opener = useRef<HTMLElement | null>(null);

  const prompt = generatePrismPrompt(project);
  const showWarning = isCanvasMostlyEmpty(project);

  async function handleCopy() {
    const success = await copyToClipboard(prompt);
    if (success) {
      // Keep the copy, so a run pasted from it shows exactly what it answered (P-05).
      if (evaluationId && !recordPrismPrompt(project.id, evaluationId, prompt)) {
        toast.error(`Copied, but too long to keep with the AI runs (over ${PROMPT_RECORD_MAX.toLocaleString('en-US')} characters).`);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-[720px] gap-3"
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          if (!opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>AI Prompt Generator</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue="prism" className="flex flex-col gap-3">
          <TabsList>
            <TabsTrigger value="prism">PRISM score</TabsTrigger>
            <TabsTrigger value="stage1" disabled={evaluationId === null}>
              Stage 1 research
            </TabsTrigger>
          </TabsList>
          <TabsContent value="prism" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                PRISM PROMPT {PRISM_PROMPT_VERSION}
              </span>
              <Button size="sm" onClick={handleCopy} className="gap-1.5">
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy to Clipboard
                  </>
                )}
              </Button>
            </div>
            {showWarning && (
              <div className="flex items-start gap-2 rounded-md border border-amber-600/40 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Project brief is incomplete — AI results may be less accurate. Fill it in on the
                  project detail page.
                </span>
              </div>
            )}
            {/* Focusable, so the keyboard can scroll the prompt (B-11). */}
            <div
              role="region"
              aria-label="Prompt text"
              tabIndex={0}
              className="max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-md border bg-muted p-3 font-mono text-sm leading-relaxed text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {prompt}
            </div>
          </TabsContent>
          {evaluationId !== null && (
            <TabsContent value="stage1" className="max-h-[65vh] overflow-y-auto pr-1">
              <Stage1ResearchPanel project={project} evaluationId={evaluationId} />
            </TabsContent>
          )}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
