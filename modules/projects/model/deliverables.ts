import * as z from '@/shared/lib/zod';

/**
 * Stage-gate process stage names.
 * Note: "Stage-Gate" is a registered trademark of Stage-Gate International (Robert Cooper's company).
 * Use lowercase "stage-gate process" in descriptive UI text.
 */
export const StageGateStageSchema = z.enum([
  'discovery',
  'scoping',
  'business-case',
  'development',
  'testing',
  'launch',
  'post-launch',
]);
export type StageGateStage = z.infer<typeof StageGateStageSchema>;

export const DeliverableStatusSchema = z.enum(['draft', 'ready', 'approved']);
export type DeliverableStatus = z.output<typeof DeliverableStatusSchema>;

export const DELIVERABLE_STATUS_LABELS: Record<DeliverableStatus, string> = {
  draft: 'Draft',
  ready: 'Ready for gate',
  approved: 'Approved',
};

export const DELIVERABLE_TITLE_MAX = 120;
export const DELIVERABLE_URL_MAX = 2048;
export const DELIVERABLE_OWNER_MAX = 80;
export const DELIVERABLES_MAX = 50;

/** Allow only http:// and https:// URLs with a non-empty host. */
export function isSafeDeliverableUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const ProjectDeliverableSchema = z.object({
  id: z.string().min(1),
  stage: StageGateStageSchema,
  title: z.string().trim().min(1).max(DELIVERABLE_TITLE_MAX),
  url: z.string().trim().min(1).max(DELIVERABLE_URL_MAX).refine(isSafeDeliverableUrl, 'Enter an http:// or https:// URL.'),
  status: DeliverableStatusSchema,
  owner: z.string().trim().min(1).max(DELIVERABLE_OWNER_MAX).exactOptional(),
  updatedAt: z.string().min(1),
});
export type ProjectDeliverable = z.output<typeof ProjectDeliverableSchema>;

export function deliverablesForStage(
  deliverables: readonly ProjectDeliverable[] | undefined,
  stage: StageGateStage,
): ProjectDeliverable[] {
  return (deliverables ?? []).filter((item) => item.stage === stage);
}
