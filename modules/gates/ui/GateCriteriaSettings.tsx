'use client';

import { useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { criteriaFromLines, repeatedCriterion } from '@/modules/gates/model/gate-criteria';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import { allows } from '@/platform/auth/permissions';
import { FieldError } from '@/shared/components/FieldError';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { Textarea } from '@/shared/ui/textarea';
import { focusFirstError } from './focus-first-error';

const GATES = ['1', '2', '3', '4', '5'] as const;
const LISTS = [
  { key: 'mustMeet', label: 'Must meet, one per line' },
  { key: 'shouldMeet', label: 'Should meet, one per line' },
] as const;

type ListKey = (typeof LISTS)[number]['key'];
type GateText = Record<ListKey, string>;

const DEFAULTS = DEFAULT_PORTFOLIO_SETTINGS.gateTemplates;
const textOf = (template: { mustMeet: string[]; shouldMeet: string[] } | undefined): GateText => ({
  mustMeet: (template?.mustMeet ?? []).join('\n'),
  shouldMeet: (template?.shouldMeet ?? []).join('\n'),
});

/**
 * The criteria each gate's review asks and its one-pager prints. A reset puts the defaults back in
 * the fields; Save stores them. Reviews already recorded keep the criteria they answered.
 */
export function GateCriteriaSettings() {
  const templates = useStore((s) => s.portfolioSettings.gateTemplates);
  const updateGateTemplates = useStore((s) => s.updateGateTemplates);
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:portfolio-config'));
  // Only the gates being edited: the rest follow the stored settings, which an import can replace.
  const [edits, setEdits] = useState<Partial<Record<string, GateText>>>({});
  const [tried, setTried] = useState(false);
  const shown = (gate: string) => edits[gate] ?? textOf(templates[gate]);
  const errorOf = (text: string) => {
    const repeated = repeatedCriterion(criteriaFromLines(text));
    return repeated === null ? undefined : `“${repeated}” is listed twice.`;
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (Object.values(edits).some((text) => text && LISTS.some(({ key }) => errorOf(text[key])))) {
      setTried(true);
      requestAnimationFrame(() => focusFirstError(form));
      return;
    }
    const next = Object.fromEntries(
      Object.entries(edits).map(([gate, text]) => [
        gate,
        { mustMeet: criteriaFromLines(text!.mustMeet), shouldMeet: criteriaFromLines(text!.shouldMeet) },
      ]),
    );
    void updateGateTemplates({ ...templates, ...next }).then((saved) => {
      // A refused write has reported itself, and the text stays to try again.
      if (!saved) return;
      setEdits({});
      setTried(false);
      toast.success('Gate criteria saved');
    });
  };

  return (
    <form onSubmit={save} data-editing={Object.keys(edits).length > 0} noValidate className="flex flex-col gap-6">
      <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-6">
        {GATES.map((gate) => {
          const text = shown(gate);
          const defaults = textOf(DEFAULTS[gate]);
          const isDefault = LISTS.every(({ key }) => text[key] === defaults[key]);
          return (
            <Card key={gate}>
              <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
                <SectionHeader title={`Gate ${gate}`} className="mb-0 flex-1" />
                {canEdit && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Reset Gate ${gate} to the defaults`}
                    disabled={isDefault}
                    onClick={() => setEdits((previous) => ({ ...previous, [gate]: defaults }))}
                  >
                    <RotateCcw aria-hidden="true" />
                    Reset to defaults
                  </Button>
                )}
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-2">
                {LISTS.map(({ key, label }) => {
                  const id = `gate-${gate}-${key}`;
                  const error = tried ? errorOf(text[key]) : undefined;
                  return (
                    <div key={key} className="flex flex-col gap-1.5">
                      <Label htmlFor={id}>{label}</Label>
                      <Textarea
                        id={id}
                        rows={5}
                        value={text[key]}
                        onChange={(event) => setEdits((previous) => ({ ...previous, [gate]: { ...text, [key]: event.target.value } }))}
                        aria-label={`Gate ${gate}: ${label}`}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                      />
                      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </fieldset>
      {canEdit && (
        <div className="flex justify-end">
          <Button type="submit" disabled={Object.keys(edits).length === 0}>
            Save
          </Button>
        </div>
      )}
    </form>
  );
}
