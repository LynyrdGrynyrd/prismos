import { RiskBodySchema } from '@/composition/public-api/agent-inputs';
import { addRisk } from '@/composition/public-api/agent-writes';
import { apiWrite } from '../../../_write';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: project } = await params;
  return apiWrite(req, RiskBodySchema, (db, caller, risk) => addRisk(db, caller, { project, ...risk }));
}
