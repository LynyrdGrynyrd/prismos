import * as z from '@/shared/lib/zod';

/**
 * An objective and its key results as portfolio settings stored them before S-04. Nothing writes
 * it any more: it is read only to convert older data (`objectivesFromLegacyOkrs`).
 */
export const OkrSchema = z.object({
  id: z.string(),
  objective: z.string(),
  keyResults: z.array(z.string()),
});

export type Okr = z.output<typeof OkrSchema>;

/** A measurable result an objective is reached by (S-04). */
export const KeyResultSchema = z.object({
  id: z.string(),
  title: z.string().trim().min(1),
  /** What the numbers count, such as "%" or "grades"; may be empty. */
  unit: z.string(),
  baseline: z.number().nullable(),
  target: z.number().nullable(),
  current: z.number().nullable(),
  /** YYYY-MM-DD, a day on the calendar. */
  dueDate: z
    .string()
    .refine((day) => {
      // A real day: 2027-02-30 parses, but rolls over to March.
      const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
      return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day);
    }, 'A date as YYYY-MM-DD')
    .nullable(),
});

export type KeyResult = z.output<typeof KeyResultSchema>;

/** A portfolio objective with its key results, stored as its own record (S-04). */
export const ObjectiveSchema = z.object({
  id: z.string(),
  portfolioId: z.string(),
  title: z.string().trim().min(1),
  owner: z.string(),
  /** The period it covers, as the team writes it ("2027", "H1 2027"). */
  period: z.string(),
  sortOrder: z.number().int(),
  /** In order; each id once, since the DB keys a key result by its objective and its id. */
  keyResults: z
    .array(KeyResultSchema)
    .refine((krs) => new Set(krs.map((kr) => kr.id)).size === krs.length, 'Each key result id once'),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Objective = z.output<typeof ObjectiveSchema>;

/**
 * How far a key result has moved from its baseline toward its target, 0 to 1. A target below the
 * baseline works the same way. Null until baseline, target and current are all set, or when the
 * target equals the baseline. A PrismOS convention: Cooper publishes no OKR method.
 */
export function keyResultProgress(kr: Pick<KeyResult, 'baseline' | 'target' | 'current'>): number | null {
  const { baseline, target, current } = kr;
  if (baseline === null || target === null || current === null || target === baseline) return null;
  return Math.min(1, Math.max(0, (current - baseline) / (target - baseline)));
}

/**
 * Progress (0 to 1) as the whole percent shown, rounded down so only a finished result reads 100%;
 * float noise (0.29 × 100 is 28.999…) is rounded off first. A PrismOS convention.
 */
export function progressPercent(progress: number): number {
  return Math.floor(Math.round(progress * 1e6) / 1e4);
}

/** The mean progress of an objective's measured key results; null when none is measured. */
export function objectiveProgress(objective: Pick<Objective, 'keyResults'>): { progress: number | null; measured: number } {
  const measured = objective.keyResults.map(keyResultProgress).filter((p) => p !== null);
  return {
    progress: measured.length === 0 ? null : measured.reduce((sum, p) => sum + p, 0) / measured.length,
    measured: measured.length,
  };
}

/**
 * Objectives from OKRs that portfolio settings held before S-04. Each keeps its id, so projects'
 * `okrIds` still match; each key result becomes a record with no numbers yet. Blank key results
 * are dropped. A blank objective takes its id as its title, or "Objective <n>" when that is blank
 * too, so every result passes `ObjectiveSchema`. Migration `drizzle/0012_move_legacy_okrs.sql`
 * converts the same way.
 */
export function objectivesFromLegacyOkrs(okrs: readonly Okr[], portfolioId: string, now: string): Objective[] {
  return okrs.map((okr, sortOrder) => ({
    id: okr.id,
    portfolioId,
    title: okr.objective.trim() || okr.id.trim() || `Objective ${sortOrder + 1}`,
    owner: '',
    period: '',
    sortOrder,
    keyResults: okr.keyResults
      .map((title) => title.trim())
      .filter((title) => title !== '')
      .map((title, i) => ({ id: `${okr.id}-kr-${i + 1}`, title, unit: '', baseline: null, target: null, current: null, dueDate: null })),
    createdAt: now,
    updatedAt: now,
  }));
}
