import { HydrationGate } from '@/composition/providers/HydrationGate';
import { ScenarioPageContent } from '@/modules/scenarios/ui/ScenarioPageContent';
import { SectionErrorBoundary } from '@/shared/components/error-boundary';

export const metadata = {
  title: 'Scenario Sandbox — PrismOS',
  description: 'What-if portfolio analysis using PI-ranked optimization.',
};

export default function ScenariosPage() {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Scenario Sandbox</h1>
      </div>
      <SectionErrorBoundary fallbackLabel="Scenario Sandbox">
        <HydrationGate>
          <ScenarioPageContent />
        </HydrationGate>
      </SectionErrorBoundary>
    </div>
  );
}
