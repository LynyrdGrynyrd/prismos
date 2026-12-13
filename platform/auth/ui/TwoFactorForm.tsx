'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { authClient } from '@/platform/auth/auth-client';
import { safeCallbackUrl } from '@/platform/auth/safe-callback-url';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

/** The second step of signing in to an account with two-factor on (X-05): a code, or a backup code. */
export function TwoFactorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const { error } = backup
        ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
        : await authClient.twoFactor.verifyTotp({ code: code.trim() });
      if (error) {
        toast.error('Invalid code. Try again.');
        return;
      }
      router.push(safeCallbackUrl(searchParams.get('callbackUrl')));
    } catch {
      toast.error('Invalid code. Try again.');
    } finally {
      setLoading(false);
    }
  }

  const label = backup ? 'Backup code' : 'Authenticator code';
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Two-factor sign-in</h1>
      </CardHeader>
      <CardContent>
        <form onSubmit={verify} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="two-factor-code">{label}</Label>
            <Input
              id="two-factor-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="one-time-code"
              inputMode={backup ? 'text' : 'numeric'}
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading || !code.trim()}>
            Verify
          </Button>
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setBackup(!backup);
              setCode('');
            }}
          >
            {backup ? 'Use an authenticator code' : 'Use a backup code'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
