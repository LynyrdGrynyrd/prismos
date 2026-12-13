'use client';

import { useState } from 'react';
import { Check, ClipboardCopy, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { generateStage1Prompt } from '@/modules/prism/model/prompt-pack';
import { STAGE1_PASTED_MAX, STAGE1_REVIEWED_MAX, STAGE1_STEPS, type PrismProject, type Stage1Finding, type Stage1Step } from '@/modules/projects/model';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';

const EMPTY_FINDING: Stage1Finding = { pasted: '', reviewed: '', reviewedAt: null };

/**
 * Cooper and Brem's Stage 1 tasks as steps (P-06): copy a step's prompt, paste the AI's answer,
 * edit it into the team's findings and tick them reviewed. A step's prompt unlocks only when every
 * earlier step is reviewed, as their agent "pauses and awaits the team's review".
 *
 * @see Cooper, R.G. & Brem, A.M. (2026). "Stage-Gate Agentic." Product Development Institute, Table 1.
 */
export function Stage1ResearchPanel({ project, evaluationId }: { project: PrismProject; evaluationId: string }) {
  const saveStage1Finding = useStore((state) => state.saveStage1Finding);
  const [copiedStep, setCopiedStep] = useState<string | null>(null);
  const research = project.prismEvaluations.find((evaluation) => evaluation.id === evaluationId)?.stage1;

  // No maxLength on the fields: the browser would cut a long paste silently. The save refuses it instead.
  function save(step: Stage1Step, finding: Stage1Finding) {
    if (!saveStage1Finding(project.id, evaluationId, step.id, finding)) {
      toast.error(
        `${step.label} not saved: an AI answer takes up to ${STAGE1_PASTED_MAX.toLocaleString('en-US')} characters, reviewed findings up to ${STAGE1_REVIEWED_MAX.toLocaleString('en-US')}.`,
      );
    }
  }

  async function copy(step: Stage1Step) {
    if (await copyToClipboard(generateStage1Prompt(project, step))) {
      setCopiedStep(step.id);
      setTimeout(() => setCopiedStep(null), 2000);
    }
  }

  return (
    <ol className="flex flex-col gap-3" aria-label="Stage 1 research steps">
      {STAGE1_STEPS.map((step, index) => {
        const finding = research?.[step.id] ?? EMPTY_FINDING;
        const locked = STAGE1_STEPS.slice(0, index).some((earlier) => !research?.[earlier.id]?.reviewedAt);
        const reviewed = finding.reviewedAt !== null;
        const id = `stage1-${step.id}`;
        return (
          <li key={step.id} className="flex flex-col gap-2 rounded-md border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">
                {index + 1}. {step.label}
              </h3>
              {locked && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Locked
                </span>
              )}
              {!locked && reviewed && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Reviewed
                </span>
              )}
              <Button
                size="sm"
                variant="outline"
                className="ml-auto gap-1.5"
                disabled={locked}
                aria-label={`${copiedStep === step.id ? 'Copied' : 'Copy prompt'}: ${step.label}`}
                onClick={() => void copy(step)}
              >
                {copiedStep === step.id ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedStep === step.id ? 'Copied' : 'Copy prompt'}
              </Button>
            </div>
            <Label htmlFor={`${id}-pasted`}>AI answer</Label>
            <Textarea
              id={`${id}-pasted`}
              rows={3}
              disabled={locked}
              value={finding.pasted}
              onChange={(event) => save(step, { ...finding, pasted: event.target.value })}
            />
            <Label htmlFor={`${id}-reviewed`}>Reviewed findings</Label>
            <Textarea
              id={`${id}-reviewed`}
              rows={3}
              disabled={locked}
              value={finding.reviewed}
              // An edit to ticked findings is the team's review too; emptying them takes the tick off.
              onChange={(event) =>
                save(step, {
                  ...finding,
                  reviewed: event.target.value,
                  reviewedAt: reviewed && event.target.value.trim() ? new Date().toISOString() : null,
                })
              }
            />
            <div className="flex items-center gap-2">
              <Checkbox
                id={`${id}-ticked`}
                checked={reviewed}
                disabled={locked || !finding.reviewed.trim()}
                onCheckedChange={(checked) =>
                  save(step, { ...finding, reviewedAt: checked === true ? new Date().toISOString() : null })
                }
              />
              <Label htmlFor={`${id}-ticked`}>Reviewed by the team</Label>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
