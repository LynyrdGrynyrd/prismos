'use client';

import { useLayoutEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import type { GateReviewAttendee } from '@/modules/gates/model/gate-review';

/** Who attended a gate review, and who signed off. A half-typed attendee is reported as pending. */
export function AttendeesEditor({
  attendees,
  onChange,
  onPendingChange,
}: {
  attendees: GateReviewAttendee[];
  onChange: Dispatch<SetStateAction<GateReviewAttendee[]>>;
  onPendingChange: (pending: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const pending = name !== '' || role !== '';
  useLayoutEffect(() => onPendingChange(pending), [pending, onPendingChange]);

  const add = () => {
    const trimmedName = name.trim();
    const trimmedRole = role.trim();
    if (!trimmedName || !trimmedRole) return;
    onChange((prev) => [...prev, { id: `att-${Date.now()}`, name: trimmedName, role: trimmedRole, signedOff: false }]);
    setName('');
    setRole('');
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium">Attendees &amp; Sign-Off</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[140px] flex-1">
            <Label htmlFor="attendee-name" className="text-xs">Name</Label>
            <Input
              id="attendee-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. A. Stakeholder"
              className="h-8 text-sm"
            />
          </div>
          <div className="min-w-[120px] flex-1">
            <Label htmlFor="attendee-role" className="text-xs">Role</Label>
            <Input
              id="attendee-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  add();
                }
              }}
              placeholder="e.g. Sponsor"
              className="h-8 text-sm"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={add}
            disabled={!name.trim() || !role.trim()}
            aria-label="Add attendee"
          >
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            Add
          </Button>
        </div>
        {/* Below the inputs: a new row pushes nothing under the pointer of a double-click. */}
        {attendees.length > 0 && (
          <ul className="space-y-2" aria-label="Gate review attendees">
            {attendees.map((att) => (
              <li
                key={att.id}
                className="flex items-center gap-2 rounded-md border bg-card px-3 py-2"
              >
                <Checkbox
                  id={`att-signoff-${att.id}`}
                  checked={att.signedOff}
                  onCheckedChange={() => onChange((prev) => prev.map((a) => (a.id === att.id ? { ...a, signedOff: !a.signedOff } : a)))}
                  aria-label={`${att.name} sign-off`}
                />
                <Label
                  htmlFor={`att-signoff-${att.id}`}
                  className="flex-1 cursor-pointer text-sm"
                >
                  <span className="font-medium">{att.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{att.role}</span>
                  {att.signedOff && (
                    <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-success">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Signed off
                    </span>
                  )}
                </Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange((prev) => prev.filter((a) => a.id !== att.id))}
                  aria-label={`Remove ${att.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
