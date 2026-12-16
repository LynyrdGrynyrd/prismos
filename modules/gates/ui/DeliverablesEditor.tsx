'use client';

import { useLayoutEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { GateDeliverable } from '@/modules/gates/model/gate-review';

/** The gate's deliverables checklist, with custom items. A half-typed item is reported as pending. */
export function DeliverablesEditor({
  deliverables,
  onChange,
  onPendingChange,
}: {
  deliverables: GateDeliverable[];
  onChange: Dispatch<SetStateAction<GateDeliverable[]>>;
  onPendingChange: (pending: boolean) => void;
}) {
  const [customLabel, setCustomLabel] = useState('');
  const pending = customLabel !== '';
  useLayoutEffect(() => onPendingChange(pending), [pending, onPendingChange]);

  const addCustom = () => {
    const label = customLabel.trim();
    if (!label) return;
    onChange((prev) => [...prev, { id: `custom-${Date.now()}`, label, required: false, complete: false }]);
    setCustomLabel('');
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium">Deliverables Checklist</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {deliverables.map((d) => (
          <div key={d.id} className="flex items-center gap-2">
            <Checkbox
              id={`del-${d.id}`}
              checked={d.complete}
              onCheckedChange={() => onChange((prev) => prev.map((item) => (item.id === d.id ? { ...item, complete: !item.complete } : item)))}
              aria-label={d.label}
            />
            <Label
              htmlFor={`del-${d.id}`}
              className={`text-sm ${d.complete ? 'line-through text-muted-foreground' : ''}`}
            >
              {d.label}
              {d.required && (
                <span className="ml-1 text-xs text-muted-foreground">(required)</span>
              )}
            </Label>
          </div>
        ))}

        {/* Add custom deliverable */}
        <div className="flex items-center gap-2 pt-1">
          <Input
            placeholder="Add custom deliverable..."
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
            }}
            className="h-8 text-sm"
            aria-label="Custom deliverable label"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addCustom}
            disabled={!customLabel.trim()}
            aria-label="Add custom deliverable"
          >
            <Plus className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
            Add
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
