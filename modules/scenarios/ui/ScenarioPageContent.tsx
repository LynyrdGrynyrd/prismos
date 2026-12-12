'use client';

import { useState, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useStore } from '@/composition/store';
import { calculateScenarioResult } from '@/modules/scenarios/model/scenario-engine';
import { ScenarioProjectList } from './ScenarioProjectList';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Save, ToggleLeft, ToggleRight } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { isActiveProject } from '@/modules/projects/model';

const ScenarioMetrics = dynamic(
  () => import('./ScenarioMetrics').then((mod) => mod.ScenarioMetrics),
  {
    loading: () => <ScenarioMetricsSkeleton />,
  },
);

const OptimizerCompareCard = dynamic(
  () => import('./OptimizerCompareCard').then((mod) => mod.OptimizerCompareCard),
  {
    loading: () => (
      <div className="rounded-md border bg-muted/30 p-6 text-sm text-muted-foreground">
        Loading optimizer…
      </div>
    ),
  },
);

function ScenarioMetricsSkeleton() {
  return (
    <div className="space-y-4">
      {/* Sized as KpiCard: a two-line label and a text-3xl value, so nothing jumps when it loads. */}
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="border-l-4 border-l-warm-slate-400 shadow-sm">
            <CardContent className="p-6">
              <div className="h-8 w-28 rounded bg-muted" />
              <div className="mt-2 h-9 w-24 rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="h-4 w-32 rounded bg-muted" />
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="h-[120px] rounded bg-muted" />
        </CardContent>
      </Card>
    </div>
  );
}

export function ScenarioPageContent() {
  const prismProjects = useStore((s) => s.prismProjects);
  const scenarios = useStore((s) => s.scenarios);
  const isScenariosHydrated = useStore((s) => s.isScenariosHydrated);
  const loadScenarios = useStore((s) => s.loadScenarios);
  const createScenario = useStore((s) => s.createScenario);
  const updateScenario = useStore((s) => s.updateScenario);
  const toggleProjectInScenario = useStore((s) => s.toggleProjectInScenario);

  const [scenarioName, setScenarioName] = useState('My Scenario');
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [localIncludedIds, setLocalIncludedIds] = useState<string[]>(() =>
    prismProjects.filter(isActiveProject).map((p) => p.id),
  );
  const [compareToBaseline, setCompareToBaseline] = useState(false);

  useEffect(() => {
    if (!isScenariosHydrated) {
      void loadScenarios();
    }
  }, [isScenariosHydrated, loadScenarios]);

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === activeScenarioId) ?? null,
    [scenarios, activeScenarioId],
  );
  const activeProjects = useMemo(
    () => prismProjects.filter(isActiveProject),
    [prismProjects],
  );

  const includedIds = activeScenario ? activeScenario.includedProjectIds : localIncludedIds;

  const baseline = useMemo(() => {
    if (!compareToBaseline) return null;
    const allActiveIds = activeProjects.map((project) => project.id);
    return calculateScenarioResult(prismProjects, allActiveIds);
  }, [activeProjects, compareToBaseline, prismProjects]);

  function handleToggle(projectId: string) {
    if (activeScenario) {
      toggleProjectInScenario(activeScenario.id, projectId);
    } else {
      setLocalIncludedIds((prev) =>
        prev.includes(projectId)
          ? prev.filter((id) => id !== projectId)
          : [...prev, projectId],
      );
    }
  }

  function handleSetAll(ids: string[]) {
    if (activeScenario) {
      updateScenario(activeScenario.id, { includedProjectIds: ids });
    } else {
      setLocalIncludedIds(ids);
    }
  }

  function handleSave() {
    const name = scenarioName.trim() || 'Untitled Scenario';
    if (activeScenario) {
      updateScenario(activeScenario.id, { name, includedProjectIds: includedIds });
      toast.success(`Scenario "${name}" updated.`);
    } else {
      const created = createScenario(name, localIncludedIds);
      setActiveScenarioId(created.id);
      toast.success(`Scenario "${name}" saved.`);
    }
  }

  function handleLoadScenario(id: string) {
      if (id === '__new__') {
        setActiveScenarioId(null);
        setScenarioName('My Scenario');
        setLocalIncludedIds(activeProjects.map((project) => project.id));
      } else {
        const s = scenarios.find((sc) => sc.id === id);
        if (s) {
        setActiveScenarioId(s.id);
        setScenarioName(s.name);
      }
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <Label htmlFor="scenario-name" className="sr-only">Scenario name</Label>
        <Input
          id="scenario-name"
          value={scenarioName}
          onChange={(e) => setScenarioName(e.target.value)}
          placeholder="Scenario name"
          maxLength={200}
          className="h-9 w-52 text-sm"
        />
        <Button size="sm" onClick={handleSave} className="h-9 gap-1.5">
          <Save className="h-3.5 w-3.5" />
          {activeScenario ? 'Update' : 'Save'}
        </Button>
        {scenarios.length > 0 && (
          <Select
            value={activeScenarioId ?? '__new__'}
            onValueChange={handleLoadScenario}
          >
            <SelectTrigger className="h-9 w-48 text-sm" aria-label="Load saved scenario">
              <SelectValue placeholder="Load scenario…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__new__">New scenario</SelectItem>
              {scenarios.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCompareToBaseline((v) => !v)}
          className="h-9 gap-1.5 ml-auto"
          aria-pressed={compareToBaseline}
        >
          {compareToBaseline ? (
            <ToggleRight className="h-4 w-4 text-amber-600" />
          ) : (
            <ToggleLeft className="h-4 w-4" />
          )}
          Compare to Baseline
        </Button>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <ScenarioProjectList
          activeProjects={activeProjects}
          includedIds={includedIds}
          onToggle={handleToggle}
          onSetAll={handleSetAll}
        />
        <ScenarioMetrics
          includedProjectIds={includedIds}
          allProjects={prismProjects}
          baseline={baseline}
        />
      </div>

      {/* Tier-1 Cooper-extending MILP optimizer (B-Optimizer-T1) */}
      <OptimizerCompareCard projects={activeProjects} />
    </div>
  );
}
