'use client';

import { useState } from 'react';
import { ClipboardCopy, Check, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { generatePrismPrompt, copyToClipboard, PRISM_PROMPT_VERSION } from '@/modules/prism/model/prompt-generator';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import type { PrismProject } from '@/modules/projects/model';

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

  const prompt = generatePrismPrompt(project);
  const showWarning = isCanvasMostlyEmpty(project);

  async function handleCopy() {
    const success = await copyToClipboard(prompt);
    if (success) {
      // Keep the copy, so a run pasted from it shows exactly what it answered (P-05).
      if (evaluationId && !recordPrismPrompt(project.id, evaluationId, prompt)) {
        toast.error('Copied, but too long to keep with the AI runs (over 60,000 characters).');
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[640px] p-0 gap-0 overflow-hidden bg-[#0d1f35] border-slate-700" aria-describedby={undefined}>
        <DialogHeader className="sr-only">
          <DialogTitle>AI Prompt Generator</DialogTitle>
        </DialogHeader>

        {/* Terminal header bar */}
        <div className="bg-[#0a1628] px-4 py-2 flex items-center justify-between gap-2 border-b border-slate-700/50">
          <span className="text-xs uppercase tracking-widest text-slate-500 font-mono">
            &gt;_ PRISM PROMPT {PRISM_PROMPT_VERSION}
          </span>
          <Button
            size="sm"
            onClick={handleCopy}
            className="bg-amber-500 text-[#0d1f35] hover:bg-amber-400 h-7 px-3 text-xs font-mono font-semibold gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <ClipboardCopy className="h-3.5 w-3.5" />
                Copy to Clipboard
              </>
            )}
          </Button>
        </div>

        {/* Incomplete canvas warning */}
        {showWarning && (
          <div className="flex items-start gap-2 bg-yellow-900/30 border-b border-yellow-700/40 px-4 py-2.5 text-yellow-300 text-xs font-mono">
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-yellow-400" />
            <span>
              Project brief is incomplete — AI results may be less accurate. Fill it in on the
              project detail page.
            </span>
          </div>
        )}

        {/* Prompt body */}
        <div className="font-mono text-sm text-amber-400 leading-relaxed p-4 max-h-[60vh] overflow-auto whitespace-pre-wrap">
          {prompt}
        </div>
      </DialogContent>
    </Dialog>
  );
}
