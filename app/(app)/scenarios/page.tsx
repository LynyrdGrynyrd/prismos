import { HydrationGate } from '@/composition/providers/HydrationGate';
import { ScenarioPageContent } from '@/modules/scenarios/ui/ScenarioPageContent';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata = {
  title: 'Scenario Sandbox — PrismOS',
  description: 'What-if portfolio analysis using PI-ranked optimization.',
};

export default function ScenariosPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Scenario Sandbox" />
      <SectionErrorBoundary fallbackLabel="Scenario Sandbox">
        <HydrationGate>
          <ScenarioPageContent />
        </HydrationGate>
      </SectionErrorBoundary>
    </div>
  );
}
