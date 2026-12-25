import * as z from '@/shared/lib/zod';
import { KeyResultSchema, type KeyResult, type Objective } from '@/modules/strategy/model';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';

/** A number as typed, thousands commas allowed. */
const typedNumber = (text: string) => Number(text.trim().replaceAll(',', ''));

/** Blank, or a finite number. The fields are text, so "1e" reaches this check instead of reading as blank. */
const NumberText = z.string().refine((text) => text.trim() === '' || Number.isFinite(typedNumber(text)), 'Enter a number');

/** The objective dialog's fields, as text; `objectiveFields` and `keyResultsFrom` convert. */
export const ObjectiveFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  owner: z.string(),
  period: z.string(),
  keyResults: z.array(
    z.object({
      id: z.string(),
      title: z.string().trim().min(1, 'Title is required'),
      unit: z.string(),
      baseline: NumberText,
      target: NumberText,
      current: NumberText,
      dueDate: z
        .string()
        .refine((day) => day === '' || KeyResultSchema.shape.dueDate.safeParse(day).success, 'Enter a date')
        .refine(hasLikelyYear, YEAR_ERROR),
    }),
  ),
});

export type ObjectiveFormValues = z.infer<typeof ObjectiveFormSchema>;
export type KeyResultFormValues = ObjectiveFormValues['keyResults'][number];

const asText = (value: number | null) => (value === null ? '' : String(value));
const asNumber = (text: string) => (text.trim() === '' ? null : typedNumber(text));

export function emptyKeyResult(): KeyResultFormValues {
  return { id: newId(), title: '', unit: '', baseline: '', target: '', current: '', dueDate: '' };
}

/** The dialog's starting values: the objective's, or blank for a new one. */
export function objectiveFields(objective?: Objective): ObjectiveFormValues {
  if (!objective) return { title: '', owner: '', period: '', keyResults: [] };
  return {
    title: objective.title,
    owner: objective.owner,
    period: objective.period,
    keyResults: objective.keyResults.map((kr) => ({
      id: kr.id,
      title: kr.title,
      unit: kr.unit,
      baseline: asText(kr.baseline),
      target: asText(kr.target),
      current: asText(kr.current),
      dueDate: kr.dueDate ?? '',
    })),
  };
}

/** The key results the dialog saves: blank numbers and dates become null. */
export function keyResultsFrom(values: ObjectiveFormValues): KeyResult[] {
  return values.keyResults.map((kr) => ({
    id: kr.id,
    title: kr.title.trim(),
    unit: kr.unit.trim(),
    baseline: asNumber(kr.baseline),
    target: asNumber(kr.target),
    current: asNumber(kr.current),
    dueDate: kr.dueDate === '' ? null : kr.dueDate,
  }));
}
