import * as z from '@/shared/lib/zod';
import { ProjectAnswerSchema, ProjectsAnswerSchema, PromptAnswerSchema, ReviewsAnswerSchema, RisksAnswerSchema, SummaryAnswerSchema } from '@/composition/mcp/portfolio-answers';
import { AsOf } from '@/composition/mcp/server';
import { AddIdeaSchema, AiScoresBodySchema, ProjectBodySchema, RiskBodySchema, WriteAnswerSchema } from './agent-inputs';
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
  { path: '/projects/{id}/scoring-prompt', summary: "How to score a project with PRISM, without the team's own scores", answer: PromptAnswerSchema, parameters: [PROJECT_ID] },
  { path: '/risks', summary: 'The open risks of the open projects, most severe first', answer: RisksAnswerSchema, parameters: [] },
  { path: '/gate-reviews', summary: 'Recorded gate decisions, the latest first', answer: ReviewsAnswerSchema, parameters: queryParameters(ReviewsQuerySchema) },
] as const;

/** What a token that writes may send. */
const CHANGES = [
  { method: 'post', path: '/ideas', summary: 'Adds an idea to the inbox', body: AddIdeaSchema, parameters: [] },
  { method: 'post', path: '/projects/{id}/risks', summary: 'Adds an open risk to a project, by its id or its name. Takes a director', body: RiskBodySchema, parameters: [PROJECT_ID] },
  {
    method: 'patch',
    path: '/projects/{id}',
    summary: 'Changes facts of a project, by its id or its name, and leaves the rest as it is. ECV, PI and rank follow. Takes a director',
    body: ProjectBodySchema,
    parameters: [PROJECT_ID],
  },
  {
    method: 'post',
    path: '/projects/{id}/ai-scores',
    summary: "Adds a PRISM run as an AI rater, by the wording of the project's scoring-prompt. Takes an evaluator or a director",
    body: AiScoresBodySchema,
    parameters: [PROJECT_ID],
  },
] as const;

const problem = (description: string) => ({ description, content: { 'application/problem+json': { schema: z.toJSONSchema(ProblemSchema) } } });

/** The API's description, made from the schemas its answers are checked with. */
export function openApi(version: string) {
  const changed = (description: string) => ({ description, content: { 'application/json': { schema: z.toJSONSchema(WriteAnswerSchema) } } });
  const paths: Record<string, Record<string, object>> = {};
  for (const { path, summary, answer, parameters } of ENDPOINTS) {
    paths[path] = {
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
    };
  }
  for (const { method, path, summary, body, parameters } of CHANGES) {
    paths[path] = {
      ...paths[path],
      [method]: {
        summary,
        parameters,
        requestBody: { required: true, content: { 'application/json': { schema: z.toJSONSchema(body, { io: 'input' }) } } },
        responses: {
          200: changed(method === 'patch' ? 'It was changed, or this token had made this same call before' : 'This token had made this same call before: nothing changed now'),
          ...(method === 'post' && { 201: changed('It was added') }),
          400: problem('What was sent is not valid: the title names the field'),
          401: problem('No token, or one that does not work'),
          403: problem('The token only reads, or its member’s role may not do this'),
          404: problem('Nothing by that name'),
          409: problem(method === 'patch' ? 'The project has changed since that version' : 'It is there already'),
          413: problem('The body is over 64 KB'),
          429: problem('Too many calls this minute, or changes this day: Retry-After says how long to wait'),
          500: problem('The server could not save the change: the same call again changes nothing twice'),
        },
      },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Pippin', version, description: 'A figure that does not exist yet is null, with the reason beside it. Only a token made to write may POST or PATCH, for what its member’s role allows.' },
    servers: [{ url: '/api/v1' }],
    security: [{ token: [] }],
    components: { securitySchemes: { token: { type: 'http', scheme: 'bearer', description: 'A token from Settings, API' } } },
    paths,
  };
}
