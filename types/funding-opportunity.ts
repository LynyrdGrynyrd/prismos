import { z } from 'zod';

export const FundingOpportunityStageEnum = z.enum([
  'researching',
  'shortlisted',
  'writing',
  'submitted',
  'under-review',
  'awarded',
  'declined',
]);

export const ProgramOfficerSchema = z.object({
  name: z.string(),
  email: z.string().email().optional(),
  lastContact: z.string().optional(),
  notes: z.string().optional(),
});

export const FundingOpportunitySchema = z.object({
  id: z.string(),
  title: z.string(),
  agency: z.string(),
  description: z.string().optional(),
  amount: z.number().min(0),
  matchRequired: z.number().min(0).optional(),
  deadline: z.string().optional(),
  stage: FundingOpportunityStageEnum,
  awardProbability: z.number().min(0).max(100),
  requirements: z.string().optional(),
  programOfficer: ProgramOfficerSchema.optional(),
  projectIds: z.array(z.string()),
  notes: z.string().optional(),
  submittedDate: z.string().optional(),
  decisionDate: z.string().optional(),
  awardedFundingSourceId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type FundingOpportunityStage = z.infer<typeof FundingOpportunityStageEnum>;
export type ProgramOfficer = z.infer<typeof ProgramOfficerSchema>;
export type FundingOpportunity = z.infer<typeof FundingOpportunitySchema>;
