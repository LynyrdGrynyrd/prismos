import { z } from 'zod';

export interface SubFactor {
  id: string;
  name: string;
  desc: string;
}

export interface Criterion {
  id: string;
  name: string;
  weight: number;
  subFactors: SubFactor[];
}

export const PRISM_CRITERIA: Criterion[] = [
  {
    id: 'PA',
    name: 'Product Advantage',
    weight: 2.8,
    subFactors: [
      { id: 'PA1', name: 'Unique features', desc: 'Low: Me-too | High: Differentiated' },
      { id: 'PA2', name: 'Superior quality', desc: 'Low: Same as comp. | High: Clearly superior' },
      { id: 'PA3', name: 'Better value proposition', desc: 'Low: No clear value | High: Compelling value' },
    ],
  },
  {
    id: 'MA',
    name: 'Market Attractiveness',
    weight: 1.8,
    subFactors: [
      { id: 'MA1', name: 'Market size/potential', desc: 'Low: Small, niche | High: Large, significant' },
      { id: 'MA2', name: 'Market growth rate', desc: 'Low: Stagnant | High: High-growth' },
      { id: 'MA3', name: 'Competition intensity', desc: 'Low: Intense competition | High: Weak/no competition' },
    ],
  },
  {
    id: 'LMS',
    name: 'Leverages Marketing Strengths',
    weight: 1.4,
    subFactors: [
      { id: 'LMS1', name: 'Fit with distribution channels', desc: 'Low: New channels needed | High: Uses existing' },
      { id: 'LMS2', name: 'Alignment with sales force', desc: 'Low: No leverage | High: Strong leverage' },
      { id: 'LMS3', name: 'Marketing strategy compatibility', desc: 'Low: Contradicts | High: Aligns perfectly' },
    ],
  },
  {
    id: 'LTS',
    name: 'Leverages Technology Strengths',
    weight: 1.4,
    subFactors: [
      { id: 'LTS1', name: 'Manufacturing compatibility', desc: 'Low: New facilities | High: Uses existing' },
      { id: 'LTS2', name: 'R&D resource fit', desc: 'Low: New skills | High: Leverages existing' },
      { id: 'LTS3', name: 'Technology alignment', desc: 'Low: Unfamiliar tech | High: Deep expertise' },
    ],
  },
  {
    id: 'CNL',
    name: 'Customer Need Level',
    weight: 1.4,
    subFactors: [
      { id: 'CNL1', name: 'Problem urgency', desc: 'Low: Minor inconvenience | High: Must-have solution' },
      { id: 'CNL2', name: 'Need clarity', desc: 'Low: Vague | High: Clear, well-understood' },
      { id: 'CNL3', name: 'Customer base size', desc: 'Low: Few customers | High: Broad base' },
    ],
  },
  {
    id: 'TF',
    name: 'Technical Feasibility',
    weight: 0.8,
    subFactors: [
      { id: 'TF1', name: 'Technical gap size', desc: 'Low: Major invention | High: Incremental change' },
      { id: 'TF2', name: 'Technical hurdles', desc: 'Low: Many, unknown | High: Few, understood' },
      { id: 'TF3', name: 'Resource availability', desc: 'Low: None | High: Readily available' },
    ],
  },
  {
    id: 'EF',
    name: 'Environmental Factors',
    weight: 0.4,
    subFactors: [
      { id: 'EF1', name: 'Regulatory hurdles', desc: 'Low: Many, complex | High: Few, simple' },
      { id: 'EF2', name: 'Approval time/cost', desc: 'Low: Long, expensive | High: Quick, cheap' },
    ],
  },
];

export const SUB_WEIGHTS: Record<string, number[]> = {
  PA: [4, 3, 3],
  MA: [3.5, 3.5, 3],
  LMS: [4, 3, 3],
  LTS: [4, 3, 3],
  CNL: [4, 3, 3],
  TF: [4, 3, 3],
  EF: [5, 5],
};

export const DEBATE_ZONE_THRESHOLD = 1.5;
export const PS_REGRESSION_SLOPE = 1.29;
export const PS_REGRESSION_INTERCEPT = 27.61;

export const RaterSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(['human', 'ai-generated']),
  scores: z.record(z.string(), z.number().min(0).max(10)),
});

export const CashFlowSchema = z.object({
  id: z.string(),
  year: z.number(),
  value: z.number(),
});

export const FinancialsSchema = z.object({
  developmentCost: z.number(),
  commercializationCost: z.number(),
  discountRate: z.number(),
  cashFlows: z.array(CashFlowSchema),
});

export const CalculationsSchema = z.object({
  mainScores: z.record(z.string(), z.number()),
  totalScore: z.number(),
  ps: z.number(),
  pv: z.number(),
  ecv: z.number(),
});

export const ScenarioSchema = z.object({
  scenarioId: z.string(),
  name: z.string(),
  evaluationMode: z.enum(['individual', 'group']),
  raters: z.array(RaterSchema),
  financials: FinancialsSchema,
  calculations: CalculationsSchema,
});

export const PrismEvaluationSchema = z.object({
  id: z.string(),
  evaluationDate: z.string(),
  triggeredBy: z.enum(['gate-review', 'idea-triage', 'portfolio-rank']),
  scenarios: z.array(ScenarioSchema),
  activeScenarioId: z.string(),
});

export type Rater = z.infer<typeof RaterSchema>;
export type CashFlow = z.infer<typeof CashFlowSchema>;
export type Financials = z.infer<typeof FinancialsSchema>;
export type Calculations = z.infer<typeof CalculationsSchema>;
export type Scenario = z.infer<typeof ScenarioSchema>;
export type PrismEvaluation = z.infer<typeof PrismEvaluationSchema>;

export function emptyScores(): Record<string, number> {
  return Object.fromEntries(
    PRISM_CRITERIA.flatMap((criterion) => criterion.subFactors.map((subFactor) => [subFactor.id, 0])),
  );
}
