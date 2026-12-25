import { listProjects } from '@/composition/mcp/portfolio-answers';
import { ProjectsQuerySchema } from '@/composition/public-api/openapi';
import { apiAnswer, problem, queryOf } from '../_answer';

export function GET(req: Request) {
  const query = ProjectsQuerySchema.safeParse(queryOf(req));
  if (!query.success) return problem(400, 'The query takes a status and a stage. openapi.json lists their values.');
  return apiAnswer(req, (data) => listProjects(data, query.data));
}
