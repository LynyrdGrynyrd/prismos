'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { SectionHeader } from '@/shared/components/SectionHeader';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { ROLES, roleLabel } from './role-labels';
import { PENDING_CLASS, usePending } from './use-pending';

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnabled: boolean;
  /** The director looking at the list: no role change or removal for themselves. */
  you: boolean;
}

async function fetchMembers(): Promise<Member[] | null> {
  const response = await fetch('/api/dal/members');
  if (response.ok) return (await response.json()) as Member[];
  toast.error('Could not load the members.');
  return null;
}

/**
 * Settings › Team › Members (D-19): who has joined, with their role and whether two-factor is on.
 * A director changes another member's role or removes them; never their own, so a director remains.
 */
export function TeamMembers() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const { pending: busy, run } = usePending();
  const section = useRef<HTMLElement>(null);

  /** Reloads the list; `focusRow` then focuses that row's Remove, or the table when none is left. */
  async function load(focusRow?: number) {
    const list = await fetchMembers();
    if (!list) return;
    flushSync(() => setMembers(list));
    if (focusRow === undefined) return;
    const removeButtons = section.current?.querySelectorAll<HTMLButtonElement>('tbody button[data-remove]') ?? [];
    (removeButtons[Math.min(focusRow, removeButtons.length - 1)] ?? section.current?.querySelector<HTMLElement>('[role="region"]'))?.focus();
  }

  useEffect(() => {
    void fetchMembers().then((list) => list && setMembers(list));
  }, []);

  function changeRole(member: Member, role: string) {
    return run(async () => {
      const response = await fetch(`/api/dal/members/${member.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (response.ok) toast.success(`${member.name} is now ${roleLabel(role)}`);
      else toast.error(`Could not change ${member.name}'s role.`);
      await load();
    });
  }

  function remove(member: Member, row: number) {
    return run(async () => {
      const response = await fetch(`/api/dal/members/${member.id}`, { method: 'DELETE' });
      if (response.ok) toast.success(`${member.name} removed`);
      else toast.error(`Could not remove ${member.name}.`);
      await load(row);
    });
  }

  return (
    <section ref={section} aria-labelledby="team-members" className="flex flex-col gap-2">
      <SectionHeader id="team-members" title="Members" />
      {members !== null && (
        <Table aria-label="Members" scrollLabel="Members table">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Two-factor</TableHead>
              <TableHead>
                <span className="sr-only">Remove</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member, row) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">{member.you ? `${member.name} (you)` : member.name}</TableCell>
                <TableCell className="[overflow-wrap:anywhere]">{member.email}</TableCell>
                <TableCell>
                  {member.you ? (
                    roleLabel(member.role)
                  ) : (
                    <Select value={member.role} onValueChange={(role) => void changeRole(member, role)} disabled={busy}>
                      <SelectTrigger className="h-8 w-36" aria-label={`Role for ${member.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5">
                    {member.twoFactorEnabled ? (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    )}
                    {member.twoFactorEnabled ? 'On' : 'Off'}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  {!member.you && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" size="sm" data-remove aria-label={`Remove ${member.name}`} className={PENDING_CLASS} aria-disabled={busy}>
                          Remove
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove {member.name}?</AlertDialogTitle>
                          <AlertDialogDescription>They are signed out and can no longer sign in.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            onClick={() => void remove(member, row)}
                          >
                            Remove member
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}
