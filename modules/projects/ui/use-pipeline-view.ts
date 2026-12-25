'use client';

import { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { pipelineQuery, readPipelineView, type PipelineView } from './pipeline-view';

/**
 * The pipeline's view, kept in the address so Back, a reload and a copied link bring it back. A
 * change shows at once and replaces the address; a new address (a link, Back) sets the view.
 */
export function usePipelineView(): [PipelineView, (change: Partial<PipelineView>) => void] {
  const params = useSearchParams();
  const address = params.toString();
  const [view, setView] = useState(() => readPipelineView(params));
  // Next delivers a replaced address in a transition, late or not at all when the next one overtakes
  // it, so the addresses this hook wrote are kept apart from a link's: typing must not be undone.
  const [seen, setSeen] = useState(address);
  const [written, setWritten] = useState<readonly string[]>([]);
  if (address !== seen) {
    setSeen(address);
    if (!written.includes(address)) setView(readPipelineView(params));
    if (!written.includes(address) || written.at(-1) === address) setWritten([]);
  }

  const change = useCallback(
    (next: Partial<PipelineView>) => {
      const changed = { ...view, ...next };
      const query = pipelineQuery(changed);
      setView(changed);
      if (query === new URLSearchParams(window.location.search).toString()) return;
      setWritten((queries) => [...queries, query]);
      window.history.replaceState(null, '', query ? `${window.location.pathname}?${query}` : window.location.pathname);
    },
    [view],
  );

  return [view, change];
}
