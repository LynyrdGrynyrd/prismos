import * as z from '@/shared/lib/zod';
import { ProjectAnswerSchema, ProjectsAnswerSchema, ReviewsAnswerSchema, RisksAnswerSchema, SummaryAnswerSchema } from '@/composition/mcp/portfolio-answers';
import { AsOf } from '@/composition/mcp/server';
import { PrismProjectStatusSchema, StageGateStageSchema } from '@/modules/projects/model';

/** What narrows a list: a query the schema refuses gets a 400. */
export const ProjectsQuerySchema = z.strictObject({ status: PrismProjectStatusSchema.optional(), stage: StageGateStageSchema.optional() });
export const ReviewsQuerySchema = z.strictObject({ project: z.string().optional() });

export const ProblemSchema = z.object({ title: z.string(), status: z.number() });

const queryParameters = (query: z.ZodObject) =>
  Object.entries(z.toJSONSchema(query).properties ?? {}).map(([name, schema]) => ({ name, in: 'query', required: false, schema }));

const ENDPOINTS = [
  { path: '/portfolio', summary: 'Counts by stage and status, total ECV, average chance of success, open risks by band', answer: SummaryAnswerSchema, parameters: [] },
  { path: '/projects', summary: 'Every project, best rank first', answer: ProjectsAnswerSchema, parameters: queryParameters(ProjectsQuerySchema) },
  {
    path: '/projects/{id}',
    summary: 'One project in full, by its id or its name',
    answer: ProjectAnswerSchema,
    parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  },
  { path: '/risks', summary: 'The open risks of the open projects, most severe first', answer: RisksAnswerSchema, parameters: [] },
  { path: '/gate-reviews', summary: 'Recorded gate decisions, the latest first', answer: ReviewsAnswerSchema, parameters: queryParameters(ReviewsQuerySchema) },
] as const;

const problem = (description: string) => ({ description, content: { 'application/problem+json': { schema: z.toJSONSchema(ProblemSchema) } } });

/** The API's description, made from the schemas its answers are checked with. */
export function openApi(version: string) {
  return {
    openapi: '3.1.0',
    info: { title: 'PrismOS', version, description: 'Read-only. A figure that does not exist yet is null, with the reason beside it.' },
    servers: [{ url: '/api/v1' }],
    security: [{ token: [] }],
    components: { securitySchemes: { token: { type: 'http', scheme: 'bearer', description: 'A token from Settings, API' } } },
    paths: Object.fromEntries(
      ENDPOINTS.map(({ path, summary, answer, parameters }) => [
        path,
        {
          get: {
            summary,
            parameters,
            responses: {
              200: { description: 'The answer', content: { 'application/json': { schema: z.toJSONSchema(answer.extend(AsOf)) } } },
              ...(parameters.length > 0 && { 400: problem('A parameter is not one the API knows') }),
              401: problem('No token, or one that does not work'),
              404: problem('Nothing by that name'),
              429: problem('Too many calls this minute: Retry-After says how long to wait'),
              500: problem('The server could not read the portfolio'),
            },
          },
        },
      ]),
    ),
  };
}
