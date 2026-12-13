import type { FrameworkCategory } from '@/modules/methodology/model/methodology-frameworks';

/** A framework category's outline badge colors, on the hub's cards and on a framework's page. */
export const CATEGORY_BADGE_CLASS: Record<FrameworkCategory, string> = {
  cooper: 'border-navy-800/30 text-navy-800 dark:border-slate-400 dark:text-slate-300',
  complementary: 'border-amber-500/30 text-amber-700 dark:text-amber-400',
};
