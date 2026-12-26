import * as z from '@/shared/lib/zod';
import { ProjectSummarySchema } from '@/composition/mcp/portfolio-answers';
import { RiskCategorySchema, RiskLevelSchema } from '@/modules/projects/model';
import { YEAR_ERROR, hasLikelyYear } from '@/shared/lib/format-utils';

/** What an agent may send, for the tools and the routes alike. A key that is not here is refused, so a misspelt one is never lost unnoticed. */

const text = (max: number) => z.string().trim().min(1).max(max);
const day = z.iso.date('Send a date as YYYY-MM-DD').refine(hasLikelyYear, YEAR_ERROR);

export const AddIdeaSchema = z.strictObject({
  title: text(200),
  description: text(5_000).describe('What it is and who would want it, in plain text'),
  tags: z.array(text(40)).max(10).exactOptional(),
});

export const AddRiskSchema = z.strictObject({
  project: z.string().describe('The name or the id of the project'),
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
