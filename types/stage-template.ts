import { z } from 'zod';

export const StageDefinitionSchema = z.object({
  id: z.string(),
  name: z.string(),
  order: z.number(),
  color: z.string(),
  gateRequired: z.boolean(),
});

export const StageTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  stages: z.array(StageDefinitionSchema),
  isBuiltIn: z.boolean(),
});

export type StageDefinition = z.infer<typeof StageDefinitionSchema>;
export type StageTemplate = z.infer<typeof StageTemplateSchema>;

export const BUILT_IN_TEMPLATES: StageTemplate[] = [
  {
    id: 'pic-default',
    name: 'PIC Default',
    description: 'Standard innovation pipeline for PIC portfolio projects',
    isBuiltIn: true,
    stages: [
      { id: 'ideation', name: 'Ideation', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'feasibility', name: 'Feasibility', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'development', name: 'Development', order: 2, color: '#06b6d4', gateRequired: true },
      { id: 'execution', name: 'Execution', order: 3, color: '#10b981', gateRequired: true },
      { id: 'commercialization', name: 'Commercialization', order: 4, color: '#f59e0b', gateRequired: true },
      { id: 'completed', name: 'Completed', order: 5, color: '#6b7280', gateRequired: false },
      { id: 'on-hold', name: 'On-Hold', order: 6, color: '#ef4444', gateRequired: false },
    ],
  },
  {
    id: 'grant-lifecycle',
    name: 'Grant Lifecycle',
    description: 'Federal/state grant management lifecycle',
    isBuiltIn: true,
    stages: [
      { id: 'pre-award', name: 'Pre-Award', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'award-active', name: 'Award Active', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'execution', name: 'Execution', order: 2, color: '#10b981', gateRequired: false },
      { id: 'reporting', name: 'Reporting', order: 3, color: '#f59e0b', gateRequired: true },
      { id: 'closeout', name: 'Closeout', order: 4, color: '#6b7280', gateRequired: true },
    ],
  },
  {
    id: 'startup-accelerator',
    name: 'Startup/Accelerator',
    description: 'Synthe6 and startup accelerator progression',
    isBuiltIn: true,
    stages: [
      { id: 'application', name: 'Application', order: 0, color: '#8b5cf6', gateRequired: false },
      { id: 'cohort', name: 'Cohort', order: 1, color: '#3b82f6', gateRequired: true },
      { id: 'pilot', name: 'Pilot', order: 2, color: '#06b6d4', gateRequired: true },
      { id: 'scale', name: 'Scale', order: 3, color: '#10b981', gateRequired: true },
      { id: 'graduate', name: 'Graduate', order: 4, color: '#6b7280', gateRequired: false },
    ],
  },
];
