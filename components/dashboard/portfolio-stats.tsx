'use client';

import { useMemo } from 'react';
import { AlertTriangle, Briefcase, DollarSign, Lightbulb, Users } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Card, CardContent } from '@/components/ui/card';
import { formatCurrencyShort } from '@/lib/format-utils';
import { cn } from '@/lib/utils';
import { useStore } from '@/store';

const ICON_WRAPPER_STYLES = {
  indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300',
} as const;

export function PortfolioStats() {
  const { projects, ideas, partners, portfolioConfig } = useStore(useShallow((state) => ({
    projects: state.projects,
    ideas: state.ideas,
    partners: state.partners,
    portfolioConfig: state.portfolioConfig,
  })));

  const stats = useMemo(() => {
    const activeProjects = projects.filter((project) => project.status === 'active').length;
    const totalFunding = portfolioConfig?.fundingSources.reduce((sum, source) => sum + source.totalAmount, 0) ?? 0;
    const partnerCount = partners.length;
    const highRisks = portfolioConfig?.riskRegister.filter((risk) => risk.likelihood * risk.impact >= 12).length ?? 0;
    const pendingIdeas = ideas.filter((idea) => idea.status === 'submitted' || idea.status === 'under-review').length;

    return [
      {
        label: 'Active Projects',
        value: activeProjects.toLocaleString(),
        tone: 'indigo' as const,
        icon: Briefcase,
        hint: `${projects.length} total portfolio projects`,
      },
      {
        label: 'Total Funding',
        value: formatCurrencyShort(totalFunding),
        tone: 'emerald' as const,
        icon: DollarSign,
        hint: `${portfolioConfig?.fundingSources.length ?? 0} confirmed funding sources`,
      },
      {
        label: 'Partners',
        value: partnerCount.toLocaleString(),
        tone: 'violet' as const,
        icon: Users,
        hint: 'Merged ecosystem entities',
      },
      {
        label: 'High Risks',
        value: highRisks.toLocaleString(),
        tone: highRisks > 0 ? ('rose' as const) : ('slate' as const),
        icon: AlertTriangle,
        hint: 'Likelihood × impact at 12+',
      },
      {
        label: 'Pending Ideas',
        value: pendingIdeas.toLocaleString(),
        tone: 'amber' as const,
        icon: Lightbulb,
        hint: 'Submitted or under review',
      },
    ];
  }, [projects, ideas, partners, portfolioConfig]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {stats.map((stat) => {
        const Icon = stat.icon;

        return (
          <Card key={stat.label} className="border-border/60 shadow-sm">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={cn('rounded-xl p-3', ICON_WRAPPER_STYLES[stat.tone])}>
                <Icon className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {stat.label}
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight">{stat.value}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">{stat.hint}</p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
