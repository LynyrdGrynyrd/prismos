import { HydrationGate } from '@/composition/providers/HydrationGate';
import { StrategyPage } from '@/modules/strategy/ui/StrategyPage';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata = {
  title: 'Strategy | PrismOS',
  description: 'Portfolio objectives, key results and strategic bucket targets.',
};

export default function StrategyRoute() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Strategy" />
      <SectionErrorBoundary fallbackLabel="Strategy">
        <HydrationGate>
          <StrategyPage />
        </HydrationGate>
      </SectionErrorBoundary>
    </div>
  );
}
