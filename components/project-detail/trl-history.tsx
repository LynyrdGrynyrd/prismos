'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format-utils';
import { useStore } from '@/store';
import type { Project, TRLEntry } from '@/types/project';

function trlTone(level?: number) {
  if (!level) return 'bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-200';
  if (level <= 3) return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
  if (level <= 6) return 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200';
  return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
}

export function TRLHistory({ project }: { project: Project }) {
  const updateProject = useStore((state) => state.updateProject);
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState(project.currentTRL ?? 1);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [evidence, setEvidence] = useState('');
  const [assessedBy, setAssessedBy] = useState('');

  const history = useMemo(
    () => [...(project.trlHistory ?? [])].sort((left, right) => Date.parse(right.date) - Date.parse(left.date)),
    [project.trlHistory],
  );

  async function handleLogUpdate() {
    const nextEntry: TRLEntry = {
      level,
      date,
      evidence,
      assessedBy: assessedBy || undefined,
    };

    await updateProject(project.id, {
      currentTRL: level,
      trlHistory: [...(project.trlHistory ?? []), nextEntry],
    });

    setEvidence('');
    setAssessedBy('');
    setDate(new Date().toISOString().slice(0, 10));
    setOpen(false);
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Technology Readiness Level</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">Track evidence-backed maturity from research to deployment.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={trlTone(project.currentTRL)}>
            {project.currentTRL ? `TRL ${project.currentTRL}` : 'TRL not set'}
          </Badge>
          <Button type="button" size="sm" onClick={() => setOpen((current) => !current)}>
            {open ? 'Cancel' : 'Log TRL Update'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <div className="grid gap-4 rounded-xl border border-border/60 bg-muted/30 p-4 lg:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm font-medium">TRL Level</p>
              <Input type="number" min={1} max={9} value={level} onChange={(event) => setLevel(Number(event.target.value))} />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Assessment Date</p>
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <p className="text-sm font-medium">Evidence</p>
              <Textarea className="min-h-[90px]" value={evidence} onChange={(event) => setEvidence(event.target.value)} placeholder="What demonstrated this TRL level?" />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Assessed By</p>
              <Input value={assessedBy} onChange={(event) => setAssessedBy(event.target.value)} placeholder="Optional" />
            </div>
            <div className="flex items-end justify-end">
              <Button type="button" onClick={handleLogUpdate} disabled={!evidence.trim() || level < 1 || level > 9}>
                Save TRL Update
              </Button>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          {history.length > 0 ? history.map((entry) => (
            <div key={`${entry.date}-${entry.level}-${entry.evidence}`} className="rounded-lg border p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge className={trlTone(entry.level)}>{`TRL ${entry.level}`}</Badge>
                  <span className="text-sm text-muted-foreground">{formatDate(entry.date)}</span>
                </div>
                {entry.assessedBy ? <span className="text-xs text-muted-foreground">Assessed by {entry.assessedBy}</span> : null}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{entry.evidence}</p>
            </div>
          )) : <p className="text-sm text-muted-foreground">No TRL history recorded yet.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
