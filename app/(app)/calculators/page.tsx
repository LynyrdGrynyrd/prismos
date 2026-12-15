import type { Metadata } from 'next';
import { CalculatorIndex } from '@/modules/methodology/ui/calculators/CalculatorIndex';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Calculators | PrismOS',
  description: "Calculators for Cooper's PRISM, ECV, productivity index, NPVI and Fuzzy Pay-Off.",
};

export default function CalculatorsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Calculators" />

      <CalculatorIndex />
    </div>
  );
}
