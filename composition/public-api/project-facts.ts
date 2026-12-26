import { STAGE_COSTS, enteredCost, withCost, withStageAmount, type ProjectFinancials } from '@/modules/financials/model';
import { EVEN_PROBABILITIES, chancesUntouched, type PrismProject } from '@/modules/projects/model';
import { NO_VALUE, formatCurrency, formatDate, fractionToPercent } from '@/shared/lib/format-utils';
import { applyPatch } from '@/shared/lib/patch';

/**
 * The facts of a project an agent may change, by the names it uses: how each is read, written and told.
 * What is not here it cannot change, and no figure Pippin works out is here. Undo writes with these too.
 */

interface Fact {
  label: string;
  /** As stored; null when nobody has entered it. */
  read: (project: PrismProject) => unknown;
  /** Takes what `read` gives: null makes it one that nobody has entered. */
  write: (project: PrismProject, value: unknown) => PrismProject;
  text: (value: unknown) => string;
}

const [FEASIBILITY, DEVELOPMENT, TESTING, LAUNCH] = STAGE_COSTS;
const STAGES = { feasibility: FEASIBILITY, development: DEVELOPMENT, testing: TESTING, launch: LAUNCH } as const;
const CHANCES = {
  pf: 'probabilityFeasibilitySuccess',
  pd: 'probabilityDevelopmentSuccess',
  pv: 'probabilityValidationSuccess',
  pc: 'probabilityCommercialSuccess',
} as const;
type StageKey = keyof typeof STAGES;
type ChanceKey = keyof typeof CHANCES;

/** When the chances were last entered. It goes with every chance an agent sets, so that Undo makes a starting one untouched again; nobody is shown it. */
export const CHANCES_SET = 'chances.setAt';
export type FactField = 'name' | 'startDate' | 'nextGateDate' | 'targetLaunchDate' | 'cashFlows' | `costs.${StageKey}` | `spent.${StageKey}` | `chances.${ChanceKey}` | typeof CHANCES_SET;

const withFinancials = (project: PrismProject, patch: Partial<ProjectFinancials>): PrismProject => ({ ...project, financials: { ...project.financials, ...patch } });

const day = (key: 'startDate' | 'nextGateDate' | 'targetLaunchDate', label: string): Fact => ({
  label,
  read: (project) => project[key] ?? null,
  write: (project, value) => applyPatch({ ...project }, { [key]: (value as string | null) ?? undefined }),
  text: (value) => (value === null ? NO_VALUE : formatDate(value as string)),
});

const money = (value: unknown): string => (value === null ? NO_VALUE : formatCurrency(value as number));

const estimate = ({ field, name }: (typeof STAGE_COSTS)[number]): Fact => ({
  label: `${name} estimate`,
  read: ({ financials }) => enteredCost(financials, field),
  write: (project, value) => withFinancials(project, withCost(project.financials, field, value as number | null)),
  text: money,
});

const spent = ({ stage, name }: (typeof STAGE_COSTS)[number]): Fact => ({
  label: `${name} spent`,
  read: ({ financials }) => financials.actualCostByStage?.[stage] ?? null,
  write: (project, value) => withFinancials(project, { actualCostByStage: withStageAmount(project.financials.actualCostByStage, stage, value as number | null) }),
  text: money,
});

const chance = (key: ChanceKey, label: string): Fact => ({
  label,
  // The even odds a project starts with are nobody's estimate, so entering 50% is a change.
  read: ({ financials }) => (chancesUntouched(financials) ? null : financials[CHANCES[key]]),
  write: (project, value) => withFinancials(project, { [CHANCES[key]]: value ?? EVEN_PROBABILITIES[CHANCES[key]] }),
  text: (value) => (value === null ? NO_VALUE : `${fractionToPercent(value as number)}%`),
});

const byYear = (a: { year: number }, b: { year: number }) => a.year - b.year;

export const FACTS: Record<FactField, Fact> = {
  name: { label: 'Name', read: ({ name }) => name, write: (project, value) => ({ ...project, name: value as string }), text: (value) => `“${value as string}”` },
  startDate: day('startDate', 'Start date'),
  nextGateDate: day('nextGateDate', 'Next gate date'),
  targetLaunchDate: day('targetLaunchDate', 'Target launch date'),
  cashFlows: {
    label: 'Cash flows',
    read: ({ financials }) => financials.cashFlows.toSorted(byYear),
    write: (project, value) => withFinancials(project, { cashFlows: value as ProjectFinancials['cashFlows'] }),
    text: (value) => {
      const flows = value as ProjectFinancials['cashFlows'];
      if (flows.length === 0) return NO_VALUE;
      return `${formatCurrency(flows.reduce((sum, { amount }) => sum + amount, 0))} over ${flows.length} ${flows.length === 1 ? 'year' : 'years'}`;
    },
  },
  'costs.feasibility': estimate(FEASIBILITY),
  'costs.development': estimate(DEVELOPMENT),
  'costs.testing': estimate(TESTING),
  'costs.launch': estimate(LAUNCH),
  'spent.feasibility': spent(FEASIBILITY),
  'spent.development': spent(DEVELOPMENT),
  'spent.testing': spent(TESTING),
  'spent.launch': spent(LAUNCH),
  'chances.pf': chance('pf', 'Pf'),
  'chances.pd': chance('pd', 'Pd'),
  'chances.pv': chance('pv', 'Pv'),
  'chances.pc': chance('pc', 'Pc'),
  [CHANCES_SET]: {
    label: '',
    read: ({ financials }) => financials.probabilitiesSetAt ?? null,
    write: (project, value) => ({ ...project, financials: applyPatch({ ...project.financials }, { probabilitiesSetAt: (value as string | null) ?? undefined }) }),
    text: () => '',
  },
};
