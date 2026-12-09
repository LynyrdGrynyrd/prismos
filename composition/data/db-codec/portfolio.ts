import type { portfolios } from '@/db/schema';
import type { Portfolio } from '@/modules/portfolio/model/prism-portfolio';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { type EntityCodec, nowIso } from './codec';

export const portfolioCodec: EntityCodec<Portfolio, typeof portfolios> = {
  entity: 'portfolio',
  schema: PortfolioSchema,
  fields: {
    id: { column: 'id', encoding: 'value' },
    name: { column: 'name', encoding: 'value' },
    description: { column: 'description', encoding: 'value', ifNull: () => '' },
    settings: { column: 'settings', encoding: 'json', ifNull: () => ({}) },
    createdAt: { column: 'createdAt', encoding: 'epochMs', ifNull: nowIso },
    updatedAt: { column: 'updatedAt', encoding: 'epochMs', ifNull: nowIso },
  },
  noColumn: {
    // Stored inside the settings JSON.
    strategicBuckets: ({ settings }) =>
      typeof settings === 'object' && settings !== null && 'strategicBuckets' in settings
        ? settings.strategicBuckets
        : [],
  },
};
