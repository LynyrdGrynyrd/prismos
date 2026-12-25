import { costsAhead, STAGE_COSTS } from '@/modules/financials/model';
import { PS_PRISM_LABEL, formatPs } from '@/modules/prism/model';
import {
  closingGate,
  currentEvaluation,
  daysBetween,
  deriveFinancials,
  ecvGate,
  getStageLabel,
  isActiveProject,
  isPrismComplete,
  isProductProject,
  missingCosts,
  noEcvReason,
  stagesFor,
} from '@/modules/projects/model';
import type { PrismProject, StageGateStage } from '@/modules/projects/model';
import { formatCurrencyShort, formatPercent, formatResources, NO_VALUE } from '@/shared/lib/format-utils';
import { reviewGate } from './decision-outcome';
import type { GateCriteria } from './gate-criteria';
import type { GateReviewRecord } from './gate-review';

export interface GateNumber {
  term: string;
  value: string;
}

const money = (value: number | null, otherwise: string) => (value === null ? otherwise : formatCurrencyShort(value));
const ratio = (value: number | null | undefined) => (value == null ? NO_VALUE : value.toFixed(2));

/** The name of the resources still to spend: dollars are counted from a gate on, person-days are as entered. */
export function remainingTerm(gate: number, unit: PrismProject['financials']['resourcesRemainingUnit']): string {
  return unit === 'dollars' ? `Resources remaining from Gate ${gate}` : 'Resources remaining';
}

/** Whether the ECV at `gate` is not today's: an active project still has to finish a stage to get there. */
function isAheadOfToday(project: PrismProject, gate: number): boolean {
  return isProductProject(project) && isActiveProject(project) && ecvGate(project) < gate && deriveFinancials(project, gate).ecv !== null;
}

/**
 * The project's numbers at the gate under review: ECV and PI by that gate's formula beside today's,
 * and for a product the PRISM Ps and score. The gate one-pager prints them; the gate review form
 * shows them before the decision. Display only: nothing here is stored.
 */
export function gateNumbers(project: PrismProject, gate: number): GateNumber[] {
  // PRISM scores a product; SPARK scores an AI-adoption project in its place, so it has no evaluation.
  const prism = currentEvaluation(project)?.calculations;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const partial = prism && !complete ? `${prism.scoredCriteria} of 7 criteria scored` : null;
  const atGate = deriveFinancials(project, gate);
  const ecv = { term: `ECV (Gate ${gate})`, value: money(atGate.ecv, noEcvReason(project, gate) ?? NO_VALUE) };
  const pi = { term: `PI (Gate ${gate})`, value: ratio(atGate.productivityIndex) };
  if (!isProductProject(project)) return [ecv, pi];
  const ps = { term: PS_PRISM_LABEL, value: complete ? formatPs(complete.ps) : partial ? NO_VALUE : 'Not scored' };
  const score = { term: 'PRISM score', value: complete ? `${complete.totalScore.toFixed(1)} of 100` : (partial ?? 'Not scored') };
  if (!isAheadOfToday(project, gate)) return [ecv, pi, ps, score];
  const today = deriveFinancials(project);
  // Person-days are entered as of today: the days of the stage in between would count against a later gate.
  const piThen = project.financials.resourcesRemainingUnit === 'dollars' ? pi : { ...pi, value: NO_VALUE };
  // Two rows of three: what it is worth, then what it earns on the money left.
  return [
    { term: 'ECV today', value: money(today.ecv, noEcvReason(project) ?? NO_VALUE) },
    ecv,
    score,
    { term: 'PI today', value: ratio(today.productivityIndex) },
    piThen,
    ps,
  ];
}

/** The answer to a criterion the app holds the number for, with the number as the page shows it. */
export interface MeasuredAnswer {
  met: boolean;
  value: string;
}

const MEASURABLE = /^(PRISM score|PRISM Ps|ECV|PI|MRL|TRL) ?(≥|>=|>|≤|<=|<) ?\$?(\d+(?:\.\d+)?)%?$/i;

/**
 * The gate's criteria that the project's own numbers answer, such as "PRISM score ≥ 65" or "ECV > $0",
 * by the criterion's text: asked of a person, the page to sign could say Yes under a score of 64. Each
 * is judged on the figure as shown. One whose number is missing is left for a person, and so is an
 * ECV or PI that counts a cost nobody entered as $0.
 */
export function measuredAnswers(project: PrismProject, gate: number, { mustMeet, shouldMeet }: GateCriteria): Partial<Record<string, MeasuredAnswer>> {
  const prism = currentEvaluation(project)?.calculations;
  const complete = prism && isPrismComplete(prism) ? prism : null;
  const valued = missingCosts(project, gate) === null ? deriveFinancials(project, gate) : null;
  const shown = (value: number | null | undefined, text: (value: number) => string, digits: number) =>
    value == null ? null : { number: Number(value.toFixed(digits)), text: text(value) };
  const measures: Record<string, { number: number; text: string } | null> = {
    'prism score': shown(complete?.totalScore, (score) => score.toFixed(1), 1),
    'prism ps': shown(complete?.ps, formatPs, 0),
    ecv: shown(valued?.ecv, formatCurrencyShort, 0),
    pi: shown(valued?.productivityIndex, (pi) => pi.toFixed(2), 2),
    mrl: shown(project.mrl, String, 0),
    trl: shown(project.trl, String, 0),
  };
  return Object.fromEntries(
    [...mustMeet, ...shouldMeet].flatMap((criterion) => {
      const [, name = '', sign = '', mark = ''] = MEASURABLE.exec(criterion.trim()) ?? [];
      const measure = measures[name.toLowerCase()];
      if (!measure) return [];
      const above = measure.number - Number(mark);
      const met = sign === '>' ? above > 0 : sign === '<' ? above < 0 : sign === '≥' || sign === '>=' ? above >= 0 : above <= 0;
      return [[criterion, { met, value: measure.text }]];
    }),
  );
}

/** The chance each stage succeeds, as the ECV holds it. */
const STAGE_CHANCE = {
  'business-case': 'probabilityFeasibilitySuccess',
  development: 'probabilityDevelopmentSuccess',
  testing: 'probabilityValidationSuccess',
} as const;

/**
 * Why the ECV at the gate is not today's, in one line: the stage in between still has to succeed, and
 * its money to be spent. Today's ECV = that chance × the ECV at the gate − that money, from the two
 * gates' formulas. Null when they are the same or either has none.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B (each gate's ECV holds the next one's).
 */
export function gateValueNote(project: PrismProject, gate: number): string | null {
  if (!isAheadOfToday(project, gate)) return null;
  const { ecv: today } = deriveFinancials(project);
  const { ecv } = deriveFinancials(project, gate);
  if (today === null || ecv === null) return null;
  const from = ecvGate(project);
  const ahead = costsAhead(project.financials, from);
  const between = STAGE_COSTS.filter(({ lastGate }) => lastGate >= from && lastGate < gate);
  let chance = 1;
  let spend = 0;
  for (const { stage, field } of between) {
    if (stage !== 'launch') chance *= project.financials[STAGE_CHANCE[stage]];
    spend += ahead[field];
  }
  const stages = between.map(({ stage }) => getStageLabel(stage, project.processVariant)).join(' and ');
  const [has, its] = between.length === 1 ? ['has', 'its'] : ['have', 'their'];
  const left = spend > 0 ? `${its} remaining ${formatCurrencyShort(spend)} is spent` : null;
  const percent = formatPercent(chance * 100, 0);
  const article = /^(8|11%|18%)/.test(percent) ? 'an' : 'a';
  const once =
    chance < 1
      ? `${stages} ${has} succeeded${left ? ` and ${left}` : ''}; that is ${article} ${percent} chance`
      : left && `${stages} ${has} finished and ${left}`;
  if (!once) return null;
  return `${formatCurrencyShort(today)} today. ${formatCurrencyShort(ecv)} at Gate ${gate}, once ${once}.`;
}

/** What a Go commits: the money and the time until the next gate, or the launch when no gate is left. */
export interface GateAsk {
  /** The stages the Go opens, up to the next gate. */
  stages: StageGateStage[];
  /** Still to be spent on them; null when none has a cost entered. */
  money: number | null;
  /** The gate that closes them; null for the launch. */
  nextGate: number | null;
  /** YYYY-MM-DD, null when no date is planned past this gate's. */
  until: string | null;
  /** Whole days from this gate's date, or from `today` when that has passed or is not set. */
  days: number | null;
}

/**
 * The ask of the gate under review, or null where no review is ahead or a Go opens no stage. `today` is YYYY-MM-DD.
 *
 * @see Cooper, R.G. (2017). Winning at New Products, 5th ed. (a Go approves the action plan and the resources to the next gate, and agrees its date).
 */
export function gateAsk(project: PrismProject, gate: number, today: string): GateAsk | null {
  if (reviewGate(project) !== gate) return null;
  const { processVariant, financials } = project;
  const all = stagesFor(processVariant);
  const stages: StageGateStage[] = [];
  let nextGate: number | null = null;
  for (const stage of all.slice(all.indexOf(project.stage) + 1)) {
    if (stage === 'post-launch') break;
    stages.push(stage);
    nextGate = closingGate(processVariant, stage);
    if (nextGate !== null) break;
  }
  if (stages.length === 0) return null;
  const costs = STAGE_COSTS.filter(({ stage }) => stages.includes(stage));
  const ahead = costsAhead(financials, gate);
  const planned = nextGate === null ? project.targetLaunchDate : project.projectedGateDates?.[String(nextGate)];
  const from = project.nextGateDate !== undefined && project.nextGateDate >= today ? project.nextGateDate : today;
  const until = planned !== undefined && planned > from ? planned : null;
  return {
    stages,
    money: costs.some(({ field }) => financials[field] > 0) ? costs.reduce((sum, { field }) => sum + ahead[field], 0) : null,
    nextGate,
    until,
    days: until === null ? null : daysBetween(from, until),
  };
}

/** "6 months", or "5 weeks" under two months. */
export function formatSpan(days: number): string {
  const [count, unit] = days >= 60 ? [Math.round(days / 30.44), 'month'] : [Math.max(1, Math.round(days / 7)), 'week'];
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/**
 * The numbers a recorded decision was taken on, from its snapshot: a reprint shows what the meeting
 * saw, whatever the project is worth now. Empty for a review recorded before snapshots.
 */
export function recordedNumbers(review: GateReviewRecord, project: PrismProject): GateNumber[] {
  const { snapshot, after } = review;
  if (!snapshot) return [];
  // The snapshot is taken after the decision, so a Hold keeps the formula of the gate passed before.
  const gate = ecvGate({ gateNumber: snapshot.gateNumber, stage: after?.stage ?? project.stage });
  const product = isProductProject(project);
  return [
    { term: `ECV (Gate ${gate})`, value: money(snapshot.ecv, noEcvReason(project, gate) ?? NO_VALUE) },
    { term: `PI (Gate ${gate})`, value: ratio(snapshot.pi) },
    ...(snapshot.resourcesRemaining === null
      ? []
      : [{ term: remainingTerm(gate, project.financials.resourcesRemainingUnit), value: formatResources(snapshot.resourcesRemaining, project.financials.resourcesRemainingUnit) }]),
    ...(product
      ? [
          { term: PS_PRISM_LABEL, value: snapshot.ps === null ? NO_VALUE : formatPs(snapshot.ps * 100) },
          { term: 'PRISM score', value: snapshot.prismScore === null ? NO_VALUE : `${snapshot.prismScore.toFixed(1)} of 100` },
        ]
      : []),
  ];
}
