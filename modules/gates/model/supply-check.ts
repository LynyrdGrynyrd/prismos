import { z } from '@/shared/lib/zod';

/**
 * The supply and vulnerability questions a gate review answers (G-12). Asking them at Gates 2, 3 and 4
 * is a PrismOS convention; there is no score, and an answer informs the decision without blocking it.
 *
 * @see Cooper, R.G. (2026). "Managed Instability" ("backup suppliers, alternative materials, and regional
 *   sourcing options"; "explicit attention at gates to project vulnerability").
 * @see Cooper, R.G. (2026, June), Table 1 item 6: "Source of Supply Assessment".
 */
export const SUPPLY_CHECK_ITEMS = [
  { id: 'material-availability', label: 'Material availability' },
  { id: 'sourcing-options', label: 'Sourcing options or backup supplier' },
  { id: 'alternative-materials', label: 'Alternative materials' },
  { id: 'regional-sourcing', label: 'Regional sourcing' },
  { id: 'manufacturability', label: 'Manufacturability' },
  { id: 'backup-technical-path', label: 'Backup technical path' },
  { id: 'vulnerability-reviewed', label: 'Vulnerability reviewed' },
] as const;

export type SupplyCheckItem = (typeof SUPPLY_CHECK_ITEMS)[number];

/** The gates whose reviews ask the questions (PrismOS convention). */
const SUPPLY_CHECK_GATES: readonly number[] = [2, 3, 4];

/** The questions a review at this gate asks: all seven at Gates 2, 3 and 4, none elsewhere. */
export function supplyCheckItems(gate: number): readonly SupplyCheckItem[] {
  return SUPPLY_CHECK_GATES.includes(gate) ? SUPPLY_CHECK_ITEMS : [];
}

export const SupplyCheckAnswerSchema = z.enum(['yes', 'no', 'not-applicable']);
export type SupplyCheckAnswer = z.output<typeof SupplyCheckAnswerSchema>;

export const SupplyCheckEntrySchema = z.object({
  item: z.enum(SUPPLY_CHECK_ITEMS.map((item) => item.id)),
  answer: SupplyCheckAnswerSchema,
  note: z.string().min(1).exactOptional(),
});
export type SupplyCheckEntry = z.output<typeof SupplyCheckEntrySchema>;

/**
 * A review's answers, read leniently: an answer this version can't read (a renamed or newer question)
 * is dropped rather than discarding the review, and a question answered twice keeps its first answer.
 */
export const SupplyCheckSchema = z.array(z.unknown()).transform((entries) => {
  const seen = new Set<string>();
  return entries.flatMap((entry) => {
    const parsed = SupplyCheckEntrySchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data.item)) return [];
    seen.add(parsed.data.item);
    return [parsed.data];
  });
});
