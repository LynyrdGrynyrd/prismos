'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, Calculator, FlaskConical } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import {
  COOPER_FRAMEWORKS,
  COMPLEMENTARY_FRAMEWORKS,
} from '@/modules/methodology/model/methodology-frameworks';
import type { MethodologyFramework } from '@/modules/methodology/model/methodology-frameworks';
import { SectionHeader } from '@/shared/components/SectionHeader';

const CALCULATOR_IDS = new Set(['prism', 'ecv-standard', 'ecv-gate-specific', 'productivity-index', 'npvi', 'fuzzy-payoff']);

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  cooper: 'border-navy-800/30 text-navy-800 dark:border-slate-400 dark:text-slate-300',
  complementary: 'border-amber-500/30 text-amber-700 dark:text-amber-400',
};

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
            <CardTitle className="text-base">{framework.shortName}</CardTitle>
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
              <Badge variant="secondary" className="text-[10px] gap-1">
                <Calculator className="h-3 w-3" />
                Interactive Calculator
              </Badge>
            </div>
          )}
        </CardHeader>
        <CardContent className="pt-0 mt-auto">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-navy-800 dark:text-slate-300 group-hover:underline">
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
      {/* Cooper Frameworks */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-navy-800 dark:text-slate-300" />
          <SectionHeader title="Cooper Frameworks" className="mb-0 flex-1" />
          <Badge variant="secondary">{COOPER_FRAMEWORKS.length}</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {COOPER_FRAMEWORKS.map((f) => (
            <FrameworkCard key={f.id} framework={f} />
          ))}
        </div>
      </section>

      {/* Complementary Frameworks */}
      <section>
        <div className="mb-4 flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          <SectionHeader title="Complementary Frameworks" className="mb-0 flex-1" />
          <Badge variant="secondary">{COMPLEMENTARY_FRAMEWORKS.length}</Badge>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {COMPLEMENTARY_FRAMEWORKS.map((f) => (
            <FrameworkCard key={f.id} framework={f} />
          ))}
        </div>
      </section>
    </div>
  );
}
