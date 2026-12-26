'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { NO_VALUE, formatDate } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { NAME_COLUMN } from './name-column';
import { PENDING_CLASS, usePending } from './use-pending';

interface ApiToken {
  id: string;
  name: string;
  mayWrite: boolean;
  expiresAt: number;
  lastUsedAt: number | null;
}

/** What a token may do. It is chosen as the token is made: to change it, make another. */
const ACCESS = [
  [false, 'Read'],
  [true, 'Read and change'],
] as const;

const LIFETIMES = [
  ['30', '30 days'],
  ['90', '90 days'],
  ['365', '1 year'],
] as const;

const day = (at: number) => formatDate(new Date(at).toISOString());

async function fetchTokens(): Promise<ApiToken[] | null> {
  const response = await fetch('/api/dal/api-tokens');
  if (response.ok) return (await response.json()) as ApiToken[];
  toast.error('Could not load your tokens.');
  return null;
}

/**
 * Settings › API, for every member in DB mode: a token lets a program or an AI agent read the portfolio
 * for them, and one made to write also add to it (docs/mcp.md). A token is shown once: only its hash is stored.
 */
export function ApiTokensTab() {
  const [name, setName] = useState('');
  const [days, setDays] = useState('90');
  const [mayWrite, setMayWrite] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [tokens, setTokens] = useState<ApiToken[] | null>(null);
  const [created, setCreated] = useState<{ id: string; name: string; token: string } | null>(null);
  const { pending: busy, run } = usePending();
  const nameField = useRef<HTMLInputElement>(null);
  const tokenField = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLElement>(null);

  /** Reloads the list; `focusRow` then focuses that row's Revoke, or the name when none is left. */
  async function load(focusRow?: number) {
    const next = await fetchTokens();
    if (!next) return;
    flushSync(() => setTokens(next));
    if (focusRow === undefined) return;
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>('tbody button') ?? [];
    (buttons[Math.min(focusRow, buttons.length - 1)] ?? nameField.current)?.focus();
  }

  useEffect(() => {
    void fetchTokens().then((next) => next && setTokens(next));
  }, []);

  // A new token takes focus, so it is read out and selected for copying.
  useEffect(() => {
    if (created) tokenField.current?.focus();
  }, [created]);

  function create(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === '') {
      setNameError(true);
      nameField.current?.focus();
      return;
    }
    void run(async () => {
      const response = await fetch('/api/dal/api-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, days: Number(days), mayWrite }),
      });
      const answer = (await response.json().catch(() => ({}))) as { id: string; name: string; token: string; error?: string };
      if (!response.ok) {
        toast.error(response.status === 409 && answer.error ? answer.error : 'Could not create the token.');
        return;
      }
      setCreated(answer);
      setName('');
      setMayWrite(false);
      toast.success('Token created');
      await load();
    });
  }

  // The revoked row and its focused button go away: focus moves to the row now in its place.
  function revoke(token: ApiToken, row: number) {
    return run(async () => {
      const response = await fetch(`/api/dal/api-tokens/${token.id}`, { method: 'DELETE' });
      if (!response.ok) {
        toast.error('Could not revoke the token.');
        await load();
        return;
      }
      if (created?.id === token.id) setCreated(null);
      toast.success('Token revoked');
      await load(row);
    });
  }

  async function copy(value: string) {
    if (await copyToClipboard(value)) toast.success('Token copied');
    else toast.error('Could not copy the token.');
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="api-new" className="flex flex-col gap-4">
        <SectionHeader id="api-new" title="New token" />
        <form noValidate onSubmit={create} className="flex flex-col gap-4">
          <div className="flex max-w-sm flex-col gap-2">
            <Label htmlFor="token-name">Name</Label>
            <Input
              ref={nameField}
              id="token-name"
              value={name}
              maxLength={60}
              autoComplete="off"
              aria-invalid={nameError}
              aria-describedby={nameError ? 'token-name-error' : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setNameError(false);
              }}
            />
            {nameError && (
              <p id="token-name-error" className="text-sm text-destructive">
                Enter a name
              </p>
            )}
          </div>
          <RadioGroup aria-label="Works for" value={days} onValueChange={setDays} className="flex flex-wrap gap-4">
            {LIFETIMES.map(([value, label]) => (
              <div key={value} className="flex items-center gap-2">
                <RadioGroupItem value={value} id={`token-days-${value}`} />
                <Label htmlFor={`token-days-${value}`}>{label}</Label>
              </div>
            ))}
          </RadioGroup>
          <RadioGroup aria-label="Access" value={String(mayWrite)} onValueChange={(value) => setMayWrite(value === 'true')} className="flex flex-wrap gap-4">
            {ACCESS.map(([value, label]) => (
              <div key={label} className="flex items-center gap-2">
                <RadioGroupItem value={String(value)} id={`token-writes-${value}`} />
                <Label htmlFor={`token-writes-${value}`}>{label}</Label>
              </div>
            ))}
          </RadioGroup>
          <Button
            type="submit"
            className={`self-start ${PENDING_CLASS}`}
            aria-disabled={busy}
            // A double-click's second press can come once the first has cleared the name.
            onClick={(event) => event.detail > 1 && event.preventDefault()}
          >
            Create token
          </Button>
        </form>
        {created && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-token" className="[overflow-wrap:anywhere]">Token for {created.name}, shown only now</Label>
            <div className="flex gap-2">
              <Input ref={tokenField} id="new-token" readOnly value={created.token} className="font-mono" onFocus={(event) => event.target.select()} />
              <Button variant="outline" onClick={() => void copy(created.token)}>
                Copy
              </Button>
            </div>
          </div>
        )}
      </section>

      <section ref={list} aria-labelledby="api-tokens" className="flex flex-col gap-2">
        <SectionHeader id="api-tokens" title="Your tokens" />
        {tokens !== null &&
          (tokens.length === 0 ? (
            <p className="text-sm">None</p>
          ) : (
            <Table aria-label="Your tokens" wrapperClassName="@container scroll-pl-28">
              <TableHeader>
                <TableRow>
                  <TableHead className={NAME_COLUMN}>Name</TableHead>
                  <TableHead>Access</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead>
                    <span className="sr-only">Revoke</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tokens.map((token, row) => (
                  <TableRow key={token.id}>
                    <TableCell className={NAME_COLUMN}>
                      <div className="min-w-16 [overflow-wrap:anywhere]">{token.name}</div>
                    </TableCell>
                    <TableCell>{token.mayWrite ? ACCESS[1][1] : ACCESS[0][1]}</TableCell>
                    <TableCell>{day(token.expiresAt)}</TableCell>
                    <TableCell>{token.lastUsedAt === null ? NO_VALUE : day(token.lastUsedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Revoke ${token.name}`}
                        className={PENDING_CLASS}
                        aria-disabled={busy}
                        onClick={() => void revoke(token, row)}
                      >
                        Revoke
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ))}
      </section>
    </div>
  );
}
