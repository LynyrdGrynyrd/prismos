'use client';

import { useState, type CSSProperties, type SyntheticEvent } from 'react';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { NEW_ISSUE, errorDetails, issueUrl } from '@/shared/lib/error-details';

/**
 * Opens a GitHub issue with the error filled in, for the user to read and send, or copies the error
 * with the app's version and commit. The app sends nothing itself. Plain elements, since the global
 * error screen has none of the app's CSS.
 */
export function CopyErrorDetails({ error, className, style }: { error: unknown; className?: string; style?: CSSProperties }) {
  const [state, setState] = useState<'idle' | 'copied' | 'refused'>('idle');
  /** A middle click and "Open in new tab" follow the link without a click event. */
  const fillIn = (event: SyntheticEvent<HTMLAnchorElement>) => {
    event.currentTarget.href = issueUrl(error);
  };
  return (
    <>
      {/* The address is written as the link is reached: the server cannot know the page's path or browser. */}
      <a
        href={NEW_ISSUE}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
        onPointerDown={fillIn}
        onFocus={fillIn}
        onClick={fillIn}
      >
        Report this problem
      </a>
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
