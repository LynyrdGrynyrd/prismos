'use client';

import { useEffect, useMemo, useState } from 'react';
import { Camera, GitCompareArrows } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatCurrencyShort, formatDate } from '@/lib/format-utils';
import { buildQuarterlySnapshot, currentQuarterKey } from '@/lib/quarterly-snapshot-utils';
import { useStore } from '@/store';
import type { QuarterlySnapshot } from '@/types/portfolio';

const CURRENCY_KEYS = new Set(['totalFunding', 'pipelineValue']);

export function QuarterlySnapshotPanel() {
  const { projects, ideas, impactEntries, fundingOpportunities, weightedPipelineValue, portfolioConfig, updatePortfolioConfig } = useStore(useShallow((state) => ({
    projects: state.projects,
    ideas: state.ideas,
    impactEntries: state.impactEntries,
    fundingOpportunities: state.fundingOpportunities,
    weightedPipelineValue: state.weightedPipelineValue,
    portfolioConfig: state.portfolioConfig,
    updatePortfolioConfig: state.updatePortfolioConfig,
  })));
  const [quarter, setQuarter] = useState(currentQuarterKey());
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('latest');

  const snapshots = useMemo(
    () => (portfolioConfig?.quarterlySnapshots ?? []).slice().sort((left, right) => Date.parse(right.capturedAt) - Date.parse(left.capturedAt)),
    [portfolioConfig?.quarterlySnapshots],
  );

  useEffect(() => {
    if (snapshots.length > 0 && selectedSnapshotId === 'latest') {
      setSelectedSnapshotId(snapshots[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshots]);

  const selectedSnapshot = snapshots.find((snapshot) => snapshot.id === selectedSnapshotId) ?? snapshots[0] ?? null;
  const comparisonSnapshot = selectedSnapshot
    ? snapshots.find((snapshot) => snapshot.id !== selectedSnapshot.id) ?? null
    : null;

  async function captureSnapshot() {
    if (!portfolioConfig) {
      return;
    }

    const snapshot = buildQuarterlySnapshot({
      quarter,
      projects,
      ideas,
      impactEntries,
      fundingOpportunities,
      portfolioConfig,
      weightedPipelineValue: weightedPipelineValue(),
    });

    await updatePortfolioConfig({
      quarterlySnapshots: [...portfolioConfig.quarterlySnapshots, snapshot],
    });

    setSelectedSnapshotId(snapshot.id);
  }

  const comparisonMetrics = selectedSnapshot ? [
    {
      label: 'Total Funding',
      current: selectedSnapshot.totalFunding,
      previous: comparisonSnapshot?.totalFunding ?? 0,
      key: 'totalFunding',
    },
    {
      label: 'Active Projects',
      current: selectedSnapshot.projectsByStatus.active,
      previous: comparisonSnapshot?.projectsByStatus.active ?? 0,
      key: 'activeProjects',
    },
    {
      label: 'Pipeline Value',
      current: selectedSnapshot.pipelineValue,
      previous: comparisonSnapshot?.pipelineValue ?? 0,
      key: 'pipelineValue',
    },
    {
      label: 'Jobs Created',
      current: selectedSnapshot.kpiProgress.jobsCreated ?? 0,
      previous: comparisonSnapshot?.kpiProgress.jobsCreated ?? 0,
      key: 'jobsCreated',
    },
  ] : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Capture quarterly portfolio state and compare the latest snapshot against the previous baseline.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input value={quarter} onChange={(event) => setQuarter(event.target.value)} className="w-full sm:w-[140px]" />
          <Button onClick={captureSnapshot} disabled={!portfolioConfig}>
            <Camera className="h-4 w-4" />
            Capture Snapshot
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <GitCompareArrows className="h-4 w-4" />
          Compare snapshots
        </div>
        <Select value={selectedSnapshotId} onValueChange={setSelectedSnapshotId}>
          <SelectTrigger className="w-full md:w-[280px]">
            <SelectValue placeholder="Select snapshot" />
          </SelectTrigger>
          <SelectContent>
            {snapshots.map((snapshot) => (
              <SelectItem key={snapshot.id} value={snapshot.id}>{`${snapshot.quarter} • ${formatDate(snapshot.capturedAt)}`}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedSnapshot ? (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {comparisonMetrics.map((metric) => (
              <Card key={metric.key} className="border-border/60 shadow-sm">
                <CardContent className="p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{metric.label}</p>
                  <p className="mt-3 text-2xl font-bold">{formatMetric(metric.key, metric.current ?? 0)}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Δ {formatDelta(metric.key, (metric.current ?? 0) - (metric.previous ?? 0))} vs previous snapshot
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/60 shadow-sm">
              <CardContent className="space-y-3 p-5">
                <SectionTitle title="Risk Summary" />
                <MetricRow label="High" value={selectedSnapshot.riskSummary.high} />
                <MetricRow label="Medium" value={selectedSnapshot.riskSummary.medium} />
                <MetricRow label="Low" value={selectedSnapshot.riskSummary.low} />
              </CardContent>
            </Card>

            <Card className="border-border/60 shadow-sm">
              <CardContent className="space-y-3 p-5">
                <SectionTitle title="Partner Health" />
                <MetricRow label="Green" value={selectedSnapshot.partnerHealth.green} />
                <MetricRow label="Yellow" value={selectedSnapshot.partnerHealth.yellow} />
                <MetricRow label="Red" value={selectedSnapshot.partnerHealth.red} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card className="border-border/60 shadow-sm">
          <CardContent className="p-6 text-sm text-muted-foreground">No quarterly snapshots captured yet.</CardContent>
        </Card>
      )}
    </div>
  );
}

function formatMetric(key: string, value: number) {
  if (CURRENCY_KEYS.has(key)) {
    return formatCurrencyShort(value);
  }

  return value.toLocaleString();
}

function formatDelta(key: string, value: number) {
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${formatMetric(key, value)}`;
}

function SectionTitle({ title }: { title: string }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{title}</p>;
}

function MetricRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span>{label}</span>
      <span className="font-medium">{value.toLocaleString()}</span>
    </div>
  );
}
