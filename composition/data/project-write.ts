import { PrismProjectSchema } from '@/modules/projects/model';
import * as z from '@/shared/lib/zod';

/**
 * One project of a write that stores several, all or none: what takes the place of the stored copy
 * whose `updatedAt` is `base`. A null `base` adds the project, a null `project` removes it.
 */
export const ProjectWriteSchema = z
  .object({ id: z.string(), base: z.string().nullable(), project: PrismProjectSchema.nullable() })
  .refine(({ id, base, project }) => (project ? project.id === id : base !== null), { message: 'names no project' });

export type ProjectWrite = z.output<typeof ProjectWriteSchema>;
