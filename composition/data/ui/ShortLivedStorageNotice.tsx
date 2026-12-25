'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { exportPortfolio } from '@/composition/data/ui/export-portfolio';
import { useStore } from '@/composition/store';
import { shownDemoSet } from '@/composition/demo/demo-set-index';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { STORAGE_NOTICE_KEY } from '@/platform/storage/client-storage';
import { focusPageHeading } from '@/shared/lib/focus';
import { Button } from '@/shared/ui/button';

/**
 * Whether this browser may delete what the site stores: WebKit, which is Safari and every browser on an
 * iPhone, does so after seven days of use without a visit, unless it has agreed to keep it.
 *
 * @see https://webkit.org/tracking-prevention/ (7-Day Cap on All Script-Writeable Storage)
 */
async function deletesStorage(): Promise<boolean> {
  if (!navigator.vendor.startsWith('Apple')) return false;
  return !(await navigator.storage?.persisted?.().catch(() => false));
}

/** On the dashboard over the visitor's own projects, in a browser that may delete them, until it is dismissed or the data exported. */
export function ShortLivedStorageNotice() {
  const ownData = useStore((s) => s.prismProjects.length > 0 && !shownDemoSet(s.prismPortfolio?.id, s.prismProjects));
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (isAuthEnabled() || window.localStorage.getItem(STORAGE_NOTICE_KEY) !== null) return;
    let current = true;
    void deletesStorage().then((deletes) => current && setShown(deletes));
    return () => {
      current = false;
    };
  }, []);

  if (!shown || !ownData) return null;

  function dismiss(): void {
    window.localStorage.setItem(STORAGE_NOTICE_KEY, 'true');
    setShown(false);
    focusPageHeading();
  }

  return (
    <div role="status" className="flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm print:hidden">
      <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
        <p>This browser deletes a site&rsquo;s data after 7 days of use without a visit to it.</p>
        <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => void exportPortfolio().then((done) => done && dismiss())}>
          Export JSON
        </Button>
      </div>
      <Button
        variant="ghost"
        size="icon"
        // The 44px hit area the dialog Close button has.
        className="relative h-7 w-7 shrink-0 after:absolute after:-inset-2 after:content-['']"
        aria-label="Dismiss"
        onClick={dismiss}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
