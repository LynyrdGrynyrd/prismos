import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { and, desc, eq, gt } from 'drizzle-orm';
import { countIdea } from '@/composition/data/api/idea-limit';
import { RefusedWrite, TooManyToday } from '@/composition/data/api/refused-write';
import { createDrizzleDAL, type ServerDAL } from '@/composition/data/dal-server';
import { findProject, notPrism, summaries } from '@/composition/mcp/portfolio-answers';
import type { Db } from '@/db/client';
import { agentChanges, apiTokens, user } from '@/db/schema';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { DEFAULT_PS_MODEL, calculateAllPrism, toCriterionScores } from '@/modules/prism/model';
import {
  AiRunOutputSchema,
  currentEvaluation,
  deriveFinancials,
  editRefusal,
  isProductProject,
  newRisk,
  settleProject,
  type PrismEvaluationModel,
  type PrismProject,
  type PrismRater,
  type ProjectRisk,
} from '@/modules/projects/model';
import type { ApiCaller } from '@/platform/auth/api-tokens';
import { normalizeRole } from '@/platform/auth/auth-user';
import { hasPermission, type Permission } from '@/platform/auth/permissions';
import { newId } from '@/shared/lib/new-id';
import type * as z from '@/shared/lib/zod';
import type { AddAiScoresSchema, AddIdeaSchema, AddRiskSchema, UpdateProjectSchema, WriteAnswer } from './agent-inputs';
import { CHANCES_SET, FACTS, type FactField } from './project-facts';
import { readPortfolio } from './read-portfolio';

/** What an agent changed, as `agentChanges.changes` keeps it. Something added has no `before`. */
export type FieldChange =
  | { field: 'idea'; before: null; after: IdeaModel }
  | { field: 'risk'; before: null; after: ProjectRisk }
  | { field: 'aiRun'; before: null; after: { id: string; name: string; scores: Record<string, number> } }
  | FactChange;
export interface FactChange {
  field: FactField;
  before: unknown;
  after: unknown;
}

/** The changes people and agents are shown: not when the chances were entered, which only Undo needs. */
export const shown = (changes: string): FieldChange[] => (JSON.parse(changes) as FieldChange[]).filter(({ field }) => field !== CHANCES_SET);

/** What each tool takes of its member's role, how a refusal says it, and what the app asks of whoever takes the change back. */
export const AGENT_TOOLS = {
  add_idea: { takes: 'submit:ideas', does: 'add ideas', undoTakes: 'manage:ideas' },
  add_risk: { takes: 'edit:projects', does: 'add risks, which takes a director', undoTakes: 'edit:projects' },
  update_project: { takes: 'edit:projects', does: 'change a project, which takes a director', undoTakes: 'edit:projects' },
  add_ai_scores: { takes: 'run:prism', does: 'add scores, which takes an evaluator or a director', undoTakes: 'edit:projects' },
} as const satisfies Record<string, { takes: Permission; does: string; undoTakes: Permission }>;
export type AgentTool = keyof typeof AGENT_TOOLS;

/** The most changes the agents of one member make in a day (a Pippin convention), so one that goes wrong stops. */
export const AGENT_CHANGES_A_DAY = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

interface Made {
  record: { id: string; name: string };
  changes: FieldChange[];
}

/**
 * One change by an agent, all of it or nothing. One transaction reads the member's role as it is now, looks
 * for the same call made before, keeps the day's limit, makes the change and records it. Every query in
 * there goes through `tx`: one on `db` would wait for the transaction to end, and so for ever.
 */
async function change(
  db: Db,
  caller: ApiCaller,
  tool: AgentTool,
  input: object,
  make: (dal: ServerDAL, member: { name: string; may: (permission: Permission) => boolean }) => Promise<Made>,
): Promise<WriteAnswer> {
  if (!caller.mayWrite) throw new RefusedWrite(403, 'This token only reads. A token that also writes is made in Settings, API.');
  const requestKey = createHash('sha256').update(JSON.stringify([caller.tokenId, tool, input])).digest('hex');
  const { row, repeated } = await db.transaction(async (tx) => {
    // By the token, so that one revoked since the call came in changes nothing.
    const [member] = await tx.select({ name: user.name, email: user.email, role: user.role }).from(apiTokens).innerJoin(user, eq(user.id, apiTokens.userId)).where(eq(apiTokens.id, caller.tokenId));
    if (!member) throw new RefusedWrite(403, 'This token was revoked.');
    const role = normalizeRole(member.role);
    const may = (permission: Permission) => hasPermission(role, permission);
    if (!may(AGENT_TOOLS[tool].takes)) throw new RefusedWrite(403, `The member who made this token may not ${AGENT_TOOLS[tool].does}.`);

    const [before] = await tx.select().from(agentChanges).where(eq(agentChanges.requestKey, requestKey));
    if (before) return { row: before, repeated: true };

    const memberName = member.name.trim() || member.email;
    const now = Date.now();
    const today = and(eq(agentChanges.userId, caller.userId), gt(agentChanges.at, now - DAY_MS));
    const [hundredth] = await tx.select({ at: agentChanges.at }).from(agentChanges).where(today).orderBy(desc(agentChanges.at)).limit(1).offset(AGENT_CHANGES_A_DAY - 1);
    if (hundredth) throw new TooManyToday(`The agents of ${memberName} have made ${AGENT_CHANGES_A_DAY} changes in a day, the most there may be. Go on tomorrow.`, hundredth.at);
    const { record, changes } = await make(createDrizzleDAL(tx), { name: memberName, may });
    const [made] = await tx
      .insert(agentChanges)
      .values({
        id: newId(),
        requestKey,
        at: now,
        userId: caller.userId,
        memberName,
        tokenName: caller.tokenName,
        tool,
        recordId: record.id,
        recordName: record.name,
        changes: JSON.stringify(changes),
      })
      .returning();
    return { row: made!, repeated: false };
  });
  // The change stands: when another record cannot be read, the figures are left out and it is no error.
  const figures = tool === 'add_idea' ? null : await readPortfolio(createDrizzleDAL(db)).catch(() => null);
  return {
    changeId: row.id,
    record: { id: row.recordId, name: row.recordName },
    changed: shown(row.changes),
    repeated,
    undoneBy: row.undoneBy,
    project: (figures && summaries(figures.data).get(row.recordId)) ?? null,
  };
}

/** The stored project an agent means, its figures worked out as a page does on load. */
async function projectFor(dal: ServerDAL, asked: string): Promise<PrismProject> {
  const project = (await dal.projects.get(asked)) ?? findProject({ projects: await dal.projects.list(), ideas: [], portfolio: null, gateReviews: [] }, asked);
  return { ...project, financials: deriveFinancials(project) };
}

/** Always later than the stored version, whose time may come from a browser that runs ahead: open pages see the change by it. */
const versionAfter = (project: PrismProject) => new Date(Math.max(Date.now(), Date.parse(project.updatedAt) + 1)).toISOString();

/** Stores an edit by the rules every edit of a project follows. */
export async function saveEdit(dal: ServerDAL, before: PrismProject, edited: PrismProject): Promise<void> {
  const refused = editRefusal(edited, before);
  if (refused) throw new RefusedWrite(400, refused);
  await dal.projects.update(before.id, settleProject(edited, before, versionAfter(before)), before.updatedAt);
}

/** The project with these facts, each as `FACTS` writes it. */
export const withFacts = (project: PrismProject, facts: { field: FactField; value: unknown }[]): PrismProject =>
  facts.reduce((next, { field, value }) => FACTS[field].write(next, value), project);

/** The dates the app's own form holds to an order: a project does not launch before it starts. */
export const isOrdered = (field: FactField): boolean => field === 'startDate' || field === 'targetLaunchDate';
export const launchesTooEarly = ({ startDate, targetLaunchDate }: PrismProject): boolean => startDate !== undefined && targetLaunchDate !== undefined && targetLaunchDate < startDate;

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const addIdea = (db: Db, caller: ApiCaller, input: z.output<typeof AddIdeaSchema>): Promise<WriteAnswer> =>
  change(db, caller, 'add_idea', input, async (dal, member) => {
    // It quotes no stored idea: anybody may write one, and an agent reads this.
    if ((await dal.ideas.list()).some(({ title, status }) => status !== 'declined' && sameTitle(title, input.title))) {
      throw new RefusedWrite(409, `An idea called “${input.title}” is already there. Nothing was added.`);
    }
    if (!member.may('manage:ideas')) countIdea(caller.userId);
    const now = new Date().toISOString();
    const idea: IdeaModel = { id: newId(), ...input, submittedBy: member.name, agent: caller.tokenName, submittedAt: now, status: 'submitted', createdAt: now, updatedAt: now };
    await dal.ideas.create(idea);
    return { record: { id: idea.id, name: idea.title }, changes: [{ field: 'idea', before: null, after: idea }] };
  });

export const addRisk = (db: Db, caller: ApiCaller, input: z.output<typeof AddRiskSchema>): Promise<WriteAnswer> =>
  change(db, caller, 'add_risk', input, async (dal) => {
    const { project: asked, ...fields } = input;
    const project = await projectFor(dal, asked);
    const { risks = [] } = project;
    if (risks.some(({ title, status }) => status === 'open' && sameTitle(title, fields.title))) {
      throw new RefusedWrite(409, `“${project.name}” already has an open risk called “${fields.title}”. Nothing was added.`);
    }
    const risk: ProjectRisk = { id: newId(), agent: caller.tokenName, ...newRisk(fields, new Date().toISOString()) };
    await saveEdit(dal, project, { ...project, risks: [...risks, risk] });
    return { record: project, changes: [{ field: 'risk', before: null, after: risk }] };
  });

/** What was sent, by the fact's name: `{ costs: { testing: 0 } }` is `['costs.testing', 0]`. */
function factsSent({ project: _asked, version: _version, costs = {}, spent = {}, chances = {}, ...rest }: z.output<typeof UpdateProjectSchema>): [FactField, unknown][] {
  const { cashFlows, ...others } = rest;
  const grouped = Object.entries({ costs, spent, chances }).flatMap(([group, values]) => Object.entries(values).map(([key, value]) => [`${group}.${key}`, value]));
  return [
    ...Object.entries(others),
    ...(cashFlows ? [['cashFlows', cashFlows.toSorted((a, b) => a.year - b.year)]] : []),
    ...grouped,
    // Every name in the schema is one of `FACTS`, which a test holds it to.
  ] as [FactField, unknown][];
}

/** Changes facts of a project. ECV, PI and rank follow from them, as after any edit. */
export const updateProject = (db: Db, caller: ApiCaller, input: z.output<typeof UpdateProjectSchema>): Promise<WriteAnswer> =>
  change(db, caller, 'update_project', input, async (dal) => {
    const project = await projectFor(dal, input.project);
    if (Date.parse(project.updatedAt) !== Date.parse(input.version)) {
      throw new RefusedWrite(409, `“${project.name}” has changed since that version. Call get_project again, check that your change still holds, and send its new version.`);
    }
    const changes: FactChange[] = factsSent(input)
      .map(([field, after]) => ({ field, before: FACTS[field].read(project), after }))
      .filter(({ before, after }) => !isDeepStrictEqual(before, after));
    if (changes.length === 0) throw new RefusedWrite(400, 'That is what the project says already. Nothing was changed.');
    if (changes.some(({ field }) => field.startsWith('chances.'))) {
      changes.push({ field: CHANCES_SET, before: FACTS[CHANCES_SET].read(project), after: new Date().toISOString() });
    }
    const edited = withFacts(project, changes.map(({ field, after }) => ({ field, value: after })));
    if (changes.some(({ field }) => isOrdered(field)) && launchesTooEarly(edited)) throw new RefusedWrite(400, 'The launch is before the start date.');
    await saveEdit(dal, project, edited);
    return { record: project, changes };
  });

/** The most runs agents keep on one project (a Pippin convention): each can hold pages of text, and a page saves the project whole. */
export const AGENT_RUNS_MAX = 10;

/**
 * Adds a PRISM run as an AI rater beside the people. It takes the way an evaluator's own scores do, whatever
 * the member's role, so it can change nothing else; an AI run never counts in the team's score or Ps.
 */
export const addAiScores = (db: Db, caller: ApiCaller, input: z.output<typeof AddAiScoresSchema>): Promise<WriteAnswer> =>
  change(db, caller, 'add_ai_scores', input, async (dal, member) => {
    const { project: asked, model, promptVersion, scores, ...output } = input;
    const project = await projectFor(dal, asked);
    if (!isProductProject(project)) throw new RefusedWrite(400, notPrism(project));
    const now = new Date().toISOString();
    const first = { raters: [], raterScores: [] };
    const evaluation: PrismEvaluationModel = currentEvaluation(project) ?? {
      id: newId(), projectId: project.id, name: 'Initial Evaluation', mode: 'individual', ...first, calculations: calculateAllPrism(first, DEFAULT_PS_MODEL), createdAt: now, updatedAt: now,
    };
    const { raters } = evaluation;
    if (raters.filter((rater) => rater.aiRun?.source === 'agent').length >= AGENT_RUNS_MAX) {
      throw new RefusedWrite(409, `“${project.name}” holds ${AGENT_RUNS_MAX} runs from agents, the most there may be. A person can remove one on its PRISM page.`);
    }
    const earlier = raters.filter((rater) => rater.model?.toLowerCase() === model.toLowerCase()).length;
    const run: PrismRater = {
      id: newId(),
      name: `${model} run ${earlier + 1}`,
      type: 'ai-generated',
      userId: caller.userId,
      model,
      scoredAt: now,
      aiRun: { source: 'agent', promptId: null, promptVersion, pastedAt: now, ...(Object.keys(output).length > 0 && { output: AiRunOutputSchema.parse(output) }) },
    };
    const scored = { ...evaluation, raters: [...raters, run], raterScores: [...evaluation.raterScores, { raterId: run.id, criterionScores: toCriterionScores(scores) }] };
    const others = project.prismEvaluations.filter(({ id }) => id !== evaluation.id);
    // The merge writes the scorer's name on their own card: it keeps the one it has.
    const card = raters.find((rater) => rater.type === 'human' && rater.userId === caller.userId);
    const scorer = { userId: caller.userId, name: card?.name ?? member.name, mayEdit: false };
    await dal.projects.save(project.id, { ...project, prismEvaluations: [...others, scored], updatedAt: versionAfter(project) }, project.updatedAt, scorer);
    return { record: project, changes: [{ field: 'aiRun', before: null, after: { id: run.id, name: run.name, scores } }] };
  });
