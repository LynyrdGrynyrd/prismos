import { listRisks } from '@/composition/mcp/portfolio-answers';
import { apiAnswer } from '../_answer';

export const GET = (req: Request) => apiAnswer(req, listRisks);
