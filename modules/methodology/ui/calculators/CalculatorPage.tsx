import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { PageHeader } from '@/shared/components/PageHeader';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { CalculatorWidget } from './CalculatorSection';

/** One calculator on a page of its own, linked to the framework that explains it. */
export function CalculatorPage({ framework }: { framework: MethodologyFramework }) {
  return (
    <div className="space-y-6">
      <PageHeader
        title={`${framework.shortName} Calculator`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/methodology/${framework.id}`}>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              How It Works
            </Link>
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-6">
          <CalculatorWidget frameworkId={framework.id} />
        </CardContent>
      </Card>
    </div>
  );
}
