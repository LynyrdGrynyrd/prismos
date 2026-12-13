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
import { PageHeader } from '@/shared/components/PageHeader';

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
    const callbackUrl = searchParams.get('callbackUrl');
    try {
      const { error } = backup
        ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
        : await authClient.twoFactor.verifyTotp({ code: code.trim() });
      // After too many tries, or 10 minutes, Better Auth ends the challenge and no code works.
      if (error?.code === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE' || error?.code === 'INVALID_TWO_FACTOR_COOKIE') {
        toast.error('This sign-in has ended. Sign in again.');
        router.push(callbackUrl ? `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}` : '/sign-in');
        return;
      }
      if (error) {
        toast.error('Invalid code. Try again.');
        return;
      }
      router.push(safeCallbackUrl(callbackUrl));
    } catch {
      toast.error('Invalid code. Try again.');
    } finally {
      setLoading(false);
    }
  }

  const label = backup ? 'Backup code' : 'Authenticator code';
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <PageHeader title="Two-factor sign-in" />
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
