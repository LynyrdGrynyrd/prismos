'use client';

import dynamic from 'next/dynamic';

const PrismCalculator = dynamic(() => import('./PrismCalculator').then(m => ({ default: m.PrismCalculator })));
const EcvStandardCalculator = dynamic(() => import('./EcvStandardCalculator').then(m => ({ default: m.EcvStandardCalculator })));
const EcvGateCalculator = dynamic(() => import('./EcvGateCalculator').then(m => ({ default: m.EcvGateCalculator })));
const ProductivityIndexCalculator = dynamic(() => import('./ProductivityIndexCalculator').then(m => ({ default: m.ProductivityIndexCalculator })));
const NpviCalculator = dynamic(() => import('./NpviCalculator').then(m => ({ default: m.NpviCalculator })));
const ProbabilityCalculator = dynamic(() => import('./ProbabilityCalculator').then(m => ({ default: m.ProbabilityCalculator })));
const FuzzyPayoffCalculator = dynamic(() => import('./FuzzyPayoffCalculator').then(m => ({ default: m.FuzzyPayoffCalculator })));
const SuccessScreenCalculator = dynamic(() => import('./SuccessScreenCalculator').then(m => ({ default: m.SuccessScreenCalculator })));

/** The calculator of one framework, loaded on its own. */
export function CalculatorWidget({ frameworkId }: { frameworkId: string }) {
  switch (frameworkId) {
    case 'prism': return <PrismCalculator />;
    case 'ecv-standard': return <EcvStandardCalculator />;
    case 'ecv-gate-specific': return <EcvGateCalculator />;
    case 'success-probabilities': return <ProbabilityCalculator />;
    case 'productivity-index': return <ProductivityIndexCalculator />;
    case 'npvi': return <NpviCalculator />;
    case 'fuzzy-payoff': return <FuzzyPayoffCalculator />;
    case 'success-screen': return <SuccessScreenCalculator />;
    default: return null;
  }
}
