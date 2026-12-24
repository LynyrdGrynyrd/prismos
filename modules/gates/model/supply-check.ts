import type * as z from '@/shared/lib/zod';
import type { ProcessVariant } from '@/modules/projects/model';
import { checklistSchema } from './checklist';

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

/**
 * The questions a review at this gate asks: all seven at Gates 2, 3 and 4, none elsewhere, and none
 * for RAPID, whose AI tools have no materials or manufacturing (S-12).
 */
export function supplyCheckItems(gate: number, variant: ProcessVariant): readonly SupplyCheckItem[] {
  return variant !== 'rapid' && SUPPLY_CHECK_GATES.includes(gate) ? SUPPLY_CHECK_ITEMS : [];
}

/**
 * A review's answers, read leniently (`checklistSchema`).
 */
export const SupplyCheckSchema = checklistSchema(SUPPLY_CHECK_ITEMS.map((item) => item.id));
export type SupplyCheckEntry = z.output<typeof SupplyCheckSchema>[number];
