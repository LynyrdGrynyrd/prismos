import { portfolioSummary } from '@/composition/mcp/portfolio-answers';
import { apiAnswer } from '../_answer';

export const GET = (req: Request) => apiAnswer(req, portfolioSummary);
