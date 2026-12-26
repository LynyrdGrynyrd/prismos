'use client';

import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

/** A link that is shown once, since only its token's hash is stored. `name` is what a toast calls it. */
export function OneTimeLink({ id, label, name, link }: { id: string; label: string; name: string; link: string }) {
  const field = useRef<HTMLInputElement>(null);
  // A new link takes focus, so it is read out and selected for copying.
  useEffect(() => {
    field.current?.focus();
  }, [link]);

  async function copy() {
    if (await copyToClipboard(link)) toast.success(`${name} copied`);
    else toast.error('Could not copy the link.');
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input ref={field} id={id} readOnly value={link} onFocus={(event) => event.target.select()} />
        <Button variant="outline" onClick={() => void copy()}>
          Copy
        </Button>
      </div>
    </div>
  );
}
