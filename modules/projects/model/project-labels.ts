import type { EndMarket, InnovationType, LcaStatus, PrismProject, ProcessVariant, SustainabilityAttribute, TrackType } from './prism-project';
import { isProductProject } from './project-lifecycle';

export const END_MARKET_LABELS: Record<EndMarket, string> = {
  packaging: 'Packaging',
  healthcare: 'Healthcare',
  transportation: 'Transportation',
  'building-construction': 'Building & Construction',
  consumer: 'Consumer',
  'electrical-electronics': 'Electrical & Electronics',
  industrial: 'Industrial',
  energy: 'Energy',
};

export const LCA_STATUS_LABELS: Record<LcaStatus, string> = {
  none: 'No LCA yet',
  preliminary: 'Preliminary',
  full: 'Full',
  'updated-with-test-data': 'Updated with test data',
};

export const SUSTAINABILITY_LABELS: Record<SustainabilityAttribute, string> = {
  'recycled-content': 'Recycled Content',
  'bio-based': 'Bio-Based',
  'design-for-recycling': 'Design for Recycling',
  lightweighting: 'Lightweighting',
  'energy-efficiency': 'Energy Efficiency',
  'safer-chemistry': 'Safer Chemistry',
};

/** RAPID (AI adoption, S-12) and TD (technology development) are acronyms; the other names read as words. */
export const PROCESS_VARIANT_LABELS: Record<ProcessVariant, string> = {
  full: 'Full',
  lite: 'Lite',
  xpress: 'Xpress',
  td: 'TD',
  rapid: 'RAPID',
};

export const TRACK_TYPE_LABELS: Record<TrackType, string> = {
  commercial: 'Commercial',
  'technology-development': 'Technology Development',
  'ai-adoption': 'AI Adoption',
};

/** A lane per innovation type, and one for AI-adoption projects, which have none (S-12). */
export type ProjectLane = InnovationType | 'ai-adoption';

export const PROJECT_LANES: readonly ProjectLane[] = ['incremental', 'adjacent', 'transformational', 'radical', 'ai-adoption'];

export const PROJECT_LANE_LABELS: Record<ProjectLane, string> = {
  incremental: 'Incremental',
  adjacent: 'Adjacent',
  transformational: 'Transformational',
  radical: 'Radical',
  'ai-adoption': 'AI Adoption',
};

/** The lane a project's roadmap row or list group sits in. */
export function projectLane(project: Pick<PrismProject, 'trackType' | 'innovationType'>): ProjectLane {
  return isProductProject(project) ? project.innovationType : 'ai-adoption';
}

/** Said where an ECV or a PI would show for an AI-adoption project, which has neither (S-12, `deriveFinancials`). */
export const AI_ADOPTION_NO_ECV = 'Not computed for AI-adoption projects';
