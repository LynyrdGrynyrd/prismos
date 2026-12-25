import { listGateReviews } from '@/composition/mcp/portfolio-answers';
import { ReviewsQuerySchema } from '@/composition/public-api/openapi';
import { apiAnswer, problem, queryOf } from '../_answer';

export function GET(req: Request) {
  const query = ReviewsQuerySchema.safeParse(queryOf(req));
  if (!query.success) return problem(400, 'The query takes a project, by id or name.');
  return apiAnswer(req, (data) => listGateReviews(data, query.data.project));
}
