'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import type { UserRole } from '@/platform/auth/permissions';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatDate } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { ROLES, roleLabel } from './role-labels';
import { TeamMembers } from './TeamMembers';
import { PENDING_CLASS, usePending } from './use-pending';


interface OpenInvite {
  id: string;
  role: string;
  expiresAt: number;
}

async function fetchOpenInvites(): Promise<OpenInvite[] | null> {
  const response = await fetch('/api/dal/invites');
  if (response.ok) return (await response.json()) as OpenInvite[];
  toast.error('Could not load the open invites.');
  return null;
}

/**
 * Settings › Team, for a director in DB mode (X-05): the members (D-19); invite someone by link
 * with a role, see the open invites, revoke one. A link is shown once: only its token's hash is stored.
 */
export function TeamTab() {
  const [role, setRole] = useState<UserRole>('evaluator');
  const [invites, setInvites] = useState<OpenInvite[] | null>(null);
  const [created, setCreated] = useState<{ id: string; role: UserRole; link: string } | null>(null);
  const { pending: busy, run } = usePending();
  const createButton = useRef<HTMLButtonElement>(null);
  const openList = useRef<HTMLElement>(null);
  const linkField = useRef<HTMLInputElement>(null);

  /** Reloads the list; `focusRow` then focuses that row's Revoke, or Create invite when none is left (D-11). */
  async function load(focusRow?: number) {
    const list = await fetchOpenInvites();
    if (!list) return;
    flushSync(() => setInvites(list));
    if (focusRow === undefined) return;
    const revokeButtons = openList.current?.querySelectorAll<HTMLButtonElement>('tbody button') ?? [];
    (revokeButtons[Math.min(focusRow, revokeButtons.length - 1)] ?? createButton.current)?.focus();
  }

  useEffect(() => {
    void fetchOpenInvites().then((list) => list && setInvites(list));
  }, []);

  // A new link takes focus, so it is read out and selected for copying (D-12).
  useEffect(() => {
    if (created) linkField.current?.focus();
  }, [created]);

  function create() {
    return run(async () => {
      const response = await fetch('/api/dal/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      if (!response.ok) {
        toast.error('Could not create the invite.');
        return;
      }
      const { id, token } = (await response.json()) as { id: string; token: string };
      setCreated({ id, role, link: `${window.location.origin}/sign-up?token=${token}` });
      toast.success(`${roleLabel(role)} invite created`);
      await load();
    });
  }

  // The revoked row and its focused button go away: focus moves to the row now in its place.
  function revoke(id: string, row: number) {
    return run(async () => {
      const response = await fetch(`/api/dal/invites/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        toast.error('Could not revoke the invite.');
        await load();
        return;
      }
      if (created?.id === id) setCreated(null);
      toast.success('Invite revoked');
      await load(row);
    });
  }

  async function copyLink(value: string) {
    if (await copyToClipboard(value)) toast.success('Invite link copied');
    else toast.error('Could not copy the link.');
  }

  return (
    <div className="flex flex-col gap-8">
      <TeamMembers />
      <section aria-labelledby="team-invite" className="flex flex-col gap-4">
        <SectionHeader id="team-invite" title="Invite someone" />
        <RadioGroup aria-label="Role" value={role} onValueChange={(value) => setRole(value as UserRole)} className="flex flex-wrap gap-4">
          {ROLES.map(([value, label]) => (
            <div key={value} className="flex items-center gap-2">
              <RadioGroupItem value={value} id={`invite-role-${value}`} />
              <Label htmlFor={`invite-role-${value}`}>{label}</Label>
            </div>
          ))}
        </RadioGroup>
        <Button ref={createButton} className={`self-start ${PENDING_CLASS}`} onClick={() => void create()} aria-disabled={busy}>
          Create invite
        </Button>
        {created && (
          <div className="flex flex-col gap-2">
            {/* Named for the role it grants: the radio above may have moved on since (D-19). */}
            <Label htmlFor="invite-link">{roleLabel(created.role)} invite link</Label>
            <div className="flex gap-2">
              <Input ref={linkField} id="invite-link" readOnly value={created.link} onFocus={(event) => event.target.select()} />
              <Button variant="outline" onClick={() => void copyLink(created.link)}>
                Copy
              </Button>
            </div>
          </div>
        )}
      </section>

      <section ref={openList} aria-labelledby="team-open" className="flex flex-col gap-2">
        <SectionHeader id="team-open" title="Open invites" />
        {invites !== null && (invites.length === 0 ? (
          <p className="text-sm">None</p>
        ) : (
          <Table aria-label="Open invites">
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>
                  <span className="sr-only">Revoke</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invites.map((invite, row) => {
                const expires = formatDate(new Date(invite.expiresAt).toISOString());
                return (
                  <TableRow key={invite.id}>
                    <TableCell>{roleLabel(invite.role)}</TableCell>
                    <TableCell>{expires}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Revoke the ${roleLabel(invite.role)} invite that expires ${expires}`}
                        className={PENDING_CLASS}
                        aria-disabled={busy}
                        onClick={() => void revoke(invite.id, row)}
                      >
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ))}
      </section>
    </div>
  );
}
