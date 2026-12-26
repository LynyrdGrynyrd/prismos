import { AddIdeaSchema } from '@/composition/public-api/agent-inputs';
import { addIdea } from '@/composition/public-api/agent-writes';
import { apiWrite } from '../_write';

export const POST = (req: Request) => apiWrite(req, AddIdeaSchema, addIdea);
