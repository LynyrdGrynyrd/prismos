import * as z from '@/shared/lib/zod';
import type { ImportedData } from '@/composition/data/import-export';
import { STAGE_COSTS, enteredCost } from '@/modules/financials/model';
import { GateReviewDecisionSchema, byRecorded } from '@/modules/gates/model/gate-review';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import { generatePortfolioKpis, rankByProductivityIndex } from '@/modules/portfolio/model/portfolio-analytics';
import { PRISM_CRITERIA, PRISM_PROMPT_VERSION, PS_DISCLAIMER, formatPs, generatePrismPrompt, rederivePrismResults } from '@/modules/prism/model';
import {
  PrismProjectStatusSchema,
  RiskCategorySchema,
  RiskLevelSchema,
  RiskStatusSchema,
  StageGateStageSchema,
  VALUES_ASSUME_NOW,
  chancesUntouched,
  compareNullLast,
  currentEvaluation,
  deriveFinancials,
  getStageLabel,
  isActiveProject,
  isPrismComplete,
  isProductProject,
  noEcvReason,
  noRank,
  openRisksAcross,
  riskBand,
  settledAssumptions,
  untestedAssumptions,
  type PrismProject,
  type ProjectAssumption,
  type ProjectRisk,
} from '@/modules/projects/model';

/**
 * What an outside reader, such as an AI agent, may ask of a portfolio, and the shape of each answer.
 * Every figure comes from the functions the screens use, rounded as the screens round it.
 */

/**
 * Text and not a list, so that a sixth reason breaks no client; optional, as a field that joined v1 later.
 * `status` and `decision` stay as they were: a licensed-out project is still killed.
 */
const KillReasonAnswer = z.string().nullable().optional();

export const ProjectSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  stage: StageGateStageSchema,
  stageLabel: z.string(),
  gateNumber: z.number().describe('The last gate passed'),
  status: PrismProjectStatusSchema,
  killReason: KillReasonAnswer.describe('Why it was killed, or where it went: technical, market, priorities, licensed-out or spun-out. Null when it is not killed or nobody said'),
  processVariant: z.string(),
  trackType: z.string(),
  innovationType: z.string(),
  lead: z.string(),
  ecv: z.number().nullable().describe('Expected Commercial Value in dollars, from today'),
  noEcvReason: z.string().nullable(),
  productivityIndex: z.number().nullable().describe('ECV over the resources still to be spent'),
  rank: z.number().nullable().describe('Place among open projects by Productivity Index, 1 first'),
  noRankReason: z.string().nullable(),
  resourcesRemaining: z.number(),
  resourcesRemainingUnit: z.enum(['dollars', 'person-days']),
  prismScore: z.number().nullable().describe('PRISM total out of 100, once all 7 criteria are scored'),
  psPrismEstimate: z.string().nullable().describe('Chance of success estimated from the PRISM score'),
  nextGateDate: z.string().nullable(),
  openRisks: z.number(),
  // Optional, as a field that joined v1 later.
  version: z.string().optional().describe('Which copy of the project this is: a change to it names the version it was made from'),
});
type ProjectSummary = z.output<typeof ProjectSummarySchema>;

const RiskSchema = z.object({
  projectId: z.string(),
  project: z.string(),
  title: z.string(),
  band: RiskLevelSchema,
  likelihood: RiskLevelSchema,
  impact: RiskLevelSchema,
  category: RiskCategorySchema,
  status: RiskStatusSchema,
  owner: z.string().nullable(),
  mitigation: z.string().nullable(),
  reviewDate: z.string().nullable(),
});

const AssumptionSchema = z.object({
  text: z.string().describe('What must be true'),
  gate: z.number().describe('It is tested by this gate'),
  test: z.string().nullable().describe('How the team finds out. Null when nobody said'),
  owner: z.string().nullable(),
  result: z.string().describe('untested, held-up or proved-wrong'),
  note: z.string().nullable().describe('What the test showed. Null while it is untested or when nobody said'),
  answeredAt: z.string().nullable().describe('When the answer was given. Null while it is untested'),
});

const ReviewSchema = z.object({
  projectId: z.string(),
  project: z.string(),
  gateNumber: z.number(),
  reviewDate: z.string(),
  decision: GateReviewDecisionSchema,
  killReason: KillReasonAnswer.describe('The reason of a kill, as the meeting decided it. Null for another decision or when nobody said'),
  rationale: z.string(),
  decidedBy: z.string().nullable(),
  conditions: z.array(z.object({ text: z.string(), owner: z.string(), dueDate: z.string(), metAt: z.string().nullable() })),
  ecvThen: z.number().nullable(),
});

export const SummaryAnswerSchema = z.object({
  portfolio: z.string().nullable(),
  projects: z.number(),
  openProjects: z.number(),
  openByStage: z.record(z.string(), z.number()),
  byStatus: z.record(z.string(), z.number()),
  totalEcv: z.number().describe('Sum of the ECV of the open projects that have one'),
  projectsWithEcv: z.number(),
  ecvOfUnrankedProjects: z.number().describe('The part of totalEcv that rests on projects without a rank'),
  averagePsPrismEstimate: z.string().nullable(),
  projectsWithPrismScore: z.number(),
  openRisksByBand: z.record(z.string(), z.number()),
  notes: z.array(z.string()),
});

export const ProjectsAnswerSchema = z.object({ projects: z.array(ProjectSummarySchema), notes: z.array(z.string()) });

export const ProjectAnswerSchema = z.object({
  project: ProjectSummarySchema.extend({
    description: z.string(),
    sponsor: z.string(),
    presentValue: z.number(),
    // Optional from here on, where marked, as fields that joined v1 later.
    startDate: z.string().nullable().optional(),
    targetLaunchDate: z.string().nullable().optional(),
    costs: z
      .array(z.object({ name: z.string(), estimate: z.number().nullable(), spent: z.number().nullable().optional().describe('So far, of the estimate') }))
      .describe('What each stage costs, in dollars. null: nobody has entered it'),
    cashFlows: z.array(z.object({ year: z.number(), amount: z.number() })),
    chances: z.object({ pf: z.number(), pd: z.number(), pv: z.number(), pc: z.number() }).describe('Success of feasibility, development, validation and the market, 0 to 1'),
    chancesEntered: z.boolean().optional().describe('False: the chances are the even odds every project starts with, and nobody has entered any'),
    prismCriteria: z.array(z.object({ name: z.string(), score: z.number().nullable() })),
    brief: z.record(z.string(), z.string()),
    charter: z.record(z.string(), z.string()),
  }),
  risks: z.array(RiskSchema),
  // Optional, as a field that joined v1 later.
  assumptions: z.array(AssumptionSchema).optional().describe('What must be true for the project to work, the untested first. They count in no risk figure'),
  gateReviews: z.array(ReviewSchema),
  notes: z.array(z.string()),
});

export const PromptAnswerSchema = z.object({
  project: z.object({ id: z.string(), name: z.string() }),
  promptVersion: z.string().describe('The version of its wording, which goes with scores given by it'),
  prompt: z.string(),
});
export const RisksAnswerSchema = z.object({ risks: z.array(RiskSchema) });
export const ReviewsAnswerSchema = z.object({ gateReviews: z.array(ReviewSchema) });

/** The parts of a portfolio the answers read, from an export or from the database. */
export type PortfolioData = Pick<ImportedData, 'projects' | 'ideas' | 'portfolio' | 'gateReviews'>;

/** No single project answers to the name or id a caller gave, or the one that does has nothing of the kind asked for. */
export class NoSuchProject extends Error {}

const NOTES = [VALUES_ASSUME_NOW, PS_DISCLAIMER];

/** The data as a page shows it once loaded: every derived number worked out again. */
export function settled(data: PortfolioData): PortfolioData {
  const psModel = data.portfolio?.settings.psModel ?? DEFAULT_PORTFOLIO_SETTINGS.psModel;
  const projects = data.projects.map((project) => ({ ...project, financials: deriveFinancials(project) }));
  return { ...data, projects: rederivePrismResults(projects, psModel) };
}

const countBy = (values: readonly string[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
};

/** Each project as every answer gives it, by id. */
export function summaries(data: PortfolioData): Map<string, ProjectSummary> {
  const ranks = new Map(rankByProductivityIndex(data.projects).map((row) => [row.projectId, row]));
  return new Map(
    data.projects.map((project) => {
      const { financials } = project;
      const calculations = currentEvaluation(project)?.calculations;
      const complete = calculations && isPrismComplete(calculations) ? calculations : null;
      return [
        project.id,
        {
          id: project.id,
          name: project.name,
          stage: project.stage,
          stageLabel: getStageLabel(project.stage, project.processVariant),
          gateNumber: project.gateNumber,
          status: project.status,
          killReason: project.killReason ?? null,
          processVariant: project.processVariant,
          trackType: project.trackType,
          innovationType: project.innovationType,
          lead: project.lead,
          ecv: financials.ecv === null ? null : Math.round(financials.ecv),
          noEcvReason: noEcvReason(project),
          productivityIndex: financials.productivityIndex === undefined ? null : Number(financials.productivityIndex.toFixed(2)),
          rank: ranks.get(project.id)?.rank ?? null,
          noRankReason: isActiveProject(project) ? (noRank(project)?.reason ?? null) : 'Not an open project',
          resourcesRemaining: Math.round(financials.resourcesRemaining),
          resourcesRemainingUnit: financials.resourcesRemainingUnit,
          prismScore: complete && Number(complete.totalScore.toFixed(1)),
          psPrismEstimate: complete && formatPs(complete.ps),
          nextGateDate: project.nextGateDate ?? null,
          openRisks: (project.risks ?? []).filter((risk) => risk.status === 'open').length,
          version: project.updatedAt,
        },
      ];
    }),
  );
}

const riskAnswer = (project: PrismProject, risk: ProjectRisk): z.output<typeof RiskSchema> => ({
  projectId: project.id,
  project: project.name,
  title: risk.title,
  band: riskBand(risk),
  likelihood: risk.likelihood,
  impact: risk.impact,
  category: risk.category,
  status: risk.status,
  owner: risk.owner ?? null,
  mitigation: risk.mitigation ?? null,
  reviewDate: risk.reviewDate ?? null,
});

const assumptionAnswer = ({ text, gate, test, owner, result }: ProjectAssumption): z.output<typeof AssumptionSchema> => ({
  text,
  gate,
  test: test ?? null,
  owner: owner ?? null,
  result: result === undefined ? 'untested' : result.held ? 'held-up' : 'proved-wrong',
  note: result?.note ?? null,
  answeredAt: result?.at ?? null,
});

/** The project a caller means, by id or by name in any case. Throws, naming the choices, for none or for two of one name. */
export function findProject(data: PortfolioData, asked: string): PrismProject {
  const name = asked.trim().toLowerCase();
  const matches = data.projects.filter((project) => project.id === asked || project.name.toLowerCase() === name);
  const [match] = matches;
  if (match && matches.length === 1) return match;
  if (matches.length > 1) throw new NoSuchProject(`${matches.length} projects are called “${asked}”. Ask by id: ${matches.map(({ id }) => id).join(', ')}.`);
  throw new NoSuchProject(`No project is called “${asked}”. list_projects gives the names.`);
}

export function portfolioSummary(data: PortfolioData): z.output<typeof SummaryAnswerSchema> {
  const open = data.projects.filter(isActiveProject);
  const kpis = generatePortfolioKpis(data.projects, data.ideas);
  return {
    portfolio: data.portfolio?.name ?? null,
    projects: data.projects.length,
    openProjects: kpis.activeProjects,
    openByStage: countBy(open.map(({ stage }) => stage)),
    byStatus: countBy(data.projects.map(({ status }) => status)),
    totalEcv: Math.round(kpis.totalPipelineValue),
    projectsWithEcv: kpis.valuedProjects,
    ecvOfUnrankedProjects: Math.round(kpis.unranked.value),
    averagePsPrismEstimate: kpis.avgPs === null ? null : formatPs(kpis.avgPs),
    projectsWithPrismScore: kpis.scoredProjects,
    openRisksByBand: countBy(openRisksAcross(open).map(({ risk }) => riskBand(risk))),
    notes: NOTES,
  };
}

/** The projects, ranked ones first in order of rank. */
export function listProjects(
  data: PortfolioData,
  { status, stage }: { status?: PrismProject['status'] | undefined; stage?: PrismProject['stage'] | undefined },
): z.output<typeof ProjectsAnswerSchema> {
  const projects = [...summaries(data).values()]
    .filter((project) => (status === undefined || project.status === status) && (stage === undefined || project.stage === stage))
    .sort((a, b) => compareNullLast(a.rank, b.rank, 'asc'));
  return { projects, notes: NOTES };
}

export function getProject(data: PortfolioData, asked: string): z.output<typeof ProjectAnswerSchema> {
  const project = findProject(data, asked);
  const { financials } = project;
  const scores = currentEvaluation(project)?.calculations.mainScores ?? {};
  return {
    project: {
      ...summaries(data).get(project.id)!,
      description: project.description,
      sponsor: project.sponsor,
      presentValue: Math.round(financials.pv),
      startDate: project.startDate ?? null,
      targetLaunchDate: project.targetLaunchDate ?? null,
      costs: STAGE_COSTS.map(({ name, field, stage }) => ({ name, estimate: enteredCost(financials, field), spent: financials.actualCostByStage?.[stage] ?? null })),
      cashFlows: financials.cashFlows,
      chances: {
        pf: financials.probabilityFeasibilitySuccess,
        pd: financials.probabilityDevelopmentSuccess,
        pv: financials.probabilityValidationSuccess,
        pc: financials.probabilityCommercialSuccess,
      },
      chancesEntered: !chancesUntouched(financials),
      prismCriteria: PRISM_CRITERIA.map(({ id, name }) => ({ name, score: scores[id] ?? null })),
      brief: project.canvas ?? {},
      charter: project.charter ?? {},
    },
    risks: (project.risks ?? []).map((risk) => riskAnswer(project, risk)),
    assumptions: [...untestedAssumptions(project.assumptions ?? []), ...settledAssumptions(project.assumptions ?? [])].map(assumptionAnswer),
    gateReviews: listGateReviews(data, project.id).gateReviews,
    notes: NOTES,
  };
}

/** What an AI scores a project by: the prompt people copy, which leaves out the team's own scores. */
export function scoringPrompt(data: PortfolioData, asked: string): z.output<typeof PromptAnswerSchema> {
  const project = findProject(data, asked);
  if (!isProductProject(project)) throw new NoSuchProject(notPrism(project));
  return { project: { id: project.id, name: project.name }, promptVersion: PRISM_PROMPT_VERSION, prompt: generatePrismPrompt(project) };
}

export const notPrism = ({ name }: PrismProject): string => `“${name}” is an AI-adoption project. SPARK scores it, not PRISM.`;

/** The open risks of the open projects, most severe first. */
export function listRisks(data: PortfolioData): z.output<typeof RisksAnswerSchema> {
  return { risks: openRisksAcross(data.projects.filter(isActiveProject)).map(({ project, risk }) => riskAnswer(project, risk)) };
}

/** Recorded gate decisions, the latest first. */
export function listGateReviews(data: PortfolioData, asked?: string): z.output<typeof ReviewsAnswerSchema> {
  const only = asked === undefined ? null : findProject(data, asked).id;
  const names = new Map(data.projects.map(({ id, name }) => [id, name]));
  const gateReviews = data.gateReviews
    .toSorted(byRecorded)
    .reverse()
    .filter(({ projectId }) => only === null || projectId === only)
    .map((review) => ({
      projectId: review.projectId,
      project: names.get(review.projectId) ?? review.projectId,
      gateNumber: review.gateNumber,
      reviewDate: review.reviewDate,
      decision: review.decision,
      killReason: review.after?.killReason ?? null,
      rationale: review.rationale,
      decidedBy: review.decidedBy ?? null,
      conditions: (review.conditions ?? []).map(({ text, owner, dueDate, metAt }) => ({ text, owner, dueDate, metAt: metAt ?? null })),
      ecvThen: review.snapshot?.ecv == null ? null : Math.round(review.snapshot.ecv),
    }));
  return { gateReviews };
}
