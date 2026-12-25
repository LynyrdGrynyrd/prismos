import { PrismProjectSchema } from '@/modules/projects/model';
import * as z from '@/shared/lib/zod';

/**
 * One project of a write that stores several, all or none: what takes the place of the stored copy
 * whose `updatedAt` is `base`. A null `base` adds the project, a null `project` removes it.
 */
export const ProjectWriteSchema = z
  .object({ id: z.string(), base: z.string().refine((base) => !Number.isNaN(Date.parse(base)), { message: 'is not a date' }).nullable(), project: PrismProjectSchema.nullable() })
  .refine(({ id, base, project }) => (project ? project.id === id : base !== null), { message: 'names no project' });

export type ProjectWrite = z.output<typeof ProjectWriteSchema>;

/** The projects of one write, each named once. */
export const ProjectWritesSchema = z
  .array(ProjectWriteSchema)
  .refine((writes) => new Set(writes.map(({ id }) => id)).size === writes.length, { message: 'names a project twice' });
