'use client';

import { useState, useMemo, useEffect } from 'react';
import { useStore } from '@/store';
import { calculateScenarioResult } from '@/lib/scenario-engine';
import { ScenarioProjectList } from './ScenarioProjectList';
import { ScenarioMetrics } from './ScenarioMetrics';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Save, ToggleLeft, ToggleRight } from 'lucide-react';
import { toast } from 'sonner';

export function ScenarioPageContent() {
  const prismProjects = useStore((s) => s.prismProjects);
  const scenarios = useStore((s) => s.scenarios);
  const loadScenarios = useStore((s) => s.loadScenarios);
  const createScenario = useStore((s) => s.createScenario);
  const updateScenario = useStore((s) => s.updateScenario);
  const toggleProjectInScenario = useStore((s) => s.toggleProjectInScenario);

  const [scenarioName, setScenarioName] = useState('My Scenario');
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  const [localIncludedIds, setLocalIncludedIds] = useState<string[]>(() =>
    prismProjects.filter((p) => p.status === 'active').map((p) => p.id),
  );
  const [compareToBaseline, setCompareToBaseline] = useState(false);

  useEffect(() => {
    loadScenarios();
  }, [loadScenarios]);

  const activeScenario = useMemo(
    () => scenarios.find((s) => s.id === activeScenarioId) ?? null,
    [scenarios, activeScenarioId],
  );

  const includedIds = activeScenario ? activeScenario.includedProjectIds : localIncludedIds;

  const baseline = useMemo(() => {
    if (!compareToBaseline) return null;
    const allActiveIds = prismProjects
      .filter((p) => p.status === 'active')
      .map((p) => p.id);
    return calculateScenarioResult(prismProjects, allActiveIds);
  }, [compareToBaseline, prismProjects]);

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
      setLocalIncludedIds(
        prismProjects.filter((p) => p.status === 'active').map((p) => p.id),
      );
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
    </div>
  );
}
