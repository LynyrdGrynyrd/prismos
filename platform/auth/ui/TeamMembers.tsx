'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { toast } from 'sonner';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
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
import { OneTimeLink } from './OneTimeLink';
import { ROLES, roleLabel } from './role-labels';
import { PENDING_CLASS, usePending } from './use-pending';

interface Member {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnabled: boolean;
  /** The director looking at the list: no change to their own account, which has the Security page. */
  you: boolean;
}

async function fetchMembers(): Promise<Member[] | null> {
  const response = await fetch('/api/dal/members');
  if (response.ok) return (await response.json()) as Member[];
  toast.error('Could not load the members.');
  return null;
}

const passwordLinkId = (member: Member) => `password-link-${member.id}`;
const OneDirector = STATUS_TONE.warning;
// The name stays in view while a phone scrolls to the buttons of its row, unless enlarged text would
// leave no room beside it. The table's scroll-pl keeps a focused button out from under it.
const NAME = '@[15rem]:sticky left-0 z-10 bg-background';

/**
 * Settings › Team › Members: who has joined, with their role and whether two-factor is on.
 * A director changes another member's role or removes them, never their own, so a director remains, and
 * lets a member back in who lost their password (a link that works once) or their two-factor.
 */
export function TeamMembers() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [passwordLink, setPasswordLink] = useState<{ member: Member; link: string } | null>(null);
  const { pending: busy, run } = usePending();
  const section = useRef<HTMLElement>(null);

  /** Runs one change. Without an answer, only the list can tell whether it was made. */
  const change = (task: () => Promise<void>) =>
    run(() =>
      task().catch((error: unknown) => {
        console.error('[members] No answer:', error);
        toast.error('The server did not answer. Reload the page to see whether it worked.');
      }),
    );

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
    return change(async () => {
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

  function makePasswordLink(member: Member) {
    return change(async () => {
      const response = await fetch(`/api/dal/members/${member.id}/password-link`, { method: 'POST' });
      if (!response.ok) {
        toast.error(`Could not make a password link for ${member.name}.`);
        await load();
        return;
      }
      const { token } = (await response.json()) as { token: string };
      setPasswordLink({ member, link: `${window.location.origin}/reset-password?token=${token}` });
      toast.success(`Password link for ${member.name} created`);
    });
  }

  function turnOffTwoFactor(member: Member) {
    return change(async () => {
      const response = await fetch(`/api/dal/members/${member.id}/two-factor`, { method: 'DELETE' });
      if (response.ok) toast.success(`Two-factor turned off for ${member.name}`);
      else toast.error(`Could not turn off two-factor for ${member.name}.`);
      await load();
      // The button that was pressed is gone with the two-factor.
      if (response.ok) document.getElementById(passwordLinkId(member))?.focus();
    });
  }

  function remove(member: Member, row: number) {
    return change(async () => {
      const response = await fetch(`/api/dal/members/${member.id}`, { method: 'DELETE' });
      if (response.ok) {
        if (passwordLink?.member.id === member.id) setPasswordLink(null);
        toast.success(`${member.name} removed`);
      } else toast.error(`Could not remove ${member.name}.`);
      await load(row);
    });
  }

  return (
    <section ref={section} aria-labelledby="team-members" className="flex flex-col gap-2">
      <SectionHeader id="team-members" title="Members" />
      {/* The only director has nobody who could let them back in. */}
      {members?.filter(({ role }) => role === 'director').length === 1 && (
        <p className="flex items-center gap-2 text-sm font-medium">
          <OneDirector.Icon className={`h-4 w-4 shrink-0 ${OneDirector.text}`} aria-hidden="true" />
          Add a second director
        </p>
      )}
      {members !== null && (
        <Table aria-label="Members" scrollLabel="Members table" wrapperClassName="@container scroll-pl-32">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={NAME}>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Two-factor</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member, row) => (
              <TableRow key={member.id} className="hover:bg-transparent">
                <TableCell className={cn(NAME, 'font-medium')}>{member.you ? `${member.name} (you)` : member.name}</TableCell>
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
                    {member.twoFactorEnabled && !member.you && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" aria-label={`Turn Off two-factor for ${member.name}`} className={`ml-1.5 ${PENDING_CLASS}`} aria-disabled={busy}>
                            Turn Off
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Turn off two-factor for {member.name}?</AlertDialogTitle>
                            <AlertDialogDescription>Their password alone signs them in until they set it up again.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction variant="destructive" onClick={() => void turnOffTwoFactor(member)}>
                              Turn Off
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  {!member.you && (
                    <div className="flex justify-end gap-2">
                      <Button
                        id={passwordLinkId(member)}
                        variant="outline"
                        size="sm"
                        aria-label={`Password Link for ${member.name}`}
                        className={PENDING_CLASS}
                        aria-disabled={busy}
                        onClick={() => void makePasswordLink(member)}
                      >
                        Password Link
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" data-remove aria-label={`Remove ${member.name}`} className={PENDING_CLASS} aria-disabled={busy}>
                            Remove
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Remove {member.name}?</AlertDialogTitle>
                            <AlertDialogDescription>They are signed out and can no longer sign in, and any open invites they made stop working.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              variant="destructive"
                              onClick={() => void remove(member, row)}
                            >
                              Remove member
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {passwordLink && (
        <OneTimeLink
          id="password-link"
          label={`Password link for ${passwordLink.member.name}, works once within 24 hours`}
          name="Password link"
          link={passwordLink.link}
        />
      )}
    </section>
  );
}
