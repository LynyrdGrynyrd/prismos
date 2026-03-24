import { z } from 'zod';
import { PrismEvaluationSchema } from './prism';

export const GateStatusEnum = z.enum(['idle', 'in-review']);
export const ProjectTypeEnum = z.enum(['xpress', 'light', 'full']);
export const PriorityLevelEnum = z.enum(['high', 'medium', 'low']);
export const ProjectStatusEnum = z.enum(['active', 'paused', 'pivoted', 'closed']);
export const ClosureReasonEnum = z.enum(['budget', 'technical', 'strategic', 'partner', 'regulatory', 'other']);
export const HelpNeededCategoryEnum = z.enum(['funding', 'mentorship', 'technical', 'partnerships', 'regulatory']);

export type GateStatus = z.infer<typeof GateStatusEnum>;
export type ProjectType = z.infer<typeof ProjectTypeEnum>;
export type PriorityLevel = z.infer<typeof PriorityLevelEnum>;
export type ProjectStatus = z.infer<typeof ProjectStatusEnum>;
export type ClosureReason = z.infer<typeof ClosureReasonEnum>;
export type HelpNeededCategory = z.infer<typeof HelpNeededCategoryEnum>;

export const TaskSchema = z.object({
  id: z.string(),
  description: z.string(),
  startDate: z.string().optional(),
  dueDate: z.string(),
  completed: z.boolean(),
  assignedTo: z.string().optional(),
  priority: PriorityLevelEnum.optional(),
  dependencies: z.array(z.string()).optional(),
});

export const MilestoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  date: z.string(),
});

export const DeliverableSchema = z.object({
  id: z.string(),
  name: z.string(),
  completed: z.boolean(),
});

export const DocumentSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  type: z.string(),
  uploadedAt: z.string(),
});

export const RiskSchema = z.object({
  id: z.string(),
  projectId: z.string().optional(),
  description: z.string(),
  likelihood: z.number().min(1).max(5),
  impact: z.number().min(1).max(5),
  score: z.number(),
  owner: z.string(),
  mitigation: z.string(),
  status: z.enum(['active', 'mitigated', 'accepted', 'closed']),
  category: z.string().optional(),
});

export const TeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  allocation: z.number().min(0).max(100),
});

export const StakeholderSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  interest: z.string().optional(),
});

export const RevenueProjectionSchema = z.object({
  year: z.number(),
  amount: z.number(),
});

export const AuditLogEntrySchema = z.object({
  timestamp: z.string(),
  user: z.string(),
  change: z.string(),
});

export const TRLEntrySchema = z.object({
  level: z.number().min(1).max(9),
  date: z.string(),
  evidence: z.string(),
  assessedBy: z.string().optional(),
});

export const PreCompetitiveBoundarySchema = z.object({
  scope: z.string(),
  exclusions: z.string(),
  dataAccessPolicy: z.string(),
  publicationPolicy: z.string().optional(),
  approvedBy: z.string().optional(),
  approvedDate: z.string().optional(),
});

export interface Comment {
  id: string;
  user: string;
  timestamp: string;
  text: string;
  replies?: Comment[];
}

export const CommentSchema: z.ZodType<Comment> = z.lazy(() =>
  z.object({
    id: z.string(),
    user: z.string(),
    timestamp: z.string(),
    text: z.string(),
    replies: z.array(CommentSchema).optional(),
  }),
);

export const ClosureReportSchema = z.object({
  reason: ClosureReasonEnum,
  lessonsLearned: z.string(),
  fundingDisposition: z.string(),
  closedAt: z.string(),
  closedBy: z.string(),
});

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  stageTemplateId: z.string(),
  stageId: z.string(),
  gateStatus: GateStatusEnum,
  projectType: ProjectTypeEnum,
  priority: PriorityLevelEnum,
  status: ProjectStatusEnum,
  sector: z.string(),
  productLine: z.string().optional(),
  fundingSource: z.string().optional(),
  fundingAmount: z.number().optional(),
  tier: z.string().optional(),
  partnerName: z.string(),
  projectLead: z.string().optional(),
  leadAllocation: z.number().min(0).max(100).optional(),
  market: z.string().max(200).optional(),
  helpNeeded: z.array(HelpNeededCategoryEnum).optional(),
  sciNoteLink: z.string().url().optional(),
  images: z.array(z.string()).optional(),
  documents: z.array(DocumentSchema).optional(),
  strategicGoalIds: z.array(z.string()).optional(),
  teamMembers: z.array(TeamMemberSchema),
  stakeholders: z.array(StakeholderSchema),
  startDate: z.string().optional(),
  targetCompletionDate: z.string().optional(),
  tasks: z.array(TaskSchema),
  milestones: z.array(MilestoneSchema),
  deliverables: z.array(DeliverableSchema),
  risks: z.array(RiskSchema),
  budgetCapEx: z.number().optional(),
  budgetOpEx: z.number().optional(),
  revenueProjections: z.array(RevenueProjectionSchema),
  evaluations: z.array(PrismEvaluationSchema),
  currentTRL: z.number().min(1).max(9).optional(),
  trlHistory: z.array(TRLEntrySchema).optional(),
  preCompetitiveBoundary: PreCompetitiveBoundarySchema.optional(),
  closureReport: ClosureReportSchema.optional(),
  auditLog: z.array(AuditLogEntrySchema),
  comments: z.array(CommentSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Task = z.infer<typeof TaskSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Deliverable = z.infer<typeof DeliverableSchema>;
export type Document = z.infer<typeof DocumentSchema>;
export type Risk = z.infer<typeof RiskSchema>;
export type TeamMember = z.infer<typeof TeamMemberSchema>;
export type Stakeholder = z.infer<typeof StakeholderSchema>;
export type RevenueProjection = z.infer<typeof RevenueProjectionSchema>;
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>;
export type TRLEntry = z.infer<typeof TRLEntrySchema>;
export type PreCompetitiveBoundary = z.infer<typeof PreCompetitiveBoundarySchema>;
export type ClosureReport = z.infer<typeof ClosureReportSchema>;
export type Project = z.infer<typeof ProjectSchema>;
