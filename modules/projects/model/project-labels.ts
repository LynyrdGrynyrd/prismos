import type { EndMarket, LcaStatus, SustainabilityAttribute } from './prism-project';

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
