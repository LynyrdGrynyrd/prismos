'use client';

import { useId, useRef, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { useStore } from '@/composition/store';
import { END_MARKET_LABELS, LCA_STATUS_LABELS, SUSTAINABILITY_LABELS } from '@/modules/projects/model/project-labels';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { isProductProject } from '@/modules/projects/model/project-lifecycle';
import { EndMarketSchema, LcaStatusSchema, SustainabilityAttributeSchema } from '@/modules/projects/model/prism-project';
import { okrLabels, servesObjective } from '@/modules/strategy/model';
import { EDIT_FIELD_CLASS } from './use-project-edit-form';
import type { EditFormValues } from './use-project-edit-form';
import { radioArrowIndex } from '@/shared/lib/radio-arrow';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { NO_VALUE } from '@/shared/lib/format-utils';

/** A chip wraps a long label inside its card rather than run past it (B-13). */
const CHIP_CLASS = 'h-auto min-h-7 max-w-full whitespace-normal rounded-full px-3 py-1 text-left text-xs';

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
              className={CHIP_CLASS}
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
    const next = radioArrowIndex(event.key, index, options.length);
    if (next === null) return;
    event.preventDefault();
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
              className={CHIP_CLASS}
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

/** Markets & Goals: end markets, sustainability attributes, LCA status and OKRs. An AI tool has only goals (S-12). */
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
  const [watchedEndMarkets, watchedSustainability, watchedOkrIds, watchedKeyResultIds, watchedLcaStatus, watchedTrackType] = useWatch({
    control: form.control,
    name: ['endMarkets', 'sustainability', 'okrIds', 'keyResultIds', 'lcaStatus', 'trackType'],
  });
  // Product fields stay stored on an AI-adoption project, out of sight.
  const product = isProductProject({ trackType: isEditing ? watchedTrackType : project.trackType });
  const noObjectivesId = useId();
  // Selected: named in okrIds, or served through a key result alone, as read mode counts it.
  const served = objectives.filter((o) => servesObjective({ okrIds: watchedOkrIds, keyResultIds: watchedKeyResultIds }, o));
  const selectedObjectives = [...new Set([...watchedOkrIds, ...served.map((o) => o.id)])];

  const changeObjectives = (next: string[]) => {
    form.setValue('okrIds', next, { shouldDirty: true });
    // Deselecting an objective clears its key results.
    const dropped = new Set(served.filter((o) => !next.includes(o.id)).flatMap((o) => o.keyResults.map((kr) => kr.id)));
    if (watchedKeyResultIds.some((id) => dropped.has(id))) {
      form.setValue('keyResultIds', watchedKeyResultIds.filter((id) => !dropped.has(id)), { shouldDirty: true });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <SectionHeader title={product ? 'Markets & Goals' : 'Goals'} className="mb-0" />
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <div className={EDIT_FIELD_CLASS + ' flex flex-col gap-3'}>
            {product && (
              <>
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
              </>
            )}
            {objectives.length > 0 ? (
              <>
                <TagToggles
                  label="OKRs"
                  options={objectives.map((objective) => ({ value: objective.id, label: objective.title }))}
                  selected={selectedObjectives}
                  onChange={changeObjectives}
                />
                {/* Each selected objective's key results, as a second row under it (S-07). */}
                {objectives
                  .filter((objective) => selectedObjectives.includes(objective.id) && objective.keyResults.length > 0)
                  .map((objective) => {
                    const own = new Set(objective.keyResults.map((kr) => kr.id));
                    return (
                      <div key={objective.id} className="border-l-2 pl-3">
                        <TagToggles
                          label={`${objective.title}: key results`}
                          options={objective.keyResults.map((kr) => ({ value: kr.id, label: kr.title }))}
                          selected={watchedKeyResultIds.filter((id) => own.has(id))}
                          onChange={(next) =>
                            form.setValue('keyResultIds', [...watchedKeyResultIds.filter((id) => !own.has(id)), ...next], {
                              shouldDirty: true,
                            })
                          }
                        />
                      </div>
                    );
                  })}
              </>
            ) : (
              <div role="group" aria-labelledby={noObjectivesId}>
                <p id={noObjectivesId} className="mb-1 text-xs text-muted-foreground">
                  OKRs
                </p>
                {/* No link here: leaving the form would drop its unsaved edits. Read mode has one. */}
                <p className="text-sm">No objectives yet.</p>
              </div>
            )}
          </div>
        ) : (
          <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
            {[
              ...(product
                ? [
                    { term: 'End markets', values: (project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]) },
                    { term: 'Sustainability', values: (project.sustainability ?? []).map((a) => SUSTAINABILITY_LABELS[a]) },
                    { term: 'LCA status', values: project.lcaStatus ? [LCA_STATUS_LABELS[project.lcaStatus]] : [] },
                  ]
                : []),
              ...(objectives.length > 0
                ? [{ term: 'OKRs', values: okrLabels(project, objectives) }]
                : []),
            ].map(({ term, values }) => (
              <div key={term} className="contents">
                <dt className="font-medium">{term}</dt>
                <dd>
                  {values.length > 0 ? values.join(' · ') : <span className="text-muted-foreground">{NO_VALUE}</span>}
                </dd>
              </div>
            ))}
            {objectives.length === 0 && (
              <div className="contents">
                <dt className="font-medium">OKRs</dt>
                <dd>
                  No objectives yet.{' '}
                  <Link href="/strategy" className="underline underline-offset-2 hover:text-primary">
                    Add one on the Strategy page
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
