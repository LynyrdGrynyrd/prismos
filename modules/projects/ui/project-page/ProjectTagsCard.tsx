'use client';

import { useId, useRef, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { useStore } from '@/composition/store';
import { END_MARKET_LABELS, LCA_STATUS_LABELS, SUSTAINABILITY_LABELS } from '@/modules/projects/model/project-labels';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { EndMarketSchema, LcaStatusSchema, SustainabilityAttributeSchema } from '@/modules/projects/model/prism-project';
import { EDIT_FIELD_CLASS } from './use-project-edit-form';
import type { EditFormValues } from './use-project-edit-form';

/**
 * One row of tags as toggle buttons. Keeps the options' order, and keeps
 * selected values that are not among the options (an OKR since removed).
 */
function TagToggles<T extends string>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (next: T[]) => void;
}) {
  const labelId = useId();
  const rank = (value: T) => options.findIndex((o) => o.value === value);
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1 text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={on ? 'default' : 'outline'}
              aria-pressed={on}
              className="h-7 rounded-full px-3 text-xs"
              onClick={() =>
                onChange(
                  (on ? selected.filter((v) => v !== option.value) : [...selected, option.value]).sort(
                    (a, b) => rank(a) - rank(b),
                  ),
                )
              }
            >
              {on && <Check className="mr-1 h-3 w-3" aria-hidden="true" />}
              {option.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

const END_MARKET_OPTIONS = EndMarketSchema.options.map((value) => ({ value, label: END_MARKET_LABELS[value] }));
const SUSTAINABILITY_OPTIONS = SustainabilityAttributeSchema.options.map((value) => ({
  value,
  label: SUSTAINABILITY_LABELS[value],
}));

const LCA_OPTIONS = LcaStatusSchema.options.map((value) => ({ value, label: LCA_STATUS_LABELS[value] }));

/**
 * One choice as a radio group: one tab stop, the arrows move the choice, and clicking the chosen
 * option again clears it.
 */
function SingleChoice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (next: T | undefined) => void;
}) {
  const labelId = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = options.findIndex((o) => o.value === value);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next]!.value);
    buttons.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1 text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option, index) => {
          const on = index === chosen;
          return (
            <Button
              key={option.value}
              ref={(button) => {
                buttons.current[index] = button;
              }}
              type="button"
              role="radio"
              size="sm"
              variant={on ? 'default' : 'outline'}
              aria-checked={on}
              tabIndex={(chosen === -1 ? index === 0 : on) ? 0 : -1}
              onClick={() => onChange(on ? undefined : option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className="h-7 rounded-full px-3 text-xs"
            >
              {on && <Check className="mr-1 h-3 w-3" aria-hidden="true" />}
              {option.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Markets & Goals: end markets, sustainability attributes, LCA status and OKRs. */
export function ProjectTagsCard({
  project,
  isEditing,
  form,
}: {
  project: PrismProject;
  isEditing: boolean;
  form: UseFormReturn<EditFormValues>;
}) {
  const objectives = useStore((state) => state.objectives);
  const [watchedEndMarkets, watchedSustainability, watchedOkrIds, watchedLcaStatus] = useWatch({
    control: form.control,
    name: ['endMarkets', 'sustainability', 'okrIds', 'lcaStatus'],
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Markets &amp; Goals
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <div className={EDIT_FIELD_CLASS + ' flex flex-col gap-3'}>
            <TagToggles
              label="End markets"
              options={END_MARKET_OPTIONS}
              selected={watchedEndMarkets}
              onChange={(next) => form.setValue('endMarkets', next, { shouldDirty: true })}
            />
            <TagToggles
              label="Sustainability"
              options={SUSTAINABILITY_OPTIONS}
              selected={watchedSustainability}
              onChange={(next) => form.setValue('sustainability', next, { shouldDirty: true })}
            />
            <SingleChoice
              label="LCA status"
              options={LCA_OPTIONS}
              value={watchedLcaStatus}
              onChange={(next) => form.setValue('lcaStatus', next, { shouldDirty: true })}
            />
            {objectives.length > 0 && (
              <TagToggles
                label="OKRs"
                options={objectives.map((objective) => ({ value: objective.id, label: objective.title }))}
                selected={watchedOkrIds}
                onChange={(next) => form.setValue('okrIds', next, { shouldDirty: true })}
              />
            )}
          </div>
        ) : (
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {[
              { term: 'End markets', values: (project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]) },
              { term: 'Sustainability', values: (project.sustainability ?? []).map((a) => SUSTAINABILITY_LABELS[a]) },
              { term: 'LCA status', values: project.lcaStatus ? [LCA_STATUS_LABELS[project.lcaStatus]] : [] },
              ...(objectives.length > 0
                ? [{ term: 'OKRs', values: objectives.filter((objective) => project.okrIds?.includes(objective.id)).map((objective) => objective.title) }]
                : []),
            ].map(({ term, values }) => (
              <div key={term} className="contents">
                <dt className="font-medium">{term}</dt>
                <dd>
                  {values.length > 0 ? values.join(' · ') : <span className="text-muted-foreground">Not set</span>}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
