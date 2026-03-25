'use client';

import { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  DollarSign,
  Lightbulb,
  Target,
} from 'lucide-react';
import { useStore } from '@/store';
import { generatePortfolioKpis } from '@/lib/portfolio-analytics';
import { formatCurrencyShort } from '@/lib/format-utils';
import { KpiCard } from '@/components/shared/KpiCard';

export function PortfolioKpiCards() {
  const prismProjects = useStore((s) => s.prismProjects);
  const prismIdeas = useStore((s) => s.prismIdeas);

  const kpis = useMemo(
    () => generatePortfolioKpis(prismProjects, prismIdeas),
    [prismProjects, prismIdeas],
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        title="Active Projects"
        value={kpis.activeProjects}
        icon={Activity}
        tone="indigo"
      />
      <KpiCard
        title="Total Pipeline Value"
        value={formatCurrencyShort(kpis.totalPipelineValue)}
        icon={DollarSign}
        tone="emerald"
        hint="Sum of ECV across active projects"
      />
      <KpiCard
        title="Average Ps"
        value={`${kpis.avgPs.toFixed(1)}%`}
        icon={Target}
        tone="amber"
        hint="Mean probability of success"
      />
      <KpiCard
        title="High Risk"
        value={kpis.highRiskCount}
        icon={AlertTriangle}
        tone="rose"
        hint="Ps < 40%"
      />
      <KpiCard
        title="Pending Ideas"
        value={kpis.pendingIdeas}
        icon={Lightbulb}
        tone="slate"
      />
    </div>
  );
}
