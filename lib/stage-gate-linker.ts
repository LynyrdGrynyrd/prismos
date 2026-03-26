import type { StageGateStage } from '@/types/prism-project';

const STAGE_TO_GATE: Record<StageGateStage, number> = {
  'discovery': 1, 'scoping': 2, 'business-case': 3,
  'development': 3, 'testing': 4, 'launch': 5, 'post-launch': 5,
};

const STAGE_LABELS: Record<StageGateStage, string> = {
  'discovery': 'Discovery', 'scoping': 'Scoping', 'business-case': 'Business Case',
  'development': 'Development', 'testing': 'Testing', 'launch': 'Launch', 'post-launch': 'Post-Launch',
};

export function getGateForStage(stage: StageGateStage): number {
  return STAGE_TO_GATE[stage] ?? 1;
}

export function getStageLabel(stage: StageGateStage): string {
  return STAGE_LABELS[stage] ?? stage;
}
