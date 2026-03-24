'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/store';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'warning' | 'danger';

export function HealthStrip() {
  const router = useRouter();
  const { projects, portfolioConfig, impactEntries, fundingOpportunities } = useStore(useShallow((s) => ({
    projects: s.projects,
    portfolioConfig: s.portfolioConfig,
    impactEntries: s.impactEntries,
    fundingOpportunities: s.fundingOpportunities,
  })));

  const indicators = useMemo(() => {
    const activeCount = projects.filter((p) => p.status === 'active').length;
    const gapCount = projects.filter((p) => p.sector === 'unknown' || !p.description).length;

    const awardedCount = fundingOpportunities.filter((o) => o.stage === 'awarded').length;
    const pipelineCount = fundingOpportunities.filter((o) => o.stage !== 'awarded' && o.stage !== 'declined').length;
    const fundingLabel = awardedCount > 0 ? `${awardedCount} awarded` : pipelineCount > 0 ? `${pipelineCount} in pipeline` : 'No opportunities';
    const fundingTone: Tone = awardedCount > 0 ? 'success' : pipelineCount > 0 ? 'warning' : 'danger';

    const jobsCreated = impactEntries
      .filter((e) => e.category === 'jobs-created')
      .reduce((sum, e) => sum + e.value, 0);
    const jobsTarget = portfolioConfig?.performanceTargets?.metrics?.jobsCreated ?? 0;
    const jobsTone: Tone = jobsTarget > 0 && jobsCreated >= jobsTarget ? 'success' : jobsCreated > 0 ? 'warning' : 'danger';

    return [
      { label: 'Funding', value: fundingLabel, icon: fundingTone === 'success' ? '✓' : '⚠', href: '/funding', tone: fundingTone },
      { label: 'Portfolio', value: `${activeCount} active`, icon: '✓', href: '/pipeline', tone: 'success' as Tone },
      ...(jobsTarget > 0 ? [{ label: 'Jobs', value: `${jobsCreated.toLocaleString()}/${jobsTarget.toLocaleString()}`, icon: jobsTone === 'success' ? '✓' : '⚠', href: '/impact', tone: jobsTone }] : []),
      { label: 'Data Quality', value: `${gapCount} gaps`, icon: gapCount > 0 ? '✕' : '✓', href: '/pipeline', tone: (gapCount > 0 ? 'danger' : 'success') as Tone },
    ];
  }, [projects, portfolioConfig, impactEntries, fundingOpportunities]);

  return (
    <div className="sticky top-16 z-20 border-b bg-card text-card-foreground">
      <div className="flex gap-2 overflow-x-auto px-4 py-2">
        {indicators.map((indicator) => (
          <button
            key={indicator.label}
            type="button"
            aria-label={`${indicator.label} — ${indicator.value}`}
            onClick={() => router.push(indicator.href)}
            className={cn(
              'inline-flex min-w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition hover:bg-accent',
              indicator.tone === 'success' && 'border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
              indicator.tone === 'warning' && 'border-amber-500/30 text-amber-700 dark:text-amber-300',
              indicator.tone === 'danger' && 'border-rose-500/30 text-rose-700 dark:text-rose-300',
            )}
          >
            <span className="font-semibold">{indicator.label}</span>
            <span>{indicator.value}</span>
            <span aria-hidden="true">{indicator.icon}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
