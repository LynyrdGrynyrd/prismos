'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { ImpactEntryForm, type ImpactEntryInput } from '@/components/impact/impact-entry-form';
import { ImpactLedger } from '@/components/impact/impact-ledger';
import { useSortState } from '@/hooks/use-sort-state';
import { ImpactSummary } from '@/components/impact/impact-summary';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useStore } from '@/store';
import type { ImpactCategory, ImpactEntry } from '@/types/impact';

const CATEGORY_OPTIONS: Array<ImpactCategory | 'all'> = [
  'all',
  'jobs-created',
  'jobs-retained',
  'workforce-trained',
  'research-funding-attracted',
  'capital-invested',
  'patents-filed',
  'companies-formed',
  'economic-impact',
];

type SortField = 'date' | 'project' | 'category' | 'value';

function categoryLabel(category: ImpactCategory | 'all') {
  if (category === 'all') {
    return 'All categories';
  }

  return category.replace(/-/g, ' ');
}

export function ImpactPageClient() {
  const { projects, impactEntries, portfolioConfig, addImpactEntry, updateImpactEntry, deleteImpactEntry } = useStore(useShallow((state) => ({
    projects: state.projects,
    impactEntries: state.impactEntries,
    portfolioConfig: state.portfolioConfig,
    addImpactEntry: state.addImpactEntry,
    updateImpactEntry: state.updateImpactEntry,
    deleteImpactEntry: state.deleteImpactEntry,
  })));
  const [formOpen, setFormOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ImpactEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ImpactCategory | 'all'>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string | 'all'>('all');
  const { sortField, sortDirection, handleSort } = useSortState<SortField>('date', 'desc');

  const latestSnapshot = portfolioConfig?.quarterlySnapshots.at(-1);

  const filteredEntries = useMemo(() => {
    return impactEntries
      .filter((entry) => selectedCategory === 'all' || entry.category === selectedCategory)
      .filter((entry) => selectedProjectId === 'all' || entry.projectId === selectedProjectId)
      .sort((left, right) => compareEntries(left, right, sortField, sortDirection, projects));
  }, [impactEntries, projects, selectedCategory, selectedProjectId, sortDirection, sortField]);

  async function handleEditEntry(values: ImpactEntryInput) {
    if (!editingEntry) return;
    await updateImpactEntry(editingEntry.id, values);
    setFormOpen(false);
    setEditingEntry(null);
  }

  async function handleDelete() {
    if (!deletingId) return;
    await deleteImpactEntry(deletingId);
    setDeletingId(null);
  }

  function handleFormOpenChange(open: boolean) {
    if (!open) setEditingEntry(null);
    setFormOpen(open);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Impact Ledger</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Capture attributable workforce, research, and economic outcomes for PIC reporting and compliance.
          </p>
        </div>

        <Button onClick={() => { setEditingEntry(null); setFormOpen(true); }}>
          <Plus className="h-4 w-4" />
          Add Impact Entry
        </Button>
      </div>

      <ImpactSummary entries={impactEntries} previousKpiProgress={latestSnapshot?.kpiProgress} />

      <div className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap gap-3">
          <Select value={selectedCategory} onValueChange={(value) => setSelectedCategory(value as ImpactCategory | 'all')}>
            <SelectTrigger className="w-full md:w-[220px]">
              <SelectValue placeholder="Filter by category" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_OPTIONS.map((category) => (
                <SelectItem key={category} value={category}>{categoryLabel(category)}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedProjectId} onValueChange={(value) => setSelectedProjectId(value)}>
            <SelectTrigger className="w-full md:w-[260px]">
              <SelectValue placeholder="Filter by project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <ImpactLedger
        entries={filteredEntries}
        selectedCategory={selectedCategory}
        selectedProjectId={selectedProjectId}
        onSort={handleSort}
        sortField={sortField}
        sortDirection={sortDirection}
        onEdit={(entry) => {
          setEditingEntry(entry);
          setFormOpen(true);
        }}
        onDelete={setDeletingId}
      />

      <ImpactEntryForm
        open={formOpen}
        onOpenChange={handleFormOpenChange}
        onSubmit={editingEntry ? handleEditEntry : addImpactEntry}
        initialData={editingEntry ?? undefined}
      />

      <AlertDialog open={deletingId !== null} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Impact Entry</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. Are you sure you want to delete this impact entry?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function compareEntries(
  left: ImpactEntry,
  right: ImpactEntry,
  field: SortField,
  direction: 'asc' | 'desc',
  projects: Array<{ id: string; name: string }>,
) {
  const multiplier = direction === 'asc' ? 1 : -1;

  if (field === 'date') {
    return (Date.parse(left.date) - Date.parse(right.date)) * multiplier;
  }

  if (field === 'value') {
    return (left.value - right.value) * multiplier;
  }

  if (field === 'category') {
    return left.category.localeCompare(right.category) * multiplier;
  }

  const leftProject = projects.find((project) => project.id === left.projectId)?.name ?? left.projectId;
  const rightProject = projects.find((project) => project.id === right.projectId)?.name ?? right.projectId;
  return leftProject.localeCompare(rightProject) * multiplier;
}
