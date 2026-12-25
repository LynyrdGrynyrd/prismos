'use client';

import { UserPlus, X } from 'lucide-react';
import { PrismStakeholderSchema, type PrismStakeholder } from '@/modules/projects/model/prism-project';
import { labelize } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';

const INFLUENCE = PrismStakeholderSchema.shape.influence;

/** The people outside the team whose view of the project counts, with how much it does. */
export function StakeholderEditor({
  stakeholders,
  onChange,
}: {
  stakeholders: PrismStakeholder[];
  onChange: (stakeholders: PrismStakeholder[]) => void;
}) {
  const change = (id: string, edit: Partial<PrismStakeholder>) => onChange(stakeholders.map((s) => (s.id === id ? { ...s, ...edit } : s)));

  return (
    <div className="flex flex-col gap-3">
      {stakeholders.map((stakeholder, index) => {
        const nth = `Stakeholder ${index + 1}`;
        return (
          <div key={stakeholder.id} className="grid grid-cols-[1fr_1fr_110px_auto] items-center gap-2 rounded-lg bg-muted/40 px-3 py-2">
            <Input
              aria-label={`${nth} name`}
              placeholder="Name"
              value={stakeholder.name}
              onChange={(e) => change(stakeholder.id, { name: e.target.value })}
              className="h-8 text-sm"
            />
            <Input
              aria-label={`${nth} role`}
              placeholder="Role"
              value={stakeholder.role}
              onChange={(e) => change(stakeholder.id, { role: e.target.value })}
              className="h-8 text-sm"
            />
            <Select
              value={stakeholder.influence}
              onValueChange={(value) => {
                const influence = INFLUENCE.safeParse(value);
                if (influence.success) change(stakeholder.id, { influence: influence.data });
              }}
            >
              <SelectTrigger aria-label={`${nth} influence`} className="h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INFLUENCE.options.map((level) => (
                  <SelectItem key={level} value={level}>
                    {labelize(level)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onChange(stakeholders.filter((s) => s.id !== stakeholder.id))}
              className="h-8 w-8"
              aria-label={`Remove ${stakeholder.name || nth.toLowerCase()}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        onClick={() => onChange([...stakeholders, { id: newId(), name: '', role: '', influence: 'medium' }])}
      >
        <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
        Add Stakeholder
      </Button>
    </div>
  );
}
