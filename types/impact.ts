import { z } from 'zod';

export const ImpactCategoryEnum = z.enum([
  'jobs-created',
  'jobs-retained',
  'workforce-trained',
  'research-funding-attracted',
  'capital-invested',
  'patents-filed',
  'companies-formed',
  'economic-impact',
]);

export const ImpactEntrySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  fundingSourceId: z.string().optional(),
  category: ImpactCategoryEnum,
  value: z.number(),
  unit: z.string(),
  date: z.string(),
  evidenceNote: z.string().optional(),
  reportedBy: z.string().optional(),
  federalTarget: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ImpactCategory = z.infer<typeof ImpactCategoryEnum>;
export type ImpactEntry = z.infer<typeof ImpactEntrySchema>;
