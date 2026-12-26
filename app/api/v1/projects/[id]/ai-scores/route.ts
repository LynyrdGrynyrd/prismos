import { AiScoresBodySchema } from '@/composition/public-api/agent-inputs';
import { addAiScores } from '@/composition/public-api/agent-writes';
import { apiWrite } from '../../../_write';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: project } = await params;
  return apiWrite(req, AiScoresBodySchema, (db, caller, run) => addAiScores(db, caller, { project, ...run }));
}
