import { objectivesFromLegacyOkrs } from '@/modules/strategy/model';
import type { DataAccessLayer } from './dal';

/**
 * Moves the OKRs portfolio settings held before S-04 into objective records, during hydrate and
 * before a first DB-mode boot copies this browser's data: while the settings still carry `okrs`,
 * each one not stored yet becomes an objective (ids kept, so projects' links still match), and
 * then the portfolio is saved without them. A second run finds no `okrs` and does nothing.
 * Migration `drizzle/0012_move_legacy_okrs.sql` does the same in DB mode.
 */
export async function moveLegacyOkrs(dal: DataAccessLayer, now: string): Promise<void> {
  const portfolio = await dal.portfolio.get();
  if (!portfolio?.settings.okrs) return;
  const { okrs, ...settings } = portfolio.settings;
  // Only the OKRs not stored yet, so a move that stopped part-way finishes on the next load.
  const stored = new Set((await dal.objectives.list()).map((objective) => objective.id));
  for (const objective of objectivesFromLegacyOkrs(okrs, portfolio.id, now)) {
    if (!stored.has(objective.id)) await dal.objectives.create(objective);
  }
  await dal.portfolio.upsert({ ...portfolio, settings });
}
