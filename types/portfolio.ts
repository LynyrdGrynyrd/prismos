import { z } from 'zod';
import { GovernanceEventSchema } from './governance-event';
import { GeneratedReportSchema } from './report-template';
import { StageTemplateSchema } from './stage-template';

export const PartnerHealthSchema = z.object({
  computed: z.enum(['green', 'yellow', 'red']),
  override: z
    .object({
      status: z.enum(['green', 'yellow', 'red']),
      note: z.string(),
      setBy: z.string(),
      setAt: z.string(),
    })
    .optional(),
});

export const ContactSchema = z.object({
  id: z.string(),
  name: z.string(),
  title: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  notes: z.string().optional(),
});

export const RelationshipStatusSchema = z.object({
  stage: z.enum(['prospect', 'active', 'dormant', 'closed']),
  lastEngagement: z.string().optional(),
  nextAction: z.string().optional(),
  nextActionDate: z.string().optional(),
  notes: z.string().optional(),
});

export const PartnerSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['cornerstone', 'investing', 'research', 'community']),
  logoUrl: z.string().optional(),
  website: z.string().url().optional(),
  sector: z.string().optional(),
  projects: z.array(z.string()),
  contacts: z.array(ContactSchema),
  relationship: RelationshipStatusSchema.optional(),
  health: PartnerHealthSchema.optional(),
});

export const FundingSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  source: z.string(),
  totalAmount: z.number(),
  matchAmount: z.number().optional(),
  status: z.string(),
  awardDate: z.string().optional(),
});

export const GovernanceLeaderSchema = z.object({
  name: z.string(),
  title: z.string(),
  org: z.string(),
});

export const GovernanceStructureSchema = z.object({
  leadershipCommittee: z.object({
    established: z.string(),
    coChairs: z.array(GovernanceLeaderSchema),
    viceChair: GovernanceLeaderSchema.optional(),
  }),
  advisoryCouncil: z.object({
    established: z.string(),
    memberCount: z.number(),
  }),
  operationalStaff: z.array(
    z.object({
      name: z.string(),
      title: z.string(),
    }),
  ),
});

export const PerformanceTargetsSchema = z.object({
  deadline: z.string(),
  metrics: z.record(z.string(), z.number()),
});

export const QuarterlySnapshotSchema = z.object({
  id: z.string(),
  quarter: z.string(),
  capturedAt: z.string(),
  projectCounts: z.record(z.string(), z.number()),
  projectsByStatus: z.record(z.enum(['active', 'paused', 'pivoted', 'closed']), z.number()),
  sectorDistribution: z.record(z.string(), z.number()),
  totalFunding: z.number(),
  fundingBySource: z.record(z.string(), z.number()),
  kpiProgress: z.record(z.string(), z.number()),
  riskSummary: z.object({
    high: z.number(),
    medium: z.number(),
    low: z.number(),
  }),
  partnerHealth: z.object({
    green: z.number(),
    yellow: z.number(),
    red: z.number(),
  }),
  ideasCount: z.object({
    submitted: z.number(),
    promoted: z.number(),
    declined: z.number(),
  }),
  pipelineValue: z.number(),
});

export const TimelineMilestoneSchema = z.object({
  date: z.string(),
  label: z.string(),
  status: z.enum(['complete', 'in-progress', 'planned']),
  category: z.string(),
});

export const InfrastructureItemSchema = z.object({
  projectId: z.string(),
  projectName: z.string(),
  location: z.string(),
  fundingAmount: z.number(),
  status: z.string(),
  constructionStart: z.string().optional(),
  operationsStart: z.string().optional(),
  specs: z.object({
    squareFootage: z.number().optional(),
    processBays: z.number().optional(),
    bayTypes: z.array(z.string()).optional(),
    maxReactorVolume: z.string().optional(),
    batchScale: z.string().optional(),
    highBayHeight: z.string().optional(),
  }).optional(),
  manager: z.string().optional(),
});

export const InvestingPartnerSchema = z.object({
  name: z.string(),
  url: z.string().optional(),
  logo: z.string().optional(),
});

export const RiskRegisterEntrySchema = z.object({
  id: z.string(),
  description: z.string(),
  likelihood: z.number().min(1).max(5),
  impact: z.number().min(1).max(5),
  category: z.string(),
  mitigation: z.string(),
  owner: z.string(),
  status: z.string(),
});

export const FundingAllocationSchema = z.object({
  sourceId: z.string(),
  amount: z.number(),
  percentage: z.number().optional(),
  notes: z.string().optional(),
});

export const PortfolioConfigSchema = z.object({
  fundingSources: z.array(FundingSourceSchema),
  governanceStructure: GovernanceStructureSchema,
  performanceTargets: PerformanceTargetsSchema,
  quarterlySnapshots: z.array(QuarterlySnapshotSchema),
  governanceEvents: z.array(GovernanceEventSchema),
  generatedReports: z.array(GeneratedReportSchema),
  partnerEcosystem: z.array(PartnerSchema),
  investingPartners: z.array(InvestingPartnerSchema),
  timelineMilestones: z.array(TimelineMilestoneSchema),
  infrastructure: z.array(InfrastructureItemSchema),
  riskRegister: z.array(RiskRegisterEntrySchema),
  stageTemplates: z.array(StageTemplateSchema),
});

export type Contact = z.infer<typeof ContactSchema>;
export type RelationshipStatus = z.infer<typeof RelationshipStatusSchema>;
export type PartnerHealth = z.infer<typeof PartnerHealthSchema>;
export type Partner = z.infer<typeof PartnerSchema>;
export type FundingSource = z.infer<typeof FundingSourceSchema>;
export type GovernanceStructure = z.infer<typeof GovernanceStructureSchema>;
export type PerformanceTargets = z.infer<typeof PerformanceTargetsSchema>;
export type QuarterlySnapshot = z.infer<typeof QuarterlySnapshotSchema>;
export type TimelineMilestone = z.infer<typeof TimelineMilestoneSchema>;
export type InfrastructureItem = z.infer<typeof InfrastructureItemSchema>;
export type InvestingPartner = z.infer<typeof InvestingPartnerSchema>;
export type RiskRegisterEntry = z.infer<typeof RiskRegisterEntrySchema>;
export type FundingAllocation = z.infer<typeof FundingAllocationSchema>;
export type PortfolioConfig = z.infer<typeof PortfolioConfigSchema>;
