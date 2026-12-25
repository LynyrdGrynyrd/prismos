import { openApi } from '@/composition/public-api/openapi';
import { getDb } from '@/db/client';
import { version } from '@/package.json';
import { problem } from '../_answer';

/** What the API offers. It holds no data, so it takes no token. */
export const GET = () => (getDb() ? Response.json(openApi(version)) : problem(404, 'This PrismOS keeps its data in the browser, so it has no API.'));
