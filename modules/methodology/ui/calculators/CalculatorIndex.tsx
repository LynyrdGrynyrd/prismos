import Link from 'next/link';
import { Calculator } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/shared/ui/card';
import { CALCULATOR_IDS, METHODOLOGY_FRAMEWORKS } from '@/modules/methodology/model/methodology-frameworks';

const CALCULATOR_FRAMEWORKS = METHODOLOGY_FRAMEWORKS.filter((framework) => CALCULATOR_IDS.has(framework.id));

/** The Calculators page: one card per calculator, each opening its own page. */
export function CalculatorIndex() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {CALCULATOR_FRAMEWORKS.map((framework) => (
        <li key={framework.id}>
          <Link href={`/calculators/${framework.id}`} className="group block h-full">
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base group-hover:underline">
                  <Calculator className="h-4 w-4 shrink-0 text-navy-800 dark:text-slate-300" aria-hidden="true" />
                  <h2>{framework.shortName}</h2>
                </CardTitle>
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
