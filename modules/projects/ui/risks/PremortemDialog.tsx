'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { FieldError } from '@/shared/components/FieldError';
import { Term } from '@/shared/components/Term';
import { useUnloadWarning } from '@/shared/hooks/use-unload-warning';
import { labelize } from '@/shared/lib/format-utils';
import { linesOf } from '@/shared/lib/lines';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { focusFirstError } from '@/modules/gates/ui/focus-first-error';
import { RiskCategorySchema, type RiskCategory, type RiskFields, type RiskLevel } from '@/modules/projects/model';
import { LevelChoice } from './LevelChoice';

/** A reason the team gave, as it is being rated. */
interface Reason {
  title: string;
  category: RiskCategory;
  likelihood?: RiskLevel;
  impact?: RiskLevel;
}

const LEVELS = ['likelihood', 'impact'] as const;

/**
 * A premortem: one person types why the project failed, as the team reads out what each wrote, then
 * every reason kept is rated and joins the risk register. `onAdd` settles once the save has its
 * answer; the card takes the dialog away only when the risks are stored, so a refused save loses nothing.
 *
 * @see Klein, G. (2007). "Performing a Project Premortem." Harvard Business Review, 85(9), 18–19.
 */
export function PremortemDialog({ onAdd, onClose }: { onAdd: (risks: RiskFields[]) => Promise<void>; onClose: () => void }) {
  const id = useId();
  const [text, setText] = useState('');
  /** The reasons being rated; null while they are being typed. */
  const [reasons, setReasons] = useState<Reason[] | null>(null);
  /** Ratings given before a step back, by the reason's text. */
  const [rated, setRated] = useState<Reason[]>([]);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);

  const dirty = reasons !== null || text.trim() !== '';
  useUnloadWarning(dirty);

  // The button that opened this step is gone: focus goes to the first thing to rate.
  const rating = reasons !== null;
  useEffect(() => {
    if (rating) form.current?.querySelector<HTMLElement>('[role="group"] button')?.focus();
  }, [rating]);

  const next = (event: FormEvent) => {
    event.preventDefault();
    const titles = [...new Set(linesOf(text))];
    setTried(titles.length === 0);
    if (titles.length === 0) {
      requestAnimationFrame(() => focusFirstError(form.current));
      return;
    }
    setReasons(titles.map((title) => rated.find((reason) => reason.title === title) ?? { title, category: 'other' }));
  };

  const back = () => {
    setRated(reasons ?? []);
    setText((reasons ?? []).map((reason) => reason.title).join('\n'));
    setReasons(null);
    setTried(false);
  };

  const rate = (title: string, change: Partial<Reason>) =>
    setReasons((current) => current && current.map((reason) => (reason.title === title ? { ...reason, ...change } : reason)));

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || !reasons) return;
    const risks = reasons.flatMap(({ title, category, likelihood, impact }) => (likelihood && impact ? [{ title, category, likelihood, impact }] : []));
    if (risks.length < reasons.length) {
      setTried(true);
      requestAnimationFrame(() => focusFirstError(form.current));
      return;
    }
    setSaving(true);
    await onAdd(risks);
    setSaving(false);
  };

  const close = () => (dirty ? setConfirmingDiscard(true) : onClose());

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && close()}>
        <DialogContent
          ref={content}
          className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
          aria-describedby={undefined}
          onInteractOutside={(event) => {
            if (dirty) event.preventDefault();
          }}
        >
          <DialogHeader className="flex-row items-center gap-2 space-y-0">
            <DialogTitle>Premortem</DialogTitle>
            <Term id="Premortem" icon />
          </DialogHeader>

          {reasons === null ? (
            <form ref={form} noValidate onSubmit={next} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-reasons`}>The project has failed. Why? One reason per line</Label>
                <Textarea
                  id={`${id}-reasons`}
                  autoFocus
                  rows={8}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  aria-invalid={tried}
                  aria-describedby={tried ? `${id}-reasons-error` : undefined}
                />
                {tried && <FieldError id={`${id}-reasons-error`}>Enter a reason</FieldError>}
              </div>
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" onClick={close}>Cancel</Button>
                <Button type="submit">Next</Button>
              </DialogFooter>
            </form>
          ) : (
            <form ref={form} noValidate onSubmit={(event) => void add(event)} className="flex flex-col gap-4">
              <ul className="flex flex-col divide-y">
                {reasons.map((reason, index) => (
                  <li key={reason.title} className="flex flex-col gap-2 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 break-words font-medium">{reason.title}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8"
                        aria-label={`Remove ${reason.title}`}
                        onClick={() => {
                          setReasons(reasons.filter((other) => other.title !== reason.title));
                          // Its button goes with it.
                          content.current?.focus();
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-medium" aria-hidden="true">Category</span>
                        <Select value={reason.category} onValueChange={(category) => rate(reason.title, { category: RiskCategorySchema.parse(category) })}>
                          <SelectTrigger aria-label={`Category of ${reason.title}`} className="h-8 w-40 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {RiskCategorySchema.options.map((category) => (
                              <SelectItem key={category} value={category}>{labelize(category)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {LEVELS.map((name) => {
                        const missed = tried && reason[name] === undefined;
                        const errorId = `${id}-${index}-${name}`;
                        return (
                          <div key={name} className="flex flex-col gap-1.5">
                            <span className="text-xs font-medium" aria-hidden="true">{labelize(name)}</span>
                            <LevelChoice
                              label={`${labelize(name)} of ${reason.title}`}
                              value={reason[name]}
                              onChange={(level) => rate(reason.title, { [name]: level })}
                              errorId={missed ? errorId : undefined}
                            />
                            {missed && <FieldError id={errorId}>{name === 'likelihood' ? 'Pick a likelihood' : 'Pick an impact'}</FieldError>}
                          </div>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
              <DialogFooter className="gap-2 sm:space-x-0">
                <Button type="button" variant="outline" onClick={back}>Back</Button>
                <Button type="submit" disabled={saving || reasons.length === 0}>
                  Add {reasons.length} {reasons.length === 1 ? 'risk' : 'risks'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Discard this premortem?"
        onDiscard={onClose}
        returnFocus={() => content.current?.focus()}
      />
    </>
  );
}
