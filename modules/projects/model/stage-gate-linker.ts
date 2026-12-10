import type { StageGateStage } from './prism-project';

const STAGE_LABELS: Record<StageGateStage, string> = {
  'discovery': 'Discovery', 'scoping': 'Scoping', 'business-case': 'Business Case',
  'development': 'Development', 'testing': 'Testing', 'launch': 'Launch', 'post-launch': 'Post-Launch',
};

export function getStageLabel(stage: StageGateStage): string {
  return STAGE_LABELS[stage] ?? stage;
}
