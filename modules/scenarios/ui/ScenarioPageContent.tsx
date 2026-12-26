'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import type { Scenario } from '@/modules/scenarios/model/scenario';
import { calculateScenarioResult } from '@/modules/scenarios/model/scenario-engine';
import { BudgetOptimizerCard, parseBudget } from './BudgetOptimizerCard';
import { ScenarioDecisions } from './ScenarioDecisions';
import { ScenarioMetrics } from './ScenarioMetrics';
import { ScenarioProjectList } from './ScenarioProjectList';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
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
import { Save, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { isActiveProject } from '@/modules/projects/model';

const NEW_NAME = 'My Scenario';

export function ScenarioPageContent() {
  const prismProjects = useStore((s) => s.prismProjects);
  const scenarios = useStore((s) => s.scenarios);
  const isScenariosHydrated = useStore((s) => s.isScenariosHydrated);
  const loadScenarios = useStore((s) => s.loadScenarios);
  const createScenario = useStore((s) => s.createScenario);
  const updateScenario = useStore((s) => s.updateScenario);
  const deleteScenario = useStore((s) => s.deleteScenario);
  // Any role may try a scenario; saving one takes edit:projects, as the API has it.
  const canSave = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  // Set by the confirm button: the delete runs once its dialog has closed.
  const deleting = useRef(false);

  const [scenarioName, setScenarioName] = useState(NEW_NAME);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);
  /** The loaded scenario's `updatedAt` when its values came on screen. */
  const [loadedVersion, setLoadedVersion] = useState<string | null>(null);
  // The selection is a draft, a loaded scenario's too: it is stored only on Save or Update.
  const [includedIds, setIncludedIds] = useState<string[]>(() =>
    prismProjects.filter(isActiveProject).map((p) => p.id),
  );
  /** What a new scenario starts with: another list means that someone ticked or unticked a project. */
  const [untouchedIds, setUntouchedIds] = useState(includedIds);
  const [compareToBaseline, setCompareToBaseline] = useState(false);
  const [budget, setBudget] = useState('');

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

  const baseline = useMemo(() => {
    if (!compareToBaseline) return null;
    const allActiveIds = activeProjects.map((project) => project.id);
    return calculateScenarioResult(prismProjects, allActiveIds);
  }, [activeProjects, compareToBaseline, prismProjects]);

  function handleToggle(projectId: string) {
    setIncludedIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId],
    );
  }

  function show(scenario: Scenario) {
    setActiveScenarioId(scenario.id);
    setLoadedVersion(scenario.updatedAt);
    setScenarioName(scenario.name);
    setIncludedIds(scenario.includedProjectIds);
  }

  async function handleSave() {
    const name = scenarioName.trim() || 'Untitled Scenario';
    // One deleted since it was ticked is no longer listed, and the server refuses its link.
    const included = includedIds.filter((id) => prismProjects.some((p) => p.id === id));
    if (activeScenario && activeScenario.updatedAt !== loadedVersion) {
      // Another tab saved it since it was loaded here, and this draft was made from the older copy.
      show(activeScenario);
      toast.error(`Someone else changed “${activeScenario.name}”, so your change was not saved. Their version is shown.`);
    } else if (activeScenario) {
      const saving = updateScenario(activeScenario.id, { name, includedProjectIds: included });
      setLoadedVersion(useStore.getState().scenarios.find((s) => s.id === activeScenario.id)?.updatedAt ?? null);
      if (await saving) toast.success(`Scenario "${name}" updated.`);
    } else {
      show(createScenario(name, included, (saved) => saved && toast.success(`Scenario "${name}" saved.`)));
    }
  }

  /** Deletes the loaded scenario; its selection stays on screen as a new, unsaved one. */
  function handleDeleted() {
    if (!activeScenario) return;
    void deleteScenario(activeScenario.id).then((deleted) => {
      if (deleted) toast.success(`Scenario "${activeScenario.name}" deleted.`);
    });
    setActiveScenarioId(null);
    setScenarioName(NEW_NAME);
    // The Delete button goes with the scenario: focus the name field, which stays.
    document.getElementById('scenario-name')?.focus();
  }

  function handleLoadScenario(id: string) {
    if (id === '__new__') {
      setActiveScenarioId(null);
      setScenarioName(NEW_NAME);
      const ids = activeProjects.map((project) => project.id);
      setIncludedIds(ids);
      setUntouchedIds(ids);
      return;
    }
    const s = scenarios.find((sc) => sc.id === id);
    if (s) show(s);
  }

  return (
    <div data-editing={activeScenario !== null || (canSave && (scenarioName !== NEW_NAME || includedIds !== untouchedIds))} className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {canSave && (
          <>
            <Label htmlFor="scenario-name" className="sr-only">Scenario name</Label>
            <Input
              id="scenario-name"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              placeholder="Scenario name"
              maxLength={200}
              className="h-9 w-52 text-sm"
            />
            <Button size="sm" onClick={() => void handleSave()} className="h-9 gap-1.5">
              <Save className="h-3.5 w-3.5" />
              {activeScenario ? 'Update' : 'Save'}
            </Button>
          </>
        )}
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
        {canSave && activeScenario && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent
              onCloseAutoFocus={(event) => {
                if (!deleting.current) return;
                deleting.current = false;
                event.preventDefault();
                handleDeleted();
              }}
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Delete &ldquo;{activeScenario.name}&rdquo;?</AlertDialogTitle>
                <AlertDialogDescription>The saved scenario is removed; its projects are not changed.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={() => {
                    deleting.current = true;
                  }}
                >
                  Delete Scenario
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setCompareToBaseline((v) => !v)}
          className="h-9 gap-1.5 ml-auto"
          aria-pressed={compareToBaseline}
        >
          {compareToBaseline ? (
            <ToggleRight className="h-4 w-4 text-warning" />
          ) : (
            <ToggleLeft className="h-4 w-4" />
          )}
          Compare to Baseline
        </Button>
      </div>

      <BudgetOptimizerCard
        projects={activeProjects}
        includedIds={includedIds}
        budget={budget}
        onBudgetChange={setBudget}
        onSelect={setIncludedIds}
      />

      {/* Two-column layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <ScenarioProjectList
          activeProjects={activeProjects}
          includedIds={includedIds}
          onToggle={handleToggle}
          onSetAll={setIncludedIds}
        />
        <ScenarioMetrics
          includedProjectIds={includedIds}
          allProjects={prismProjects}
          baseline={baseline}
          budget={parseBudget(budget)}
        />
      </div>

      <ScenarioDecisions projects={activeProjects} includedIds={includedIds} />
    </div>
  );
}
