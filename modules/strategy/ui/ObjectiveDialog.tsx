'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import type { Objective } from '@/modules/strategy/model';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import {
  ObjectiveFormSchema,
  emptyKeyResult,
  keyResultsFrom,
  objectiveFields,
  type ObjectiveFormValues,
} from './objective-form';

const NUMBER_FIELDS = [
  { name: 'baseline', label: 'Baseline' },
  { name: 'target', label: 'Target' },
  { name: 'current', label: 'Current' },
] as const;

/**
 * Adds an objective, or edits one, with its key results (S-06). The trigger opens it, and focus
 * returns there when it closes. Closing it with changes unsaved (Escape, Cancel, the close button)
 * asks first (A-33).
 */
export function ObjectiveDialog({ objective, trigger }: { objective?: Objective; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  const addObjective = useStore((s) => s.addObjective);
  const updateObjective = useStore((s) => s.updateObjective);
  // One save per opening: a second click lands while the first is still validating.
  const saved = useRef(false);

  const form = useForm<ObjectiveFormValues>({
    resolver: zodResolver(ObjectiveFormSchema),
    defaultValues: objectiveFields(objective),
  });
  const keyResults = useFieldArray({ control: form.control, name: 'keyResults', keyName: 'fieldKey' });
  // Read during render: React Hook Form tracks isDirty only once it has been read.
  const { isDirty } = form.formState;
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const discarding = useRef(false);
  // Where focus was when the question opened, to go back to on "Keep editing".
  const editingAt = useRef<HTMLElement | null>(null);

  const changeOpen = (next: boolean) => {
    if (next) {
      form.reset(objectiveFields(objective));
      saved.current = false;
    } else if (isDirty) {
      editingAt.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirmDiscard(true);
      return;
    }
    setOpen(next);
  };

  const save = (values: ObjectiveFormValues) => {
    if (saved.current) return;
    const fields = { title: values.title.trim(), owner: values.owner.trim(), period: values.period.trim() };
    // Titles name objectives everywhere (the project's toggles, the coverage card), so each is used once.
    const taken = useStore
      .getState()
      .objectives.some((other) => other.id !== objective?.id && other.title.toLowerCase() === fields.title.toLowerCase());
    if (taken) {
      form.setError('title', { message: 'Another objective has this title' });
      return;
    }
    saved.current = true;
    if (objective) {
      // Nothing changed: close without a write, as the other settings forms do.
      if (!isDirty) {
        setOpen(false);
        return;
      }
      updateObjective(objective.id, (draft) => {
        Object.assign(draft, fields);
        draft.keyResults = keyResultsFrom(values);
      });
      toast.success('Objective saved');
    } else {
      const { objectives, prismPortfolio } = useStore.getState();
      const now = new Date().toISOString();
      addObjective({
        id: crypto.randomUUID(),
        portfolioId: prismPortfolio?.id ?? 'default',
        ...fields,
        sortOrder: Math.max(-1, ...objectives.map((o) => o.sortOrder)) + 1,
        keyResults: keyResultsFrom(values),
        createdAt: now,
        updatedAt: now,
      });
      toast.success('Objective added');
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      {/* A held Enter repeats once the dialog closes and focus is back here; it must not reopen it. */}
      <DialogTrigger
        asChild
        onKeyDown={(event) => {
          if (event.repeat) event.preventDefault();
        }}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{objective ? 'Edit Objective' : 'New Objective'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form noValidate className="flex flex-col gap-4" onSubmit={(event) => void form.handleSubmit(save)(event)}>
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Title <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input required {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="owner"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Owner</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="period"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            {keyResults.fields.map((kr, index) => (
              <div
                key={kr.fieldKey}
                role="group"
                aria-labelledby={`key-result-${kr.fieldKey}`}
                className="flex flex-col gap-3 rounded-md border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span id={`key-result-${kr.fieldKey}`} className="text-sm font-semibold">
                    Key result {index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove key result ${index + 1}`}
                    onClick={() => keyResults.remove(index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
                <FormField
                  control={form.control}
                  name={`keyResults.${index}.title`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Title <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input required {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <FormField
                    control={form.control}
                    name={`keyResults.${index}.unit`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  {NUMBER_FIELDS.map(({ name, label }) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={`keyResults.${index}.${name}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{label}</FormLabel>
                          <FormControl>
                            <Input inputMode="decimal" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                  <FormField
                    control={form.control}
                    name={`keyResults.${index}.dueDate`}
                    render={({ field }) => (
                      <FormItem className="col-span-2 sm:col-span-1">
                        <FormLabel>Due</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            ))}

            <Button type="button" variant="outline" className="self-start" onClick={() => keyResults.append(emptyKeyResult())}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Key Result
            </Button>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => changeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{objective ? 'Save' : 'Add Objective'}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
      <AlertDialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // Discard closes the form once this question has gone; focus then returns to the trigger.
            if (discarding.current) {
              discarding.current = false;
              setOpen(false);
            } else {
              editingAt.current?.focus();
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {objective ? 'The objective keeps what it had before.' : 'The new objective is not added.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                discarding.current = true;
              }}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
