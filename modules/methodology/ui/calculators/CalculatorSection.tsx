import { Card, CardContent } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { CALCULATOR_IDS } from '@/modules/methodology/model/methodology-frameworks';
import { CalculatorWidget } from './CalculatorWidget';

/** A framework page's calculator. It renders on the server, so a framework without one sends no calculator code. */
export function CalculatorSection({ frameworkId }: { frameworkId: string }) {
  if (!CALCULATOR_IDS.has(frameworkId)) return null;

  return (
    <div id="calculator">
      <SectionHeader title="Interactive Calculator" />
      <Card>
        <CardContent className="pt-6">
          <CalculatorWidget frameworkId={frameworkId} />
        </CardContent>
      </Card>
    </div>
  );
}
