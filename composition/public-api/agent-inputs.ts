import * as z from '@/shared/lib/zod';
import { LAST_CASH_FLOW_YEAR } from '@/modules/financials/model';
import { ProjectSummarySchema } from '@/composition/mcp/portfolio-answers';
import { PROJECT_NAME_MAX, RiskCategorySchema, RiskLevelSchema } from '@/modules/projects/model';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';

/** What an agent may send, for the tools and the routes alike. A key that is not here is refused, so a misspelt one is never lost unnoticed. */

const text = (max: number) => z.string().trim().min(1).max(max);
const day = z.iso.date('Send a date as YYYY-MM-DD').refine(hasLikelyYear, YEAR_ERROR);

const project = z.string().describe('The name or the id of the project');

export const AddIdeaSchema = z.strictObject({
  title: text(200),
  description: text(5_000).describe('What it is and who would want it, in plain text'),
  tags: z.array(text(40)).max(10).exactOptional(),
});

export const AddRiskSchema = z.strictObject({
  project,
  title: text(200).describe('What could go wrong, in one sentence'),
  category: RiskCategorySchema,
  likelihood: RiskLevelSchema,
  impact: RiskLevelSchema,
  owner: text(80).exactOptional().describe('Who answers for it, if the person you work for named someone'),
  mitigation: text(2_000).exactOptional(),
  reviewDate: day.exactOptional().describe('When it is next looked at, YYYY-MM-DD'),
});

/** A risk as the route takes it: its address names the project. */
export const RiskBodySchema = AddRiskSchema.omit({ project: true });

/** Past any project's, and far below what the ECV's sums can hold: one that ran over would leave a record nobody can read. */
const AMOUNT_MAX = 1e12;
const amount = z.number().min(0).max(AMOUNT_MAX).nullable().exactOptional();
const byStage = z.strictObject({ feasibility: amount, development: amount, testing: amount, launch: amount });
const chance = z.number('Send a chance from 0 to 1, such as 0.6 for 60%').min(0, 'Send a chance from 0 to 1, such as 0.6 for 60%').max(1, 'Send a chance from 0 to 1, such as 0.6 for 60%').exactOptional();
const YEAR = `Year 0 is the launch year and ${LAST_CASH_FLOW_YEAR} the last, never a calendar year`;
const optionalDay = day.nullable().exactOptional();

export const UpdateProjectSchema = z.strictObject({
  project,
  version: z.string().describe('The version get_project gave. The change is refused when someone has changed the project since'),
  name: text(PROJECT_NAME_MAX).exactOptional(),
  startDate: optionalDay.describe('The day work began, YYYY-MM-DD. null clears a date'),
  nextGateDate: optionalDay,
  targetLaunchDate: optionalDay,
  costs: byStage.exactOptional().describe('What each stage is estimated to cost in all, in dollars. 0 says it costs nothing, null that nobody knows'),
  spent: byStage.exactOptional().describe('What each stage has spent so far, in dollars, in place of the stored amount and not on top of it. null says nobody knows'),
  cashFlows: z
    .array(z.strictObject({ year: z.number().int(YEAR).min(0, YEAR).max(LAST_CASH_FLOW_YEAR, YEAR), amount: z.number().min(-AMOUNT_MAX).max(AMOUNT_MAX) }))
    .max(LAST_CASH_FLOW_YEAR + 1)
    .refine((flows) => new Set(flows.map(({ year }) => year)).size === flows.length, 'It names a year twice')
    .exactOptional()
    .describe(`All the yearly cash flows in dollars, in place of the stored ones. ${YEAR}`),
  chances: z
    .strictObject({ pf: chance, pd: chance, pv: chance, pc: chance })
    .exactOptional()
    .describe('Success of feasibility, development, validation and the market, 0 to 1. pc is commercial success once the product works: it is not Ps, and not the PRISM estimate'),
});

/** The facts as the route takes them: its address names the project. */
export const ProjectBodySchema = UpdateProjectSchema.omit({ project: true });

/** What every change answers. */
export const WriteAnswerSchema = z.object({
  changeId: z.string(),
  record: z.object({ id: z.string(), name: z.string() }).describe('The idea, or the project'),
  changed: z.array(z.object({ field: z.string(), before: z.unknown(), after: z.unknown() })),
  repeated: z.boolean().describe('This token had made this same call before, so nothing changed now'),
  undoneBy: z.string().nullable().describe('Who has taken the change back since. Do not make it again unless they ask'),
  project: ProjectSummarySchema.nullable().describe('The project with its figures worked out again. Null for an idea, or when the figures cannot be read now'),
});
export type WriteAnswer = z.output<typeof WriteAnswerSchema>;
