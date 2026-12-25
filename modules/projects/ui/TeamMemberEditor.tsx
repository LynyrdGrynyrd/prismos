'use client';

import type { PrismTeamMember } from '@/modules/projects/model/prism-project';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { X, UserPlus } from 'lucide-react';
import { newId } from '@/shared/lib/new-id';

interface TeamMemberEditorProps {
  members: PrismTeamMember[];
  onChange: (members: PrismTeamMember[]) => void;
}

export function TeamMemberEditor({ members, onChange }: TeamMemberEditorProps) {
  const updateMember = (id: string, field: keyof PrismTeamMember, value: string | number) => {
    const updated = members.map(m =>
      // An allocation is a share of a person's time: 0 to 100%.
      m.id === id ? { ...m, [field]: field === 'allocationPercent' ? Math.min(100, Math.max(0, Number(value))) : value } : m
    );
    onChange(updated);
  };

  const removeMember = (id: string) => {
    onChange(members.filter(m => m.id !== id));
  };

  const addMember = () => {
    const newMember: PrismTeamMember = {
      id: newId(),
      name: '',
      role: '',
      allocationPercent: 0,
    };
    onChange([...members, newMember]);
  };

  return (
    <div className="space-y-3">
      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">No team members added yet</p>
      ) : (
        <>
        {/* Column titles for sighted users; each input names its own row and column. */}
        <div aria-hidden="true" className="grid grid-cols-[1fr_1fr_80px_auto] gap-2 px-3 text-xs font-medium text-muted-foreground">
          <span>Name</span>
          <span>Role</span>
          <span>Allocation (%)</span>
          <span className="w-8" />
        </div>
        {members.map((member, index) => (
          <div
            key={member.id}
            className="bg-muted/40 rounded-lg px-3 py-2 grid grid-cols-[1fr_1fr_80px_auto] gap-2 items-center"
          >
            <Input
              aria-label={`Team member ${index + 1} name`}
              placeholder="Name"
              value={member.name}
              onChange={e => updateMember(member.id, 'name', e.target.value)}
              className="h-8 text-sm"
            />
            <Input
              aria-label={`Team member ${index + 1} role`}
              placeholder="Role"
              value={member.role}
              onChange={e => updateMember(member.id, 'role', e.target.value)}
              className="h-8 text-sm"
            />
            <Input
              type="number"
              min="0"
              max="100"
              aria-label={`Team member ${index + 1} allocation (%)`}
              placeholder="%"
              value={member.allocationPercent}
              onChange={e => updateMember(member.id, 'allocationPercent', e.target.value)}
              className="h-8 text-sm"
            />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => removeMember(member.id)}
              className="h-8 w-8"
              aria-label={`Remove ${member.name || `team member ${index + 1}`}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ))}
        </>
      )}
      <Button
        onClick={addMember}
        variant="outline"
        size="sm"
        className="w-full"
      >
        <UserPlus className="h-4 w-4 mr-2" />
        Add Member
      </Button>
    </div>
  );
}
