import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, BookOpen, Calculator, ChartNoAxesColumn, FlaskConical } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import {
  CALCULATOR_IDS,
  COOPER_FRAMEWORKS,
  COMPLEMENTARY_FRAMEWORKS,
} from '@/modules/methodology/model/methodology-frameworks';
import { LAUNCH_ODDS_TITLE } from '@/modules/methodology/model/launch-odds-accuracy';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { TERMS } from '@/shared/lib/terms';
import { CATEGORY_BADGE_CLASS } from './category-badge';

const CATEGORY_LABEL: Record<string, string> = {
  cooper: 'Cooper',
  complementary: 'Complementary',
};

function HubCard({ href, title, description, badge, children }: {
  href: string;
  title: string;
  description: string;
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Link href={href} className="group">
      <Card className="h-full transition-shadow hover:shadow-md flex flex-col">
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            {/* Each card is headed under the section's h2. */}
            <CardTitle className="text-base">
              <h3>{title}</h3>
            </CardTitle>
            {badge}
          </div>
          <CardDescription className="text-sm">{description}</CardDescription>
          {children}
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

function FrameworkCard({ framework }: { framework: MethodologyFramework }) {
  return (
    <HubCard
      href={`/methodology/${framework.id}`}
      title={framework.shortName}
      description={framework.description}
      badge={
        <Badge variant="outline" className={CATEGORY_BADGE_CLASS[framework.category]}>
          {CATEGORY_LABEL[framework.category]}
        </Badge>
      }
    >
      {CALCULATOR_IDS.has(framework.id) && (
        <div>
          <Badge variant="secondary" className="text-xs gap-1">
            <Calculator className="h-3 w-3" />
            Interactive Calculator
          </Badge>
        </div>
      )}
    </HubCard>
  );
}

export function MethodologyHub() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="guides-and-tools">
        <SectionHeader id="guides-and-tools" title="Guides and Calculators" />
        <div className="grid gap-4 sm:grid-cols-2">
          <HubCard
            href="/case-study"
            title="Case Study"
            description="Walk through a worked specialty-materials project from Idea Screen through Gate 5."
          />
          <HubCard
            href="/calculators"
            title="Calculators"
            description="Standalone calculators for ECV, PRISM, probabilities, NPVI and strategic screening."
          />
        </div>
      </section>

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

      <section aria-labelledby="reference-data">
        <div className="mb-4 flex items-center gap-2">
          <ChartNoAxesColumn className="h-5 w-5 text-muted-foreground" />
          <SectionHeader id="reference-data" title="Reference Data" className="mb-0 flex-1" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <HubCard
            href="/methodology/launch-odds"
            title={LAUNCH_ODDS_TITLE}
            description="How accurate the odds learned from US trademark filings are, and where they fail."
          />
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
