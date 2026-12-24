import * as z from '@/shared/lib/zod';

/**
 * An answer to a gate checklist question (G-12, G-13). There is no score, and an answer informs the
 * decision without blocking it.
 */
export const ChecklistAnswerSchema = z.enum(['yes', 'no', 'not-applicable']);
export type ChecklistAnswer = z.output<typeof ChecklistAnswerSchema>;

export interface ChecklistItem {
  readonly id: string;
  readonly label: string;
}

/**
 * A checklist's answers, read leniently: an answer this version can't read (a renamed or newer
 * question) is dropped rather than discarding the record, and a question answered twice keeps its
 * first answer.
 */
export function checklistSchema<const Id extends string>(ids: readonly Id[]) {
  const entry = z.object({
    item: z.enum(ids),
    answer: ChecklistAnswerSchema,
    note: z.string().min(1).exactOptional(),
  });
  return z.array(z.unknown()).transform((entries) => {
    const seen = new Set<string>();
    return entries.flatMap((raw) => {
      const parsed = entry.safeParse(raw);
      if (!parsed.success || seen.has(parsed.data.item)) return [];
      seen.add(parsed.data.item);
      return [parsed.data];
    });
  });
}
