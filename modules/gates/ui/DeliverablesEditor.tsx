'use client';

import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { GateDeliverable } from '@/modules/gates/model/gate-review';

/** The gate's deliverables to tick, with room for custom ones. */
export function DeliverablesEditor({
  deliverables,
  draft,
  onChange,
  onDraftChange,
  onAdd,
}: {
  deliverables: GateDeliverable[];
  draft: string;
  onChange: (deliverables: GateDeliverable[]) => void;
  onDraftChange: (draft: string) => void;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {deliverables.map((d) => (
        <div key={d.id} className="flex items-center gap-2">
          <Checkbox
            id={`del-${d.id}`}
            checked={d.complete}
            onCheckedChange={() => onChange(deliverables.map((item) => (item.id === d.id ? { ...item, complete: !item.complete } : item)))}
            aria-label={d.label}
          />
          <Label htmlFor={`del-${d.id}`} className={`text-sm ${d.complete ? 'text-muted-foreground line-through' : ''}`}>
            {d.label}
            {d.required && <span className="ml-1 text-xs text-muted-foreground">(required)</span>}
          </Label>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Input
          placeholder="Add custom deliverable..."
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            onAdd();
          }}
          className="h-8 text-sm"
          aria-label="Custom deliverable label"
        />
        <Button type="button" variant="outline" size="sm" onClick={onAdd} disabled={!draft.trim()} aria-label="Add custom deliverable">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </Button>
      </div>
    </div>
  );
}
