'use client';
import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export function MathDisplay({ latex }: { latex: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, { displayMode: true, throwOnError: false });
    } catch {
      return latex;
    }
  }, [latex]);
  // A long formula scrolls in its own region instead of widening the page; focusable so the keyboard can scroll it.
  return (
    <div
      role="region"
      aria-label="Formula"
      tabIndex={0}
      className="overflow-x-auto rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring py-3 text-center"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
