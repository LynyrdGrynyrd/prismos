import { getProject } from '@/composition/mcp/portfolio-answers';
import { apiAnswer } from '../../_answer';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return apiAnswer(req, (data) => getProject(data, id));
}
