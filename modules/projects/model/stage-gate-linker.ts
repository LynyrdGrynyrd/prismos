import type { ProcessVariant, StageGateStage } from './prism-project';

const STAGE_LABELS: Record<StageGateStage, string> = {
  'discovery': 'Discovery', 'scoping': 'Scoping', 'business-case': 'Business Case',
  'development': 'Development', 'testing': 'Testing', 'launch': 'Launch', 'post-launch': 'Post-Launch',
};

/**
 * RAPID's names for the stored stages it reuses (S-12). Ongoing production follows Scale to
 * Production but is not formally part of RAPID.
 *
 * @see Cooper, R.G. (2026). "Driving Business Value: A Strategic Framework for AI Adoption and Deployment Success." IEEE EMR, early access.
 */
const RAPID_STAGE_LABELS: Partial<Record<StageGateStage, string>> = {
  'discovery': 'AI Idea',
  'business-case': 'Due Diligence and Business Case (Stage 1)',
  'development': 'Acquisition and Testing (Stage 2)',
  'testing': 'Pilot (Stage 3)',
  'launch': 'Scale to Production (Stage 4)',
  'post-launch': 'Ongoing Production',
};

/** A stage's name; RAPID projects use RAPID's names. */
export function getStageLabel(stage: StageGateStage, variant?: ProcessVariant): string {
  return (variant === 'rapid' ? RAPID_STAGE_LABELS[stage] : undefined) ?? STAGE_LABELS[stage] ?? stage;
}
