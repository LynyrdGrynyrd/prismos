'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { Card, CardContent } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { CALCULATOR_IDS } from '@/modules/methodology/model/methodology-frameworks';

const PrismCalculator = dynamic(() => import('./PrismCalculator').then(m => ({ default: m.PrismCalculator })));
const EcvStandardCalculator = dynamic(() => import('./EcvStandardCalculator').then(m => ({ default: m.EcvStandardCalculator })));
const EcvGateCalculator = dynamic(() => import('./EcvGateCalculator').then(m => ({ default: m.EcvGateCalculator })));
const ProductivityIndexCalculator = dynamic(() => import('./ProductivityIndexCalculator').then(m => ({ default: m.ProductivityIndexCalculator })));
const NpviCalculator = dynamic(() => import('./NpviCalculator').then(m => ({ default: m.NpviCalculator })));
const ProbabilityCalculator = dynamic(() => import('./ProbabilityCalculator').then(m => ({ default: m.ProbabilityCalculator })));
const FuzzyPayoffCalculator = dynamic(() => import('./FuzzyPayoffCalculator').then(m => ({ default: m.FuzzyPayoffCalculator })));
const SuccessScreenCalculator = dynamic(() => import('./SuccessScreenCalculator').then(m => ({ default: m.SuccessScreenCalculator })));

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

export function CalculatorSection({ frameworkId }: { frameworkId: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#calculator') {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  if (!CALCULATOR_IDS.has(frameworkId)) return null;

  return (
    <div id="calculator" ref={ref}>
      <SectionHeader title="Interactive Calculator" />
      <Card>
        <CardContent className="pt-6">
          <CalculatorWidget frameworkId={frameworkId} />
        </CardContent>
      </Card>
    </div>
  );
}
