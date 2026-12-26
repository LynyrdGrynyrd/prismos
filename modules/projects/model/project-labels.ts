import type { EndMarket, InnovationType, KillReason, LcaStatus, MarketNewness, PrismProject, ProcessVariant, SustainabilityAttribute, TechnologyNewness, TrackType } from './prism-project';
import { labelize } from '@/shared/lib/format-utils';
import { isProductProject, wentElsewhere } from './project-lifecycle';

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

export const KILL_REASON_LABELS: Record<KillReason, string> = {
  technical: 'Technical',
  market: 'Market',
  priorities: 'Priorities',
  'licensed-out': 'Licensed out',
  'spun-out': 'Spun out',
};

/** A project's status in a word: "Killed", or for one that goes on elsewhere "Licensed out" or "Spun out". */
export function statusText(project: Pick<PrismProject, 'status' | 'killReason'>): string {
  return project.killReason && wentElsewhere(project) ? KILL_REASON_LABELS[project.killReason] : labelize(project.status);
}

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

/** Both axes of the Newness / Risk Matrix run base, familiar, new. */
export const NEWNESS_LABELS: Record<TechnologyNewness | MarketNewness, string> = {
  base: 'Base',
  familiar: 'Familiar',
  new: 'New',
};

/** What each technology rating says about the company, for the picker. */
export const TECHNOLOGY_NEWNESS_CHOICES: Record<TechnologyNewness, string> = {
  base: 'Base: in our products today',
  familiar: 'Familiar: known, not in our products',
  new: 'New to us',
};

/** What each market rating says about the company, for the picker. */
export const MARKET_NEWNESS_CHOICES: Record<MarketNewness, string> = {
  base: 'Base: we sell to it today',
  familiar: 'Familiar: known, not sold to',
  new: 'New to us',
};

/** RAPID (AI adoption) and TD (technology development) are acronyms; the other names read as words. */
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

/** A lane per innovation type, and one for AI-adoption projects, which have none. */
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
