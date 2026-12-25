import type { FrameworkCategory } from '@/modules/methodology/model/methodology-frameworks';

/** A framework category's outline badge colors, on the hub's cards and on a framework's page. */
export const CATEGORY_BADGE_CLASS: Record<FrameworkCategory, string> = {
  cooper: 'border-primary/30 text-primary',
  complementary: 'border-accent/30 text-accent-ink',
};
