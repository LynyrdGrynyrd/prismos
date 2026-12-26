import { getProject } from '@/composition/mcp/portfolio-answers';
import { ProjectBodySchema } from '@/composition/public-api/agent-inputs';
import { updateProject } from '@/composition/public-api/agent-writes';
import { apiAnswer } from '../../_answer';
import { apiWrite } from '../../_write';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return apiAnswer(req, (data) => getProject(data, id));
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: project } = await params;
  return apiWrite(req, ProjectBodySchema, (db, caller, facts) => updateProject(db, caller, { project, ...facts }), 200);
}
