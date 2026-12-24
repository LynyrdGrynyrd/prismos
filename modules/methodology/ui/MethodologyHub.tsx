import Link from 'next/link';
import { ArrowRight, BookOpen, Calculator, FlaskConical } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import {
  CALCULATOR_IDS,
  COOPER_FRAMEWORKS,
  COMPLEMENTARY_FRAMEWORKS,
} from '@/modules/methodology/model/methodology-frameworks';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { TERMS } from '@/shared/lib/terms';
import { CATEGORY_BADGE_CLASS } from './category-badge';

const CATEGORY_LABEL: Record<string, string> = {
  cooper: 'Cooper',
  complementary: 'Complementary',
};

function FrameworkCard({ framework }: { framework: MethodologyFramework }) {
  return (
    <Link href={`/methodology/${framework.id}`} className="group">
      <Card className="h-full transition-shadow hover:shadow-md flex flex-col">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            {/* Each card heads its framework under the section's h2 (C-16). */}
            <CardTitle className="text-base">
              <h3>{framework.shortName}</h3>
            </CardTitle>
            <Badge
              variant="outline"
              className={CATEGORY_BADGE_CLASS[framework.category]}
            >
              {CATEGORY_LABEL[framework.category]}
            </Badge>
          </div>
          <CardDescription className="text-sm">{framework.description}</CardDescription>
          {CALCULATOR_IDS.has(framework.id) && (
            <div>
              <Badge variant="secondary" className="text-xs gap-1">
                <Calculator className="h-3 w-3" />
                Interactive Calculator
              </Badge>
            </div>
          )}
        </CardHeader>
        <CardContent className="pt-0 mt-auto">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary group-hover:underline">
            Learn more
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

export function MethodologyHub() {
  return (
    <div className="space-y-8">
      <section>
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <SectionHeader title="Cooper Frameworks" className="mb-0 flex-1" />
          <Badge variant="secondary">{COOPER_FRAMEWORKS.length}</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {COOPER_FRAMEWORKS.map((f) => (
            <FrameworkCard key={f.id} framework={f} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-warning" />
          <SectionHeader title="Complementary Frameworks" className="mb-0 flex-1" />
          <Badge variant="secondary">{COMPLEMENTARY_FRAMEWORKS.length}</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {COMPLEMENTARY_FRAMEWORKS.map((f) => (
            <FrameworkCard key={f.id} framework={f} />
          ))}
        </div>
      </section>

      <section aria-labelledby="terms">
        <SectionHeader id="terms" title="Terms" />
        <dl className="grid gap-x-8 gap-y-3 text-sm lg:grid-cols-2">
          {Object.entries(TERMS).map(([term, definition]) => (
            <div key={term}>
              <dt className="font-semibold">{term}</dt>
              <dd className="text-muted-foreground">{definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
