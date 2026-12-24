'use client';

import { useState, type CSSProperties } from 'react';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { errorDetails } from '@/shared/lib/error-details';

/**
 * Copies an error with the app's version and commit, for the user to paste into a report. Nothing is
 * sent. A plain button, since the global error screen has none of the app's CSS.
 */
export function CopyErrorDetails({ error, className, style }: { error: unknown; className?: string; style?: CSSProperties }) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle');
  return (
    <>
      <button
        type="button"
        className={className}
        style={style}
        onClick={() => void copyToClipboard(errorDetails(error)).then((ok) => setState(ok ? 'copied' : 'refused'))}
      >
        {state === 'copied' ? 'Copied' : 'Copy details'}
      </button>
      {state === 'refused' && (
        <pre style={{ maxWidth: '100%', overflowX: 'auto', textAlign: 'left', fontSize: '0.75rem' }}>{errorDetails(error)}</pre>
      )}
    </>
  );
}
