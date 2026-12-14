'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { authClient } from '@/platform/auth/auth-client';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { AlertTriangle, KeyRound, Trash2 } from 'lucide-react';
import { PENDING_CLASS, usePending } from './use-pending';

interface Passkey {
  id: string;
  name?: string;
  createdAt?: string;
}

async function fetchPasskeys(): Promise<Passkey[]> {
  const res = await fetch('/api/auth/passkey/list-user-passkeys');
  if (!res.ok) throw new Error(`Passkey list returned ${res.status}`);
  const data: unknown = await res.json();
  return Array.isArray(data) ? (data as Passkey[]) : [];
}

interface PasskeyEnrollDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opens the dialog; focus returns to it on close (D-10). */
  trigger?: ReactNode;
}

export function PasskeyEnrollDialog({ open, onOpenChange, trigger }: PasskeyEnrollDialogProps) {
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const { pending: loading, run } = usePending();
  const [deleting, setDeleting] = useState<string | null>(null);

  const isLocalhost =
    typeof window !== 'undefined' && window.location.hostname === 'localhost';

  // A failed list is not fatal: the dialog still registers passkeys, so the error goes to the console.
  function refreshPasskeys() {
    return fetchPasskeys()
      .then(setPasskeys)
      .catch((error: unknown) => console.error('Passkey list failed', error));
  }

  useEffect(() => {
    if (!open) return;
    let current = true;
    fetchPasskeys()
      .then((list) => {
        if (current) setPasskeys(list);
      })
      .catch((error: unknown) => console.error('Passkey list failed', error));
    return () => {
      current = false;
    };
  }, [open]);

  function registerPasskey() {
    return run(async () => {
      try {
        const { error } = await authClient.passkey.addPasskey();
        if (error) {
          toast.error(error.message ?? 'Passkey registration failed.');
          return;
        }
        toast.success('Passkey registered!');
        await refreshPasskeys();
      } catch {
        toast.error('Passkey registration failed.');
      }
    });
  }

  async function deletePasskey(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`/api/auth/passkey/delete-passkey`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      // fetch resolves on a refusal too: only a 2xx removed the passkey.
      if (!res.ok) {
        toast.error('Failed to remove passkey.');
        return;
      }
      toast.success('Passkey removed.');
      setPasskeys((prev) => prev.filter((pk) => pk.id !== id));
    } catch {
      toast.error('Failed to remove passkey.');
    } finally {
      setDeleting(null);
    }
  }

  function formatDate(dateStr?: string): string {
    if (!dateStr) return 'Unknown date';
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return dateStr;
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Passkey Enrollment</DialogTitle>
          <DialogDescription>
            Register a passkey for passwordless sign-in using biometrics or a hardware key.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {isLocalhost && (
            <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="text-xs">
                Passkeys registered here will only work on localhost. Configure your production
                domain before enrolling real credentials.
              </p>
            </div>
          )}

          <Button
            onClick={() => void registerPasskey()}
            aria-disabled={loading}
            className={`w-full ${PENDING_CLASS}`}
            variant="outline"
          >
            <KeyRound className="mr-2 h-4 w-4" aria-hidden="true" />
            {loading ? 'Registering...' : 'Register new passkey'}
          </Button>

          {passkeys.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Enrolled passkeys
              </p>
              <ul className="space-y-2" aria-label="Enrolled passkeys">
                {passkeys.map((pk) => (
                  <li
                    key={pk.id}
                    className="flex items-center justify-between rounded-md border p-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {pk.name ?? 'Unnamed passkey'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Added {formatDate(pk.createdAt)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => void deletePasskey(pk.id)}
                      disabled={deleting === pk.id}
                      aria-label={`Remove passkey ${pk.name ?? pk.id}`}
                      className="shrink-0 text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {passkeys.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-2">
              No passkeys enrolled yet.
            </p>
          )}
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
