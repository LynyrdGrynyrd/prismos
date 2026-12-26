import * as z from '@/shared/lib/zod';
import { ProjectAnswerSchema, ProjectsAnswerSchema, ReviewsAnswerSchema, RisksAnswerSchema, SummaryAnswerSchema } from '@/composition/mcp/portfolio-answers';
import { AsOf } from '@/composition/mcp/server';
import { AddIdeaSchema, RiskBodySchema, WriteAnswerSchema } from './agent-inputs';
import { PrismProjectStatusSchema, StageGateStageSchema } from '@/modules/projects/model';

/** What narrows a list: a query the schema refuses gets a 400. */
export const ProjectsQuerySchema = z.strictObject({ status: PrismProjectStatusSchema.optional(), stage: StageGateStageSchema.optional() });
export const ReviewsQuerySchema = z.strictObject({ project: z.string().optional() });

export const ProblemSchema = z.object({ title: z.string(), status: z.number() });

const queryParameters = (query: z.ZodObject) =>
  Object.entries(z.toJSONSchema(query).properties ?? {}).map(([name, schema]) => ({ name, in: 'query', required: false, schema }));

const PROJECT_ID = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };

const ENDPOINTS = [
  { path: '/portfolio', summary: 'Counts by stage and status, total ECV, average chance of success, open risks by band', answer: SummaryAnswerSchema, parameters: [] },
  { path: '/projects', summary: 'Every project, best rank first', answer: ProjectsAnswerSchema, parameters: queryParameters(ProjectsQuerySchema) },
  {
    path: '/projects/{id}',
    summary: 'One project in full, by its id or its name',
    answer: ProjectAnswerSchema,
    parameters: [PROJECT_ID],
  },
  { path: '/risks', summary: 'The open risks of the open projects, most severe first', answer: RisksAnswerSchema, parameters: [] },
  { path: '/gate-reviews', summary: 'Recorded gate decisions, the latest first', answer: ReviewsAnswerSchema, parameters: queryParameters(ReviewsQuerySchema) },
] as const;

/** What a token that writes may send. */
const CHANGES = [
  { path: '/ideas', summary: 'Adds an idea to the inbox', body: AddIdeaSchema, parameters: [] },
  { path: '/projects/{id}/risks', summary: 'Adds an open risk to a project, by its id or its name. Takes a director', body: RiskBodySchema, parameters: [PROJECT_ID] },
] as const;

const problem = (description: string) => ({ description, content: { 'application/problem+json': { schema: z.toJSONSchema(ProblemSchema) } } });

/** The API's description, made from the schemas its answers are checked with. */
export function openApi(version: string) {
  const changed = (description: string) => ({ description, content: { 'application/json': { schema: z.toJSONSchema(WriteAnswerSchema) } } });
  return {
    openapi: '3.1.0',
    info: { title: 'Pippin', version, description: 'A figure that does not exist yet is null, with the reason beside it. Only a token made to write may POST, for what its member’s role allows.' },
    servers: [{ url: '/api/v1' }],
    security: [{ token: [] }],
    components: { securitySchemes: { token: { type: 'http', scheme: 'bearer', description: 'A token from Settings, API' } } },
    paths: {
      ...Object.fromEntries(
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
      ...Object.fromEntries(
        CHANGES.map(({ path, summary, body, parameters }) => [
          path,
          {
            post: {
              summary,
              parameters,
              requestBody: { required: true, content: { 'application/json': { schema: z.toJSONSchema(body, { io: 'input' }) } } },
              responses: {
                200: changed('This token had made this same call before: nothing changed now'),
                201: changed('It was added'),
                400: problem('What was sent is not valid: the title names the field'),
                401: problem('No token, or one that does not work'),
                403: problem('The token only reads, or its member’s role may not do this'),
                404: problem('Nothing by that name'),
                409: problem('It is there already'),
                413: problem('The body is over 64 KB'),
                429: problem('Too many calls this minute, or changes this day'),
                500: problem('The server could not save the change: the same call again adds nothing twice'),
              },
            },
          },
        ]),
      ),
    },
  };
}
