import { z } from 'zod';

export const GovernanceEventTypeEnum = z.enum([
  'board-meeting',
  'committee-meeting',
  'advisory-council',
  'review-panel',
  'federal-reporting-deadline',
  'grant-deadline',
  'other',
]);

export const GovernanceEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: GovernanceEventTypeEnum,
  date: z.string(),
  time: z.string().optional(),
  location: z.string().optional(),
  description: z.string().optional(),
  agendaItems: z.array(z.string()).optional(),
  attendees: z.array(z.string()).optional(),
  relatedSnapshotId: z.string().optional(),
  prepNotes: z.string().optional(),
  completed: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type GovernanceEventType = z.infer<typeof GovernanceEventTypeEnum>;
export type GovernanceEvent = z.infer<typeof GovernanceEventSchema>;
