import { ScenarioPageContent } from '@/components/scenarios/ScenarioPageContent';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';

export const metadata = {
  title: 'Scenario Sandbox — PrismOS',
  description: 'What-if portfolio analysis using PI-ranked optimization.',
};

export default function ScenariosPage() {
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Scenario Sandbox</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Toggle projects and run the optimizer to explore what-if portfolio configurations.
        </p>
      </div>
      <SectionErrorBoundary fallbackLabel="Scenario Sandbox">
        <ScenarioPageContent />
      </SectionErrorBoundary>
    </div>
  );
}
