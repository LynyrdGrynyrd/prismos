'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { SectionHeader } from '@/components/shared/SectionHeader';

const CALCULATOR_IDS = new Set([
  'prism',
  'ecv-standard',
  'ecv-gate-specific',
  'productivity-index',
  'npvi',
  'fuzzy-payoff',
]);

const PrismCalculator = dynamic(() => import('./PrismCalculator').then(m => ({ default: m.PrismCalculator })));
const EcvStandardCalculator = dynamic(() => import('./EcvStandardCalculator').then(m => ({ default: m.EcvStandardCalculator })));
const EcvGateCalculator = dynamic(() => import('./EcvGateCalculator').then(m => ({ default: m.EcvGateCalculator })));
const ProductivityIndexCalculator = dynamic(() => import('./ProductivityIndexCalculator').then(m => ({ default: m.ProductivityIndexCalculator })));
const NpviCalculator = dynamic(() => import('./NpviCalculator').then(m => ({ default: m.NpviCalculator })));
const FuzzyPayoffCalculator = dynamic(() => import('./FuzzyPayoffCalculator').then(m => ({ default: m.FuzzyPayoffCalculator })));

function CalculatorWidget({ frameworkId }: { frameworkId: string }) {
  switch (frameworkId) {
    case 'prism': return <PrismCalculator />;
    case 'ecv-standard': return <EcvStandardCalculator />;
    case 'ecv-gate-specific': return <EcvGateCalculator />;
    case 'productivity-index': return <ProductivityIndexCalculator />;
    case 'npvi': return <NpviCalculator />;
    case 'fuzzy-payoff': return <FuzzyPayoffCalculator />;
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
      <SectionHeader title="Interactive Calculator" badge="Try it live" />
      <Card>
        <CardHeader className="pb-3">
          <p className="text-sm text-muted-foreground">
            Enter values below to see results instantly. No project required.
          </p>
        </CardHeader>
        <CardContent>
          <CalculatorWidget frameworkId={frameworkId} />
        </CardContent>
      </Card>
    </div>
  );
}
