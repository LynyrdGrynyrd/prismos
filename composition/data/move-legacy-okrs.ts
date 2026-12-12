import { objectivesFromLegacyOkrs } from '@/modules/strategy/model';
import type { DataAccessLayer } from './dal';

/**
 * Moves the OKRs portfolio settings held before S-04 into objective records, once, during
 * hydrate: when the settings still carry `okrs`, they become objectives (ids kept, so projects'
 * links still match) unless objectives already exist, and the portfolio is saved without them.
 * A second run finds no `okrs` and does nothing.
 */
export async function moveLegacyOkrs(dal: DataAccessLayer, now: string): Promise<void> {
  const portfolio = await dal.portfolio.get();
  if (!portfolio?.settings.okrs) return;
  const { okrs, ...settings } = portfolio.settings;
  if (okrs.length > 0 && (await dal.objectives.list()).length === 0) {
    for (const objective of objectivesFromLegacyOkrs(okrs, portfolio.id, now)) await dal.objectives.create(objective);
  }
  await dal.portfolio.upsert({ ...portfolio, settings });
}
